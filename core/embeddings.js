/* ============================================================
 * AHA Citas — IA Jutia Full · Embeddings semánticos (core/embeddings.js)
 * ------------------------------------------------------------
 * window.embeddings — ONNX Runtime Web + MiniLM-L12-v2 (int8, 384d)
 *
 * - Session ONNX vía ort.min.js (build WASM-only) + WASM vendored
 *   (ort-wasm-simd-threaded.mjs/.wasm en assets/js/libs/).
 *   Funciona en HTTP y Capacitor (APK). En web file:// Chrome bloquea
 *   import()/XHR de archivos locales → fallback a búsqueda keyword.
 * - Tokenizer SentencePiece UNIGRAM (¡NO WordPiece!) correcto:
 *   normalizer Precompiled (aprox. NFD) → pre-tokenize
 *   WhitespaceSplit + Metaspace('▁', add_prefix_space) → Viterbi
 *   sobre scores del vocab de 250k pares [token, score].
 * - Pooling MEAN sobre attention_mask + normalización L2
 *   (equivalente a sentence-transformers) antes de cosine.
 *
 * Requiere: assets/js/libs/ort.min.js (v1.21.1, WASM-only) cargado
 * ANTES que este archivo (los .mjs/.wasm de ORT se cargan lazy).
 * ============================================================ */
window.embeddings = (() => {
  let _session = null;
  let _tok = null;          // tokenizer parsed { scores: Map, unkId, bos, eos, pad }
  let _ready = false;

  const MODEL_PATH = 'assets/models/minilm-l12-v2-int8.onnx';
  const TOKENIZER_PATH = 'assets/models/minilm-l12-v2-tokenizer.json';
  const DIM = 384;
  const MAX_SEQ = 128;       // MiniLM-L12-v2 position embeddings = 128
  const MAX_PIECE = 48;      // longitud máx de pieza a probar en Viterbi

  // ------------------------------------------------------------------
  // Tokenizer SentencePiece/Unigram
  // ------------------------------------------------------------------
  async function _loadTokenizer() {
    const raw = await _xhrText(TOKENIZER_PATH);
    const data = JSON.parse(raw);
    const model = data.model || {};
    const scores = new Map();
    const ordered = [];
    if (Array.isArray(model.vocab)) {
      for (const entry of model.vocab) {
        if (Array.isArray(entry) && entry.length >= 2) {
          ordered.push(entry[0]);
          scores.set(entry[0], entry[1]);
        }
      }
    }
    // idMap: token → posición en vocab (los ids son el índice de model.vocab)
    const idMap = new Map();
    for (let i = 0; i < ordered.length; i++) idMap.set(ordered[i], i);
    _tok = {
      scores,
      idMap,
      unkId: (model.unk_id != null) ? model.unk_id : 3,
      bosId: 0,   // <s>
      eosId: 2,   // </s>
      padId: 1    // <pad>
    };
  }

  // Normalización aproximada del charsmap Precompiled (SentencePiece nmt):
  // lowercase + NFD + quitar tildes. Suficiente para texto español/latino.
  function _norm(text) {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  // Pre-tokenize: WhitespaceSplit + Metaspace('▁', add_prefix_space).
  // Devuelve la concatenación continua de "▁palabra" que segmenta Viterbi.
  function _preTokenize(normed) {
    const words = normed.split(/\s+/).filter(Boolean);
    return words.map((w) => '\u2581' + w).join('');
  }

  // Viterbi Unigram: mejor segmentación por máxima suma de scores.
  // Devuelve array de tokens (piezas que existen en el vocab).
  function _viterbi(input) {
    const scores = _tok.scores;
    const unk = '<unk>';
    const n = input.length;
    if (n === 0) return [];
    // best[i] = mejor score acumulado para input[0..i)
    // back[i] = longitud de la última pieza en la mejor segmentación (o -1 si es pieza desconocida)
    const best = new Array(n + 1).fill(-Infinity);
    const back = new Array(n + 1).fill(-1);
    best[0] = 0;

    for (let i = 0; i < n; i++) {
      if (!isFinite(best[i])) continue;
      const maxL = Math.min(MAX_PIECE, n - i);
      let advanced = false;
      for (let l = 1; l <= maxL; l++) {
        const piece = input.substr(i, l);
        const sc = scores.get(piece);
        if (sc === undefined) continue;
        const val = best[i] + sc;
        if (val > best[i + l]) { best[i + l] = val; back[i + l] = l; }
        advanced = true;
      }
      // Si nada matchea desde i, tratamos cada carácter como pieza desconocida
      // (fallback por carácter, igual que SentencePiece).
      if (!advanced && back[i + 1] === -1) {
        best[i + 1] = best[i] - 100.0; // costo de pieza desconocida
        back[i + 1] = -1;
      }
    }

    // Reconstruir tokens
    const tokens = [];
    let pos = n;
    while (pos > 0) {
      const l = back[pos];
      if (l < 0) {
        // char desconocido → <unk>
        tokens.unshift(unk);
        pos -= 1;
      } else {
        tokens.unshift(input.substr(pos - l, l));
        pos -= l;
      }
    }
    return tokens;
  }

  function _tokenize(text) {
    const normed = _norm(text);
    const input = _preTokenize(normed);
    const core = _viterbi(input);
    // post-processor TemplateProcessing: <s> + seq + </s>
    const ids = [_tok.bosId];
    for (let i = 0; i < core.length; i++) {
      if (ids.length >= MAX_SEQ - 1) break;
      const id = _tok.idMap.get(core[i]);
      ids.push(id === undefined ? _tok.unkId : id);
    }
    ids.push(_tok.eosId);
    return ids;
  }

  // ------------------------------------------------------------------
  // ONNX Session
  // ------------------------------------------------------------------
  async function _initSession() {
    if (_session) return;
    if (!window.ort) throw new Error('onnxruntime-web no cargado (ort.min.js)');
    // ORT resuelve el WASM (.mjs/.wasm) relativo a la URL de ort.min.js
    // (assets/js/libs/). Funciona en HTTP/Capacitor; en file:// falla → keyword.
    ort.env.wasm.numThreads = 1; // int8; evita overhead de threads en móvil
    const modelBuffer = await _xhrArrayBuffer(MODEL_PATH);
    _session = await ort.InferenceSession.create(modelBuffer, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all'
    });
  }

  // ------------------------------------------------------------------
  // Inferencia + pooling
  // ------------------------------------------------------------------
  function _tokensToInput(ids) {
    const len = Math.min(ids.length, MAX_SEQ);
    const pad = _tok.padId;
    const inputIds = new BigInt64Array(MAX_SEQ);
    const attn = new BigInt64Array(MAX_SEQ);
    const types = new BigInt64Array(MAX_SEQ);
    for (let i = 0; i < MAX_SEQ; i++) {
      inputIds[i] = BigInt(i < len ? ids[i] : pad);
      attn[i] = BigInt(i < len ? 1 : 0);
      types[i] = BigInt(0);
    }
    return {
      input_ids: new ort.Tensor('int64', inputIds, [1, MAX_SEQ]),
      attention_mask: new ort.Tensor('int64', attn, [1, MAX_SEQ]),
      token_type_ids: new ort.Tensor('int64', types, [1, MAX_SEQ])
    };
  }

  async function vectorize(text) {
    if (!_ready) throw new Error('embeddings no inicializado');
    const ids = _tokenize(text);
    const input = _tokensToInput(ids);
    const output = await _session.run(input);
    const hs = output.last_hidden_state;          // [1, MAX_SEQ, DIM]
    const data = hs.data;                          // Float32Array
    const mask = input.attention_mask.data;        // BigInt64Array
    const sum = new Float32Array(DIM);
    let count = 0;
    for (let i = 0; i < MAX_SEQ; i++) {
      if (mask[i] === 0n) continue;
      const base = i * DIM;
      for (let j = 0; j < DIM; j++) sum[j] += data[base + j];
      count++;
    }
    if (count > 0) for (let j = 0; j < DIM; j++) sum[j] /= count;
    return _l2Norm(sum);
  }

  async function batchVectorize(texts) {
    const out = [];
    for (const t of texts) out.push(await vectorize(t));
    return out;
  }

  function _l2Norm(v) {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i] * v[i];
    const norm = Math.sqrt(s) || 1;
    const out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = v[i] / norm;
    return out;
  }

  function cosine(a, b) {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-10);
  }

  // ------------------------------------------------------------------
  // Helpers XHR (file:// no permite fetch)
  // ------------------------------------------------------------------
  function _xhrArrayBuffer(path) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', path, true);
      xhr.responseType = 'arraybuffer';
      xhr.onload = () => (xhr.status === 200 || xhr.response) ? resolve(xhr.response) : reject(new Error('HTTP ' + xhr.status));
      xhr.onerror = () => reject(new Error('Error al cargar ' + path));
      xhr.send();
    });
  }
  function _xhrText(path) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', path, true);
      xhr.responseType = 'text';
      xhr.onload = () => (xhr.status === 200 || xhr.responseText) ? resolve(xhr.responseText) : reject(new Error('HTTP ' + xhr.status));
      xhr.onerror = () => reject(new Error('Error al cargar ' + path));
      xhr.send();
    });
  }

  // ------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------
  async function init() {
    if (_ready) return true;
    try {
      await _initSession();
      await _loadTokenizer();
      _ready = true;
      console.log('[embeddings] MiniLM-L12-v2 listo (ONNX int8, 384d, tokenizer Unigram)');
      return true;
    } catch (e) {
      console.warn('[embeddings] Init falló, se usará búsqueda keyword:', e && e.message);
      return false;
    }
  }

  function isReady() { return _ready; }

  return { init, vectorize, batchVectorize, cosine, isReady, DIM };
})();
