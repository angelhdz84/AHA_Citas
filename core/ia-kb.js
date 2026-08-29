/* ============================================================
 * AHA Citas — IA Jutia Full · Knowledge Base (capa híbrida)
 * ------------------------------------------------------------
 * - APK (nativo):  SQLite FTS5 via @capacitor-community/sqlite
 *                  (tabla virtual chunks_fts, tokenize unicode61
 *                  remove_diacritics 2 → búsqueda sin acentos)
 * - Web (file://): fallback Dexie (documentos_ia/chunks_ia) +
 *                  FlexSearch en memoria
 * La capa de negocio (Dexie original) NO se toca. Los documentos
 * de conocimiento NO entran en backup (.ahabackup) — son
 * regenerables por el usuario.
 * ============================================================ */
window.iaKb = {
  backend: 'web',      // 'web' | 'sqlite'
  listo: false,
  _sqlite: null,       // plugin proxy (solo nativo)
  _idx: null,          // FlexSearch (solo web)
  _docs: [],           // metadata docs (solo web, para listar)

  /* ---------- Init / backend detection ---------- */
  async init() {
    try {
      if (window.AHA_NATIVE && window.AHA_NATIVE.esNativo() &&
          window.Capacitor && window.Capacitor.registerPlugin) {
        this._sqlite = window.Capacitor.registerPlugin('SQLite');
        await this._initSqlite();
        this.backend = 'sqlite';
      } else {
        await this._initWeb();
        this.backend = 'web';
      }
      this.listo = true;
      // Init embeddings en background (NO bloquea el init del KB): carga el modelo
      // ONNX (~2-5s primera vez). Si falla, `buscar()` usa fallback keyword.
      this._initEmbeddingsBg();
      return true;
    } catch (e) {
      console.warn('iaKb.init fallback web:', e);
      try { await this._initWeb(); this.backend = 'web'; this.listo = true; return true; }
      catch (e2) { console.warn('iaKb.init web también falló:', e2); return false; }
    }
  },

  _initEmbeddingsBg() {
    if (!window.embeddings) return;
    // setTimeout 50 para no competir con el primer render; luego init en background.
    setTimeout(() => {
      window.embeddings.init().then(ok => {
        console.log('[iaKb] Embeddings semánticos: ' + (ok ? 'ACTIVOS (ONNX MiniLM)' : 'NO disponibles → búsqueda keyword'));
      });
    }, 50);
  },

  async _initSqlite() {
    const db = 'aha_ia_kb';
    const isConn = (await this._sqlite.isConnection({ database: db })).result;
    if (!isConn) {
      await this._sqlite.createConnection({ database: db, encrypted: false, mode: 'no-encryption', version: 1 });
    }
    await this._sqlite.open({ database: db });
    await this._sqlite.execute({
      database: db,
      statements: [
        'CREATE TABLE IF NOT EXISTS documentos (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, tipo TEXT, fecha TEXT, creadoEn TEXT);',
        "CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(docId, texto, tokenize='unicode61 remove_diacritics 2');"
      ]
    });
  },

  async _initWeb() {
    // Tablas IA viven en Dexie (version bump aditivo en db.js)
    if (typeof FlexSearch !== 'undefined') {
      this._idx = new FlexSearch({
        doc: { id: 'id', field: ['texto', 'textoNorm'] },
        tokenize: 'forward',
        cache: true
      });
    }
    this._docs = await dbLocal.getAll('documentos_ia');
    let chunks = await dbLocal.getAll('chunks_ia');
    // Limpieza: descartar chunks huérfanos (docId sin documento existente)
    const idsDocs = new Set(this._docs.map(d => d.id));
    const huerfanos = chunks.filter(c => !idsDocs.has(c.docId));
    if (huerfanos.length > 0) {
      await db.chunks_ia.bulkDelete(huerfanos.map(c => c.id));
      chunks = chunks.filter(c => idsDocs.has(c.docId));
    }
    if (this._idx) { for (const c of chunks) this._idx.add(this._conNorm(c)); }
  },

  /* ---------- Documentos ---------- */
  async listarDocumentos() {
    if (this.backend === 'sqlite') {
      const r = await this._sqlite.query({
        database: 'aha_ia_kb',
        statement: 'SELECT id, nombre, tipo, fecha, creadoEn FROM documentos ORDER BY id DESC'
      });
      return r.values || [];
    }
    return this._docs;
  },

  async agregarDocumento(nombre, tipo, texto) {
    if (!texto || !texto.trim()) throw new Error('Documento vacío');
    const fecha = new Date().toISOString().split('T')[0];
    const creadoEn = new Date().toISOString();
    const chunks = this._chunkear(texto);
    if (chunks.length === 0) throw new Error('No se pudo extraer texto');

    if (this.backend === 'sqlite') {
      const db = 'aha_ia_kb';
      const insDoc = await this._sqlite.run({
        database: db,
        statement: 'INSERT INTO documentos (nombre, tipo, fecha, creadoEn) VALUES (?, ?, ?, ?)',
        values: [nombre, tipo, fecha, creadoEn]
      });
      const docId = insDoc.changes.lastId;
      for (const t of chunks) {
        await this._sqlite.run({
          database: db,
          statement: 'INSERT INTO chunks_fts (docId, texto) VALUES (?, ?)',
          values: [docId, t]
        });
      }
      return { id: docId, chunks: chunks.length };
    }

    // Web: Dexie + FlexSearch
    const docId = await db.documentos_ia.add({ nombre, tipo, fecha, creadoEn });
    const rows = chunks.map((t, i) => ({ docId, idx: i, texto: t }));
    // Embeddings semánticos (si disponibles): se vectoriza cada chunk al ingestar.
    // Se almacena como Float32Array (IndexedDB structured-clone lo soporta nativo).
    if (window.embeddings && window.embeddings.isReady()) {
      try {
        console.log(`[iaKb] Generando embeddings para ${rows.length} chunks...`);
        const vectors = await window.embeddings.batchVectorize(chunks);
        for (let i = 0; i < rows.length; i++) if (vectors[i]) rows[i].embedding = vectors[i];
      } catch (e) {
        console.warn('[iaKb] Embeddings no generados (continúa sin semántica):', e);
      }
    }
    // IMPORTANTE: bulkAdd() con {allKeys:true} SIEMPRE devuelve array de keys
    // (sin él, Dexie devuelve un número = última key y los chunks 2+ no reciben id)
    const ids = await db.chunks_ia.bulkAdd(rows, { allKeys: true });
    if (this._idx) {
      const idList = Array.isArray(ids) ? ids : [ids];
      rows.forEach((r, i) => { if (idList[i] !== undefined) r.id = idList[i]; });
      for (const r of rows) this._idx.add(this._conNorm(r));
    }
    this._docs.unshift({ id: docId, nombre, tipo, fecha, creadoEn });
    return { id: docId, chunks: chunks.length };
  },

  async eliminarDocumento(id) {
    if (this.backend === 'sqlite') {
      const db = 'aha_ia_kb';
      await this._sqlite.execute({
        database: db,
        statements: [
          `DELETE FROM chunks_fts WHERE docId = ${Number(id)};`,
          `DELETE FROM documentos WHERE id = ${Number(id)};`
        ]
      });
      return true;
    }
    const chunks = await dbLocal.where('chunks_ia', 'docId', id);
    await db.chunks_ia.bulkDelete(chunks.map(c => c.id));
    await db.documentos_ia.delete(id);
    this._docs = this._docs.filter(d => d.id !== id);
    // Reindexar FlexSearch (más simple que remover del doc-index)
    if (this._idx) {
      this._idx = new FlexSearch({
        doc: { id: 'id', field: ['texto', 'textoNorm'] },
        tokenize: 'forward',
        cache: true
      });
      const restantes = await dbLocal.getAll('chunks_ia');
      for (const c of restantes) this._idx.add(this._conNorm(c));
    }
    return true;
  },

  /* ---------- Búsqueda / QA ---------- */
  _STOPWORDS: new Set(['como', 'cómo', 'se', 'el', 'la', 'los', 'las', 'de', 'del', 'que', 'un', 'una', 'unos', 'unas', 'con', 'por', 'para', 'en', 'es', 'son', 'y', 'o', 'a', 'al', 'cuál', 'cual', 'cuando', 'dónde', 'donde', 'qué', 'que', 'mi', 'tu', 'su', 'sus', 'me', 'te', 'le', 'les', 'hay', 'tiene', 'tienen', 'hacer', 'hace', 'puedo', 'puede', 'pueden', 'ser', 'está', 'esta', 'estan', 'están']),

  _terminosQuery(q) {
    return (this._normalizar(q).match(/[\w]+/g) || []).filter(t => t.length > 1 && !this._STOPWORDS.has(t));
  },

  _normalizar(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  },

  _conNorm(chunk) {
    // FlexSearch: añadir campo normalizado (sin acentos) para búsqueda acento-insensitive en web
    const c = { ...chunk };
    if (c.texto) c.textoNorm = this._normalizar(c.texto);
    return c;
  },

  _escaparFTS(q) {
    // Tokens alfanuméricos + acentos/ñ; cada uno entre comillas → AND implícito
    const tokens = q.toLowerCase().match(/[\wáéíóúüñ]+/g) || [];
    return tokens.map(t => '"' + t + '"').join(' ');
  },

  _snippet(texto, q, radio) {
    const t = texto.replace(/\s+/g, ' ').trim();
    radio = radio || 90;
    const lower = t.toLowerCase();
    const tokens = (q.toLowerCase().match(/[\wáéíóúüñ]+/g) || []);
    let best = -1;
    for (const tok of tokens) {
      const i = lower.indexOf(tok);
      if (i >= 0 && (best < 0 || i < best)) best = i;
    }
    if (best < 0) return t.slice(0, radio * 2) + (t.length > radio * 2 ? '…' : '');
    const ini = Math.max(0, best - radio);
    const fin = Math.min(t.length, best + radio);
    return (ini > 0 ? '…' : '') + t.slice(ini, fin) + (fin < t.length ? '…' : '');
  },

  /* Búsqueda semántica por cosine sobre embeddings almacenados.
     Devuelve null si no disponible o sin resultados (→ fallback keyword). */
  async _buscarSemantico(query, limit) {
    if (!window.embeddings || !window.embeddings.isReady()) return null;
    try {
      const qVec = await window.embeddings.vectorize(query);
      const all = await dbLocal.getAll('chunks_ia');
      if (!all.length) return null;
      const scored = [];
      for (const c of all) {
        if (!c.embedding || !c.embedding.length) continue;
        scored.push({
          chunk: c,
          sim: window.embeddings.cosine(qVec, c.embedding)
        });
      }
      if (!scored.length) return null;
      scored.sort((a, b) => b.sim - a.sim);
      const map = {};
      for (const d of this._docs) map[d.id] = d;
      return scored.slice(0, limit).map(o => ({
        docId: o.chunk.docId,
        docNombre: map[o.chunk.docId] ? map[o.chunk.docId].nombre : 'Documento',
        docTipo: map[o.chunk.docId] ? map[o.chunk.docId].tipo : '',
        texto: o.chunk.texto,
        snippet: this._snippet(o.chunk.texto, query),
        score: o.sim,
        _metodo: 'semantico'
      }));
    } catch (e) {
      console.warn('[iaKb] Búsqueda semántica falló, fallback keyword:', e);
      return null;
    }
  },

  async buscar(query, limit) {
    if (!this.listo || !query) return [];
    limit = limit || 8;
    if (this.backend === 'sqlite') {
      const match = this._escaparFTS(query);
      if (!match) return [];
      const r = await this._sqlite.query({
        database: 'aha_ia_kb',
        statement: `SELECT c.docId AS docId, c.texto AS texto, bm25(chunks_fts) AS score
                    FROM chunks_fts c
                    WHERE chunks_fts MATCH ?
                    ORDER BY score
                    LIMIT ${Number(limit)}`,
        values: [match]
      });
      const docs = await this.listarDocumentos();
      const map = {};
      for (const d of docs) map[d.id] = d;
      return (r.values || []).map(c => ({
        docId: c.docId,
        docNombre: map[c.docId] ? map[c.docId].nombre : 'Documento',
        docTipo: map[c.docId] ? map[c.docId].tipo : '',
        texto: c.texto,
        snippet: this._snippet(c.texto, query),
        score: c.score
      }));
    }
    // Web: intentar búsqueda semántica (cosine) si embeddings disponibles
    const sem = await this._buscarSemantico(query, limit);
    if (sem && sem.length) return sem;

    // Web: FlexSearch sobre chunks (query normalizada → acento-insensitive)
    // Filtrar stopwords → búsqueda OR entre términos significativos
    const terminos = this._terminosQuery(query);
    if (terminos.length === 0) return [];
    // Ranking por coincidencias: contar cuántos términos de la query matchea cada chunk
    // (más términos coincidentes → pasaje más relevante → top[0] en QA)
    const porChunk = new Map();
    for (const t of terminos) {
      const hits = this._idx ? (this._idx.search(t, limit * 3) || []) : [];
      for (const h of hits) {
        const k = h.docId + '-' + h.id;
        const textoNorm = this._normalizar(h.texto || '');
        if (!textoNorm.includes(t)) continue; // solo contar coincidencias reales en el texto
        const prev = porChunk.get(k);
        if (prev) prev.n++;
        else porChunk.set(k, { chunk: h, n: 1 });
      }
    }
    const results = [...porChunk.values()]
      .sort((a, b) => b.n - a.n)
      .slice(0, limit)
      .map(e => e.chunk);
    const map = {};
    for (const d of this._docs) map[d.id] = d;
    return results.map(c => ({
      docId: c.docId,
      docNombre: map[c.docId] ? map[c.docId].nombre : 'Documento',
      docTipo: map[c.docId] ? map[c.docId].tipo : '',
      texto: c.texto,
      snippet: this._snippet(c.texto, query),
      score: 0
    }));
  },

  /* QA por pasajes: top chunks consolidados + respuesta en lenguaje natural */
  async responder(query) {
    if (!this.listo || !query) return { respuesta: '', fuentes: [] };
    const resultados = await this.buscar(query, 5);
    if (resultados.length === 0) {
      return { respuesta: 'No encontré información relevante en tus documentos. Prueba con otras palabras o agrega más documentos al conocimiento de IA Jutia.', fuentes: [] };
    }
    const fuentes = resultados.map(r => ({ docNombre: r.docNombre, docTipo: r.docTipo }));
    const top = resultados.slice(0, 3);
    if (top.length === 1) {
      // QA usa el chunk COMPLETO (no el snippet recortado): nunca pierde el inicio del pasaje
      return { respuesta: 'Según tus documentos:\n\n“' + (top[0].texto || top[0].snippet).replace(/\s+/g, ' ').trim() + '”', fuentes };
    }
    // Consolidar hasta 3 chunks relevantes en una respuesta con puntos clave
    const puntos = [];
    let total = 0;
    for (const r of top) {
      const txt = (r.texto || r.snippet).replace(/\s+/g, ' ').trim();
      if (!txt) continue;
      const restante = 1400 - total;
      if (restante <= 80) break;
      puntos.push('• ' + (txt.length > restante ? txt.slice(0, restante - 1).trimEnd() + '…' : txt));
      total += txt.length;
    }
    const respuesta = 'Según tus documentos:\n\n' + puntos.join('\n\n');
    return { respuesta, fuentes };
  },

  /* ---------- Router de intención (chat con datos de la app) ---------- */
  _KW_DATOS: ['total', 'cuantos', 'cuantas', 'clientes', 'citas', 'servicios', 'profesionales', 'hoy', 'ingresos', 'ganancia', 'ocupacion', 'prediccion', 'semana', 'mes', 'proximas', 'pendientes', 'completadas', 'visitas', 'estadisticas', 'mejor', 'peor', 'promedio', 'pico', 'valle', 'categoria', 'comparar', 'comparativa', 'ganado', 'cuanto'],

  _KW_DOCS: ['politica', 'horarios', 'requisitos', 'procedimiento', 'pago', 'reembolso', 'cancelacion', 'promociones', 'documento', 'precios', 'tarifas', 'incluye', 'cuesta', 'como', 'cuales son', 'que servicios ofrecen'],

  _clasificarIntencion(query) {
    const q = this._normalizar(query);
    const hitsDatos = this._KW_DATOS.filter(k => q.includes(k)).length;
    const hitsDocs = this._KW_DOCS.filter(k => q.includes(k)).length;
    if (hitsDocs > 0 && hitsDatos === 0) return 'documentos';
    if (hitsDatos > 0 && hitsDocs === 0) return 'datos';
    return 'ambiguo';
  },

  /* Devuelve el cliente cuyo nombre (completo o primer nombre) aparece en la
     query normalizada, o null. Usado por las consultas de citas por cliente. */
  async _encontrarClientePorNombre(q) {
    const clientes = await dbLocal.getAll('clientes');
    for (const cl of clientes) {
      const n = this._normalizar(cl.nombre);
      if (!n || n.length <= 2) continue;
      const primerNombre = n.split(' ')[0];
      if (q.includes(n) || (primerNombre.length > 2 && q.includes(primerNombre))) {
        return cl;
      }
    }
    return null;
  },

  /* Responde preguntas sobre datos de la app consultando la BD local */
  async responderDatos(query) {
    const q = this._normalizar(query);
    if (!window.iaJutia) return { respuesta: '', fuentes: [] };
    const stats = await window.iaJutia.estadisticas();

    // ---- Ingresos hoy (nivel A) — ANTES del bloque genérico 'hoy' ----
    if ((q.includes('ingreso') || q.includes('ganancia') || q.includes('ganado')) && q.includes('hoy')) {
      return { respuesta: 'Los ingresos de hoy son **' + formatearMoneda(stats.ingresosHoy) + '**.', fuentes: [] };
    }

    // ---- Citas hoy / pendientes / completadas (nivel A) ----
    if (q.includes('hoy')) {
      let pendientes = 0, completadas = 0;
      try {
        const todas = await dbLocal.getAll('citas');
        const hoyStr = hoy();
        pendientes = todas.filter(c => c.fecha === hoyStr && c.estado === 'pendiente').length;
        completadas = todas.filter(c => c.fecha === hoyStr && c.estado === 'completada').length;
      } catch (e) { /* getAll fallback seguro */ }
      return { respuesta: 'Hay **' + stats.citasHoy + ' citas** hoy (' + pendientes + ' pendientes, ' + completadas + ' completadas).', fuentes: [] };
    }

    // ---- Citas de un cliente por nombre (ej: "citas de maria", "maria citas",
    //      "cuantas citas tiene maria") (nivel B) — ANTES de Totales para dar
    //      prioridad a la consulta específica de un cliente sobre el total global ----
    if (q.includes('cita') && !q.includes('proximas')) {
      const cliente = await this._encontrarClientePorNombre(q);
      if (cliente) {
        const todas = await dbLocal.getAll('citas');
        const delCliente = todas.filter(c => (c.clienteNombre || '').toLowerCase().includes(cliente.nombre.toLowerCase()));
        const hoyStr = hoy();
        const proximas = delCliente.filter(c => c.estado === 'pendiente' && c.fecha >= hoyStr).sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || '').localeCompare(b.hora || ''));
        const pasadas = delCliente.filter(c => !(c.estado === 'pendiente' && c.fecha >= hoyStr)).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.hora || '').localeCompare(a.hora || ''));
        let txt = '**' + cliente.nombre + '** tiene **' + delCliente.length + ' citas**';
        if (q.includes('cuantas') || q.includes('total')) return { respuesta: txt + '.', fuentes: [] };
        txt += ':\n\n';
        if (proximas.length) txt += '• Próximas (' + proximas.length + '): ' + proximas.map(c => c.fecha + ' ' + (c.hora || '')).join(', ') + '\n\n';
        if (pasadas.length) txt += '• Anteriores (' + pasadas.length + '): ' + pasadas.slice(0, 5).map(c => c.fecha + ' ' + (c.hora || '') + ' [' + c.estado + ']').join(', ') + (pasadas.length > 5 ? '…' : '');
        return { respuesta: txt.trim(), fuentes: [] };
      }
    }

    // ---- Totales (nivel A) — excluye preguntas de próximas citas (nivel B) ----
    if ((q.includes('total') || q.includes('cuantos') || q.includes('cuantas')) && !q.includes('proximas')) {
      if (q.includes('cliente')) {
        return { respuesta: 'Tienes **' + stats.totalClientes + ' clientes** registrados.', fuentes: [] };
      }
      if (q.includes('servicio')) {
        return { respuesta: 'Tienes **' + stats.totalServicios + ' servicios** registrados.', fuentes: [] };
      }
      if (q.includes('cita') || q.includes('citas')) {
        return { respuesta: 'Tienes **' + stats.totalCitas + ' citas** registradas.', fuentes: [] };
      }
      if (q.includes('profesional')) {
        const profs = await dbLocal.getAll('profesionales');
        return { respuesta: 'Tienes **' + profs.length + ' profesionales** registrados.', fuentes: [] };
      }
    }

    // ---- Próximas citas (generales o de un cliente nombrado) (nivel B) ----
    if (q.includes('proximas')) {
      const todas = await dbLocal.getAll('citas');
      const cliente = await this._encontrarClientePorNombre(q);
      const hoyStr = hoy();
      let list = todas.filter(c => c.estado === 'pendiente' && c.fecha >= hoyStr);
      let etiqueta = 'Próximas citas';
      if (cliente) {
        list = list.filter(c => (c.clienteNombre || '').toLowerCase().includes(cliente.nombre.toLowerCase()));
        etiqueta = 'Próximas citas de **' + cliente.nombre + '**';
      }
      list.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || '').localeCompare(b.hora || ''));
      if (list.length === 0) {
        if (cliente) {
          const todas = await dbLocal.getAll('citas');
          const total = todas.filter(c => (c.clienteNombre || '').toLowerCase().includes(cliente.nombre.toLowerCase())).length;
          return { respuesta: '**' + cliente.nombre + '** no tiene citas próximas registradas' + (total ? ' (' + total + ' en total).' : '.'), fuentes: [] };
        }
        return { respuesta: 'No hay citas próximas registradas.', fuentes: [] };
      }
      return { respuesta: etiqueta + ': ' + list.map(c => c.fecha + ' ' + (c.hora || '')).join(', ') + '.', fuentes: [] };
    }

    // ---- Servicios por categoría (nivel B) ----
    if (q.includes('servicio') && (q.includes('categoria') || q.includes('depilacion') || q.includes('facial') || q.includes('masaje'))) {
      const todas = await dbLocal.getAll('servicios');
      let categoria = '';
      if (q.includes('depilacion')) categoria = 'Depilación';
      else if (q.includes('facial')) categoria = 'Facial';
      else if (q.includes('masaje')) categoria = 'Masaje';
      const list = categoria
        ? todas.filter(s => (s.categoria || '').toLowerCase().includes(categoria.toLowerCase()))
        : todas;
      if (list.length === 0) return { respuesta: 'No encontré servicios en esa categoría.', fuentes: [] };
      const nombres = list.map(s => s.nombre).join(', ');
      return { respuesta: 'Hay **' + list.length + ' servicios**' + (categoria ? ' de ' + categoria.toLowerCase() : '') + ': ' + nombres + '.', fuentes: [] };
    }

    // ---- Cliente con más visitas (nivel B) ----
    if (q.includes('visitas') || (q.includes('cliente') && q.includes('mas'))) {
      const todas = await dbLocal.getAll('citas');
      const porCliente = {};
      for (const c of todas) {
        if (c.estado !== 'completada') continue;
        if (!porCliente[c.clienteId]) porCliente[c.clienteId] = { nombre: c.clienteNombre, n: 0 };
        porCliente[c.clienteId].n++;
      }
      const top = Object.values(porCliente).sort((a, b) => b.n - a.n)[0];
      if (!top) return { respuesta: 'Aún no hay citas completadas para calcular.', fuentes: [] };
      return { respuesta: '**' + top.nombre + '** es la cliente con más visitas (' + top.n + ').', fuentes: [] };
    }

    // ---- Predicción de ocupación / día pico / valle (nivel C) ----
    if (q.includes('ocupacion') || q.includes('prediccion') || q.includes('pico') || q.includes('valle')) {
      const pred = await window.iaJutia.predecirOcupacion();
      if (pred.confianza === 'baja' || pred.numDias < 2) {
        return { respuesta: 'Aún no tengo suficientes datos para predecir la ocupación. Registra citas durante unos días y vuelve a preguntar.', fuentes: [] };
      }
      return { respuesta: 'La ocupación promedio es **' + pred.promedio + ' citas/día**. El día pico es **' + pred.diaPico + '** y el valle **' + pred.diaValle + '**.', fuentes: [] };
    }

    // ---- Ingresos por profesional (nivel C) ----
    if (q.includes('profesional') && (q.includes('ingreso') || q.includes('ganancia') || q.includes('ganado'))) {
      const todas = await dbLocal.getAll('citas');
      const porProf = {};
      for (const c of todas) {
        if (c.estado !== 'completada') continue;
        if (!porProf[c.profesionalNombre]) porProf[c.profesionalNombre] = 0;
        porProf[c.profesionalNombre] += c.monto || 0;
      }
      const top = Object.entries(porProf).sort((a, b) => b[1] - a[1])[0];
      if (!top) return { respuesta: 'Aún no hay citas completadas para calcular.', fuentes: [] };
      return { respuesta: '**' + top[0] + '** genera más ingresos: ' + formatearMoneda(top[1]) + '.', fuentes: [] };
    }

    // ---- Ingresos semana vs semana (nivel C) ----
    if ((q.includes('ingreso') || q.includes('ganancia') || q.includes('ganado')) && q.includes('semana')) {
      const todas = await dbLocal.getAll('citas');
      const completadas = todas.filter(c => c.estado === 'completada');
      const semanaActual = [];
      const semanaAnterior = [];
      const hoyD = new Date();
      const inicioSemana = new Date(hoyD); inicioSemana.setDate(hoyD.getDate() - hoyD.getDay()); // domingo
      const iniStr = inicioSemana.toISOString().split('T')[0];
      const iniAnt = new Date(inicioSemana); iniAnt.setDate(inicioSemana.getDate() - 7);
      const iniAntStr = iniAnt.toISOString().split('T')[0];
      for (const c of completadas) {
        if (c.fecha >= iniStr) semanaActual.push(c);
        else if (c.fecha >= iniAntStr) semanaAnterior.push(c);
      }
      const suma = (arr) => arr.reduce((s, c) => s + (c.monto || 0), 0);
      const actual = suma(semanaActual), anterior = suma(semanaAnterior);
      const pct = anterior > 0 ? Math.round(((actual - anterior) / anterior) * 100) : (actual > 0 ? 100 : 0);
      const signo = pct >= 0 ? '+' : '';
      return { respuesta: 'Esta semana tienes **' + semanaActual.length + ' citas** (' + formatearMoneda(actual) + ') vs **' + semanaAnterior.length + '** la anterior (' + formatearMoneda(anterior) + '). Variación: ' + signo + pct + '%.', fuentes: [] };
    }

    // ---- Nombre de cliente mencionado sin otra intención (nivel B, fallback "maria") ----
    const clienteBare = await this._encontrarClientePorNombre(q);
    if (clienteBare) {
      const todas = await dbLocal.getAll('citas');
      const delCliente = todas.filter(c => (c.clienteNombre || '').toLowerCase().includes(clienteBare.nombre.toLowerCase()));
      const hoyStr = hoy();
      const proximas = delCliente.filter(c => c.estado === 'pendiente' && c.fecha >= hoyStr);
      let txt = '**' + clienteBare.nombre + '** tiene **' + delCliente.length + ' citas** registradas';
      if (proximas.length) txt += ' (' + proximas.length + ' próximas)';
      txt += '.';
      return { respuesta: txt, fuentes: [] };
    }

    return { respuesta: '', fuentes: [] };
  },

  /* Router principal del chat: decide entre datos de la app o documentos */
  _mensajeGuia() {
    return { respuesta: 'No encontré información. Prueba preguntar por tus datos (ej: "total clientes") o por tus documentos (ej: "política de cancelación").', fuentes: [] };
  },

  // NOTA: el prefijo 'No encontré' acopla el router al copy exacto de responder()/responderDatos().
  // Si se reformula ese mensaje, revisar esta condición.
  async _respuestaDesdeDocs(query) {
    const d = await this.responder(query);
    if (d && d.respuesta && !d.respuesta.startsWith('No encontré')) return d;
    return this._mensajeGuia();
  },

  async responderChat(query) {
    if (!query) return { respuesta: '', fuentes: [] };
    const intencion = this._clasificarIntencion(query);

    if (intencion === 'datos') {
      const r = await this.responderDatos(query);
      if (r && r.respuesta && !r.respuesta.startsWith('No encontré')) return r;
      return await this._respuestaDesdeDocs(query);
    }

    if (intencion === 'documentos') {
      return await this.responder(query);
    }

    // Ambiguo: probar ambos, priorizar datos si hay respuesta (si no, documentos)
    const [datos, docs] = await Promise.all([this.responderDatos(query), this.responder(query)]);
    if (datos && datos.respuesta && !datos.respuesta.startsWith('No encontré')) return datos;
    if (docs && docs.respuesta && !docs.respuesta.startsWith('No encontré')) return docs;
    return this._mensajeGuia();
  },

  /* ---------- Utilidades ---------- */
  _chunkear(texto, tamMax, solape) {
    tamMax = tamMax || 600;
    solape = solape || 100;
    const limpio = texto.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
    if (!limpio) return [];
    // Dividir en frases conservando puntuación
    const frases = limpio.split(/(?<=[.!?…])\s+|\n+/).map(s => s.trim()).filter(Boolean);
    const chunks = [];
    let actual = '';
    let cola = '';
    for (const f of frases) {
      if ((actual + ' ' + f).length > tamMax && actual) {
        chunks.push(actual.trim());
        // solape: conserva la última frase del chunk anterior
        cola = actual.split(/[.!?…]/).slice(-1)[0] || '';
        actual = cola + ' ' + f;
      } else {
        actual = actual ? actual + ' ' + f : f;
      }
    }
    if (actual.trim()) chunks.push(actual.trim());
    return chunks;
  }
};