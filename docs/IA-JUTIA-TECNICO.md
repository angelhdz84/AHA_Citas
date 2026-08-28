# IA Jutia — Documentación Técnica Completa

> AHA Citas · Perfil IA **Full** · Última actualización: 2026-08-20
> Este documento explica cómo funciona IA Jutia por dentro: arquitectura, flujos, algoritmos, limitaciones y hoja de ruta para añadir un LLM pequeño + RAG semántico.

---

## 1. Visión general

IA Jutia es un sistema de IA **híbrido y 100% offline** integrado en AHA Citas. No es un LLM: es una combinación de **búsqueda léxica con ranking**, **QA por pasajes** (retrieval de trozos de documentos) y **respuestas deterministas sobre datos de la app** (plantillas sobre Dexie).

```
┌─────────────────────────────────────────────────────────────┐
│                    modules/ia-jutia.js                      │
│  (UI: búsqueda, documentos, chat, estadísticas, predicción) │
└──────────────┬──────────────────────────┬──────────────────┘
               │                          │
        ┌──────▼──────┐           ┌───────▼───────┐
        │  core/ia.js │           │  core/ia-kb.js│
        │  (iaJutia)  │           │   (iaKb)      │
        │             │           │               │
        │ Búsqueda en │           │ Base de       │
        │ BD local    │           │ Conocimiento  │
        │ (FlexSearch)│           │ (chunks + QA) │
        │             │           │ + Router de   │
        │ estadísticas│           │   intención   │
        │ predicción  │           │ (chat datos)  │
        └──────┬──────┘           └───────┬───────┘
               │                          │
        ┌──────▼──────────────────────────▼───────┐
        │              Capa de datos               │
        │  dbLocal (Dexie, solo lectura)           │
        │  db (Dexie, escritura)                   │
        │  [APK] SQLite FTS5 (KB nativa)           │
        └──────────────────────────────────────────┘
```

**Tres superficies de uso:**

| Superficie | Módulo que la usa | Motor |
|---|---|---|
| **Búsqueda Inteligente** (barra) | `mod_ia_jutia.buscar()` | `iaJutia.buscar()` (FlexSearch sobre 4 tablas) + `iaKb.buscar()` (chunks de documentos) |
| **Base de Conocimiento** | Carga/elimina docs TXT/MD/DOCX/PDF | `iaKb.agregarDocumento()/eliminarDocumento()` |
| **Chat** ("Pregunta a tus documentos") | `mod_ia_jutia.preguntar()` | `iaKb.responderChat()` → router de intención |

**Backend dual de la KB:** la capa de conocimiento detecta en runtime si corre en APK (`window.AHA_NATIVE`) → usa **SQLite FTS5** (plugin Capacitor); en web/file:// usa **Dexie + FlexSearch en memoria**. La capa de negocio (Dexie original) no se toca.

---

## 2. core/ia.js — `window.iaJutia`

### 2.1 Inicialización e índices

`iaJutia.init()` construye **4 índices FlexSearch** (uno por tabla), todos con:

```js
new FlexSearch({
  doc: { id: 'id', field: [...campos] },
  tokenize: 'forward',   // prefijos: "mar" encuentra "maria"
  threshold: 20,         // tolerancia a typos
  resolution: 3,
  cache: true
});
```

| Índice | Campos indexados |
|---|---|
| `indexClientes` | nombre, nombreNorm, telefono, email |
| `indexProfesionales` | nombre, nombreNorm, especialidad |
| `indexServicios` | nombre, nombreNorm, descripcion, categoria |
| `indexCitas` | clienteNombre, clienteNombreNorm, servicioNombre, profesionalNombre, fecha, hora, notas |

**Normalización acento-insensitive:** cada entidad se indexa con un campo extra `*Norm` (`_conNorm()` → minúsculas + `normalize('NFD').replace(/[\u0300-\u036f]/g,'')`). La query también se normaliza antes de buscar → "jose" encuentra "José".

### 2.2 Cache por entidad + reindexación en vivo

- `_cacheado*` es **por entidad** (clientes/profesionales/servicios/citas), NO global.
- `indexarTodo(forzar)` corre las 4 indexaciones en paralelo con `Promise.all`.
- **El índice nunca queda obsoleto**: `window.addEventListener('modulo-refresh')` → cuando un módulo guarda/elimina datos, `reindexarEntidad(tabla)` **recrea el índice de esa entidad** (nuevo `FlexSearch` + reindexación forzada). Este evento lo disparan los módulos CRUD (`clientes`, `citas`, etc.).

### 2.3 Búsqueda con scoring ponderado

`buscar(query, limit=10)`:

1. Normaliza la query.
2. Busca en los 4 índices (hasta 6 resultados por tipo).
3. Calcula `_score` por resultado según su tipo:

| Tipo | Peso |
|---|---|
| cliente | nombre +3 · telefono +2 · email +1 · +1 si tiene visitas |
| profesional | nombre +3 · especialidad +2 |
| servicio | nombre +3 · categoria +2 · descripcion +1 |
| cita | cliente/profesional +3 · servicio +2 · **futura +1** · notas +1 |

4. Filtra `_score > 0`, ordena desc, deduplica por `tipo-id`, limita.

**Por qué existe el scoring manual:** FlexSearch v0.6 devuelve resultados con su propio orden, pero el orden por relevancia de campo (nombre > telefono > email) lo define este score. Sin él, "maria" podría devolver primero un email que contiene "maria".

### 2.4 Estadísticas (`estadisticas()`)

Consulta Dexie y devuelve: `totalClientes`, `totalCitas`, `totalServicios`, `citasHoy` (fecha === hoy), `citasPendientes` (estado 'pendiente'), `ingresosHoy` (citas de hoy con estado 'completada', suma de `monto`). **Es la fuente de datos del chat** (vía `responderDatos()`).

### 2.5 Predicción de ocupación (`predecirOcupacion(historial)`)

Algoritmo estadístico simple (NO ML):

1. Toma citas de los **últimos 30 días**.
2. Agrupa por fecha → promedio de citas/día.
3. Agrupa por día de la semana (domingo..sábado) → promedio por día → **día pico** y **día valle**.
4. Confianza: `alta` (>15 días con datos) · `media` (>5) · `baja`.

Devuelve `{ confianza, promedio, porDiaSemana, diaPico, diaValle, numDias }`.

---

## 3. core/ia-kb.js — `window.iaKb` (Base de Conocimiento)

### 3.1 Init y backend dual

```js
init() {
  if (window.AHA_NATIVE && esNativo() && Capacitor) → backend = 'sqlite'
  else → backend = 'web' (Dexie + FlexSearch)
}
```

**SQLite (APK):** crea tabla `documentos` + tabla virtual `chunks_fts USING fts5(..., tokenize='unicode61 remove_diacritics 2')` → búsqueda sin acentos nativa del motor.

**Web (file://):** tablas Dexie `documentos_ia` y `chunks_ia` + índice FlexSearch en memoria. `_initWeb()` además **limpia chunks huérfanos** (chunks cuyo docId ya no existe) con `bulkDelete`.

### 3.2 Chunking (`_chunkear(texto, tamMax=600, solape=100)`)

Convierte un documento en fragmentos superpuestos:

1. Normaliza whitespace.
2. Divide en **frases** conservando puntuación (`split(/(?<=[.!?…])\s+|\n+/)`).
3. Acumula frases hasta `tamMax` caracteres; al cortar, conserva la **última frase del chunk anterior como solape** (100 chars) → el contexto no se pierde entre fragmentos.

### 3.3 Ingesta (`agregarDocumento(nombre, tipo, texto)`)

- **Web:** `db.documentos_ia.add()` + `db.chunks_ia.bulkAdd(rows, { allKeys: true })` — **obligatorio `{allKeys:true}`**: sin él Dexie devuelve un número (última key) y solo el primer chunk recibe id → el resto no se indexa. Después añade cada chunk con su id al índice FlexSearch.
- **SQLite:** `INSERT` en `documentos` + loop de `INSERT` en `chunks_fts`, reutilizando el `lastId` del documento.

Los documentos **no entran en el backup** `.ahabackup` — son regenerables por el usuario.

### 3.4 Búsqueda de chunks (`buscar(query, limit)`)

**SQLite:** `_escaparFTS()` tokeniza la query (`[\wáéíóúüñ]+`), envuelve cada token entre comillas (AND implícito) y ejecuta `MATCH ? ... ORDER BY bm25(chunks_fts)` (ranking BM25 del propio FTS5).

**Web (FlexSearch):**
1. `_terminosQuery()` → normaliza, extrae tokens `[\w]+` de >1 char y **filtra stopwords** (`_STOPWORDS`: como, se, el, la, de, que, con, para, hay, tiene…).
2. Para cada término, busca en el índice y **cuenta cuántos términos de la query coinciden en cada chunk** (`porChunk` Map con contador `n`), verificando que el término aparezca de verdad en el texto normalizado del chunk (evita falsos positivos del índice).
3. Ordena por `n` desc → **el pasaje con más términos coincidentes es el más relevante**.

### 3.5 QA por pasajes (`responder(query)`)

1. `buscar(query, 5)`.
2. Si no hay resultados → mensaje fijo "No encontré información relevante…".
3. Toma el `top` (hasta 3 chunks) y construye respuesta en lenguaje natural:
   - 1 chunk → `"Según tus documentos: '…texto COMPLETO…'"` (usa `texto`, NO `snippet` — el snippet recortado cortaría el inicio del pasaje).
   - Varios chunks → puntos con `•`, consolidando hasta ~1400 chars.
4. Adjunta `fuentes` (docNombre + docTipo) que la UI muestra como badges.

**Importante:** esto NO es generación de lenguaje. Es **extracción de pasajes relevantes** con una plantilla de presentación. No alucina (no inventa), pero tampoco parafrasea ni resume.

### 3.6 Router de intención del chat (`responderChat(query)`) — [feature bug 27]

`modules/ia-jutia.js` `preguntar()` delega en `responderChat()`. El router decide si la pregunta es sobre **datos de la app** o sobre **documentos**:

```
responderChat(query)
  ├─ query vacía → { respuesta: '', fuentes: [] }
  ├─ _clasificarIntencion(query)
  │    hitsDatos = keywords _KW_DATOS presentes en query normalizada
  │    hitsDocs  = keywords _KW_DOCS presentes
  │    hitsDocs>0 && hitsDatos==0 → 'documentos'
  │    hitsDatos>0 && hitsDocs==0 → 'datos'
  │    si no → 'ambiguo'
  ├─ 'datos' → responderDatos(query); si respuesta válida → devolver;
  │            si no → _respuestaDesdeDocs(query)
  ├─ 'documentos' → responder(query)  // QA clásico, sin cambios
  └─ 'ambiguo' → Promise.all([responderDatos, responder]) en paralelo;
                 prioriza datos; si no, docs; si no, _mensajeGuia()
```

**Regla uniforme de "respuesta válida":** respuesta no vacía **Y** que no empiece con el prefijo `'No encontré'` (acoplamiento documentado en el código — si se reformula ese copy, revisar `responderChat`).

**Keywords:**

```js
_KW_DATOS = ['total','cuantos','cuantas','clientes','citas','servicios','profesionales',
  'hoy','ingresos','ganancia','ocupacion','prediccion','semana','mes','proximas',
  'pendientes','completadas','visitas','estadisticas','mejor','peor','promedio',
  'pico','valle','categoria','comparar','comparativa','ganado','cuanto']

_KW_DOCS = ['politica','horarios','requisitos','procedimiento','pago','reembolso',
  'cancelacion','promociones','documento','precios','tarifas','incluye','cuesta',
  'como','cuales son','que servicios ofrecen']
```

**Colisiones conocidas (aceptadas):** "¿cuánto cuesta…?" y "¿qué servicios ofrecen?" matchean ambas listas → caen a `ambiguo`, que prueba ambos y prioriza datos. El modo ambiguo es la red de seguridad.

### 3.7 `responderDatos(query)` — consultas a la BD local

Orden de evaluación (importante — es un árbol de ifs, no un switch):

| # | Condición | Respuesta | Fuente |
|---|---|---|---|
| A1 | `ingreso/ganancia/ganado` + `hoy` | "Los ingresos de hoy son **$X**." | `stats.ingresosHoy` |
| A2 | `hoy` | "Hay **N citas** hoy (X pendientes, Y completadas)." | `stats.citasHoy` + consulta citas del día |
| A3 | `total/cuantos/cuantas` **y no** `proximas` | Totales por entidad (cliente/servicio/cita/profesional) | `stats` + getAll |
| B1 | `proximas` | "**Cliente** tiene **N citas próximas**: fechas…" | getAll citas + matching de nombre de cliente en la query |
| B2 | `servicio` + `categoria/depilacion/facial/masaje` | Lista servicios por categoría | getAll servicios |
| B3 | `visitas` o (`cliente` + `mas`) | Cliente con más visitas (solo completadas) | getAll citas agrupadas |
| C1 | `ocupacion/prediccion/pico/valle` | "Ocupación promedio X citas/día. Pico: …, valle: …" | `predecirOcupacion()` |
| C2 | `profesional` + `ingreso/ganancia/ganado` | Profesional que más genera | getAll citas agrupadas |
| C3 | `ingreso/ganancia/ganado` + `semana` | Comparativa semana actual vs anterior con % variación | getAll citas completadas |

**Matching de nombre en próximas citas (B1):** normaliza cada cliente y busca en la query el nombre completo o el **primer nombre (>2 chars)** — tolera "próximas citas de Juan" para "Juan Pérez".

**Precedencia crítica (bug corregido):** el bloque de totales (A3) excluye `proximas` (`!q.includes('proximas')`) — sin ese guard, "cuántas citas próximas tiene Juan" caía en totales por la keyword "cuantas".

### 3.8 Snippet (`_snippet(texto, q, radio=90)`)

Encuentra la primera aparición de cualquier token de la query y recorta `radio` caracteres a cada lado con elipsis. **Solo para las tarjetas de la Búsqueda Inteligente** — el QA del chat usa el chunk completo.

---

## 4. modules/ia-jutia.js — UI y orquestación

### 4.1 Estructura de la pantalla

1. **Búsqueda Inteligente** — input con debounce 200ms → `_ejecutarBusqueda()`.
2. **Base de Conocimiento** — upload (TXT/MD/DOCX/PDF) + lista de documentos con eliminar.
3. **Chat** — burbujas usuario (violeta #8B5CF6) / IA (gris #F3F4F6), botón "Nuevo chat", chips de sugerencias.
4. **Estadísticas** (totales + ingresos hoy) y **Predicciones** (ocupación + confianza + pico/valle).

### 4.2 Búsqueda combinada BD + documentos

`_ejecutarBusqueda(query)` corre en paralelo `iaJutia.buscar(query)` (BD) y `iaKb.buscar(query, 4)` (documentos), fusiona resultados, y cada tarjeta tiene su acción:

- Cliente → `navegarA('clientes')` con `accionVerCliente=id`
- Profesional → `navegarA('profesionales')` con `accionVerProfesional=id`
- Servicio / Cita → navegar al módulo
- **Documento** → `preguntarDesdeBusqueda(query)` → pega la query en el chat y la pregunta (QA completo con fuentes)

### 4.3 Chat persistido

- `localStorage['jutia_chat']` → array de mensajes `{rol, texto, fuentes}`. Sobrevive a recargas.
- "Nuevo chat" limpia el key y re-renderiza la vista vacía con sugerencias.
- Indicador "escribiendo…" con 3 dots animados (`@keyframes blink` en index.html) + `try/catch/finally` en `preguntar()` para que **nunca se quede atascado** aunque `responderChat` falle.
- `localStorage['jutia_historial']` → últimas 8 búsquedas recientes de la barra.

### 4.4 Extracción de documentos

| Formato | Método | Librería |
|---|---|---|
| TXT/MD | `file.text()` | nativo |
| DOCX | regex sobre `word/document.xml` dentro del ZIP | JSZip (ya vendored) |
| PDF | `pdfjsLib.getDocument()` + `getTextContent()` por página (máx 50) | pdf.min.js **lazy-load** solo al usarse |

### 4.5 postRender()

Se ejecuta tras render: carga historial, renderiza chat, `iaJutia.init()` + `indexarTodo()` si no está listo, `iaKb.init()` si no está listo, lista documentos, calcula predicción y pinta la barra de ocupación + día pico/valle.

---

## 5. Flujo completo de una pregunta del chat

```
Usuario: "Total Clientes"
  ↓
preguntar() [ia-jutia.js]
  ↓ guarda burbuja usuario + typing
responderChat("Total Clientes") [ia-kb.js]
  ↓
_clasificarIntencion → 'datos' (solo _KW_DATOS)
  ↓
responderDatos("total clientes")
  ↓ q.includes('total') && !proximas && q.includes('cliente')
  → "Tienes **10 clientes** registrados."
  ↓
regla válida ✓ → respuesta
  ↓
_appendChat('ia', respuesta, []) → burbuja IA + scroll
```

```
Usuario: "¿Cuál es la política de cancelación?"
  ↓
_clasificarIntencion → 'documentos' (solo _KW_DOCS)
  ↓
responder("¿Cuál es la política de cancelación?")
  ↓ _terminosQuery → [politica, cancelacion]
  ↓ contar coincidencias en chunks → top chunks
  → "Según tus documentos: '…texto completo…'"
  + fuentes [docNombre]
```

```
Usuario: "¿cuánto cuesta la depilación?"  (colisión de keywords)
  ↓
_clasificarIntencion → 'ambiguo'
  ↓
Promise.all([responderDatos, responder])  // paralelo
  → datos: no responde (sin handler) → descartado
  → docs: responde → "Según tus documentos…"
```

---

## 6. Limitaciones actuales (por qué "no parece muy inteligente")

1. **Es léxico, no semántico.** "¿Qué promociones tienen para clientes nuevos?" matchea chunks por palabras sueltas; una pregunta con las mismas palabras pero distinto significado puede traer el pasaje equivocado. Sin sinónimos ni embeddings, no entiende paráfrasis.
2. **El QA no redacta**: devuelve el pasaje literal entre comillas. No resume, no sintetiza, no reformula. Un LLM pequeño podría convertir "aquí está el pasaje" en una respuesta conversacional.
3. **El router de intención es por keywords hardcodeadas**: una pregunta de datos que no contenga ninguna keyword cae a documentos o a la guía.
4. **No hay memoria conversacional**: cada pregunta es independiente; no puede responder "¿y del mes pasado?" refiriéndose a la pregunta anterior.
5. **Los documentos no entran en backup** (decisión de diseño: regenerables).
6. **Extracción PDF/DOCX es básica** (texto plano sin estructura: tablas, encabezados y listas pierden jerarquía).

---

## 7. Hoja de ruta: LLM pequeño + RAG — consejos

### 7.1 La decisión clave: ¿generación o comprensión?

El salto de calidad que percibirás NO viene de un LLM generativo, viene de **comprensión semántica** (embeddings). El LLM generativo solo mejora la *presentación* de la respuesta.

| Necesidad | Tecnología | Peso aprox. | ¿Encaja en "pocos MB"? |
|---|---|---|---|
| **RAG semántico** (entender significado de preguntas y chunks) | Modelo de **embedding** (MiniLM-multilingual, BGE-small, E5-small) | 20–120 MB | ✅ **SÍ** |
| Clasificación de intención (mejorar `_clasificarIntencion`) | MiniLM / DistilBERT clasificador | 5–50 MB | ✅ **SÍ** |
| **Generación** de respuestas redactadas | SmolLM2-1.7B, Phi-3-mini, Llama-3.2-1B (cuantizados 4-bit) | 700 MB – 2.5 GB | ❌ NO (pesan mucho) |
| Generación mínima de juguete | TinyStories 28M / SmolLM-135M | 30–270 MB | ⚠️ Parcial (calidad pobre, inglés mayormente) |

**Conclusión honesta:** un LLM generativo útil **no existe en pocos MB**. Lo que SÍ cabe en pocos MB y transforma la "inteligencia" percibida es un **modelo de embeddings + RAG**.

### 7.2 Arquitectura recomendada (fase 1 — barata y offline)

```
Pregunta del chat
  ↓
1. Embeddings de la pregunta  (MiniLM-multilingual, ONNX, ~23MB int8)
  ↓
2. Similarity search vs embeddings de los chunks
   (coseno, k=5)  → chunks semánticamente cercanos
  ↓
3. Respuesta = pasaje(s) relevante(s)  (lo que ya hace responder())
```

- **Modelo:** `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` o `intfloat/multilingual-e5-small` exportado a **ONNX** (int8) → ~20–90 MB.
- **Runtime en navegador:** `onnxruntime-web` (wasm, ~15 MB) o **Transformers.js** (wrapper, API más fácil).
- **Almacenamiento de embeddings:** en Dexie (tabla `chunk_embeddings` o columna en `chunks_ia`) — ~384–512 floats por chunk (~2 KB/chunk).
- **Rendimiento:** búsqueda por fuerza bruta coseno es viable hasta ~10k chunks (cálculo simple); para más, indexar con `hnswlib` o usar la búsqueda MIP de FlexSearch sobre un campo embedding string, o index vectorial plano.

**Mejora inmediata del router:** reemplazar/aumentar `_clasificarIntencion()` con un mini-clasificador (embedding de la pregunta + distancia a prototipos "datos"/"documentos"), eliminando las colisiones de keywords.

### 7.3 Fase 2 (opcional, pesada): LLM generativo pequeño

Solo si necesitas respuestas **redactadas** ("Según tus documentos, la cancelación requiere 24h de aviso y tiene un cargo de $50…" en vez de el pasaje literal):

- **WebLLM** (WebGPU): carga SmolLM2-1.7B-Instruct o Phi-3-mini-4k cuantizados q4 → 1–2 GB. Requiere Chrome/Edge con WebGPU habilitado (desktop); en APK el WebView de Android **no garantiza WebGPU** → alternativa: **llama.cpp / ONNX Runtime con ejecución CPU** en un WebView potente (lento pero funcional).
- **Realidad del peso:** 1.7B q4 ≈ 1.1 GB, 0.5B q4 ≈ 350 MB. En una app que hoy pesa <1 MB de JS, esto es un cambio de paradigma de almacenamiento.
- **RAG + LLM (RAG generativo):** el LLM recibe el chunk recuperado como contexto (prompt) y redacta la respuesta **con fuente** — reduciendo alucinaciones. Prompt sugerido:

```
Eres el asistente de AHA Citas. Responde SOLO con la siguiente
información, citando la fuente. Si no está en el contexto, di
que no lo sabes.
CONTEXTO: {chunk recuperado}
PREGUNTA: {query}
```

- **En file://**: los modelos deben leerse como `ArrayBuffer`/Blob (fetch de file:// no funciona con `file://` path en algunos navegadores; en Windows/Chrome funciona vía `file://` con flags o servir local; en APK se colocan en `assets/` del WebView y se leen con `fetch` capacitado o `Filesystem` plugin).

### 7.4 Plan de implementación sugerido (incremental)

| Paso | Qué | Esfuerzo | Impacto |
|---|---|---|---|
| 1 | Embeber chunks al ingestar (`agregarDocumento`) | Medio | — |
| 2 | Embeber pregunta + coseno top-k en `responder()` | Medio | ⭐⭐⭐ Comprensión semántica |
| 3 | Clasificador de intención por embeddings | Bajo | ⭐⭐ Router robusto |
| 4 | (Opcional) LLM generativo vía WebLLM para redactar | Alto | ⭐⭐⭐ Respuestas naturales |
| 5 | Memoria conversacional (ventana de N mensajes como contexto) | Bajo | ⭐ Compañero de chat |

**Vendoring:** igual que el resto de libs — descargar `onnxruntime-web` + modelo ONNX a `assets/` (el proyecto no usa CDN ni internet en runtime; ver `scripts/descargar-libs.ps1` como patrón).

### 7.6 Estado de implementación (RAG semántico activo)

Los pasos **1 y 2** de la tabla anterior están **implementados** y funcionando (`core/embeddings.js` + integración en `core/ia-kb.js`):

| Paso | Estado |
|---|---|
| 1. Embeber chunks al ingestar (`agregarDocumento`) | ✅ **Hecho** — `chunks_ia.embedding` (Float32Array), property no indexada (sin bump de schema Dexie) |
| 2. Embeber pregunta + coseno top-k en `buscar()`/`responder()` | ✅ **Hecho** — `_buscarSemantico()` intenta cosine primero; fallback a FlexSearch keyword |
| 3. Clasificador de intención por embeddings | ⬜ Futuro |
| 4. LLM generativo (WebLLM) | ⬜ Futuro (fase 2) |
| 5. Memoria conversacional | ⬜ Futuro |

**Detalles técnicos implementados:**
- Modelo: `assets/models/minilm-l12-v2-int8.onnx` (Xenova, **113 MB** int8) + `minilm-l12-v2-tokenizer.json` (**16 MB**, SentencePiece/Unigram 250k vocab).
- Runtime: `assets/js/libs/ort.min.js` (onnxruntime-web **1.21.1**, build WASM-only) + `ort-wasm-simd-threaded.mjs/.wasm` (10.5 MB) cargados lazy por ORT.
- Tokenizer correcto: **Unigram + Viterbi** (no WordPiece). `▁` Metaspace, ids `<s>`=0/`<pad>`=1/`</s>`=2/`<unk>`=3, normalización NFD, pre-tokenize WhitespaceSplit+Metaspace, Viterbi máximo-score, post-process `<s>+seq+</s>` (MAX_SEQ 128).
- Pipeline: inputs ONNX `input_ids`/`attention_mask`/`token_type_ids` → output `last_hidden_state` → **MEAN pooling** sobre attention_mask → **L2 normalize** → Float32Array(384) (equivalente a sentence-transformers).
- Init **lazy en background** (`_initEmbeddingsBg()`); nunca bloquea `iaKb.init()`; si falla embeds → `buscar()` usa keyword sin romper nada.

**Limitación importante (contexto de ejecución):**
- ✅ **HTTP** (localhost, GitHub Pages, servidor) y **Capacitor APK** (sirve como `https://localhost`/`capacitor://`): embeddings **funcionan** — XHR del modelo y `import()` del `.mjs` están permitidos.
- ❌ **`file://` web** (Chrome): `import()` del `.mjs` y XHR de archivos locales los bloquea CORS (origin `null`) → IA Jutia degrada a búsqueda **keyword** automáticamente (log `[embeddings] Init falló...`). Para usar semántica en el navegador, servir la app por HTTP (o usar el APK).



### 7.5 Consideraciones específicas de AHA Citas

- **Peso del APK:** cada MB cuenta — el modelo de embeddings int8 (~23 MB) es aceptable; un LLM de 1 GB probablemente no (revisar límite de Play Store / descarga).
- **Primera carga:** generar embeddings de todos los chunks al ingestar (lazy por documento) evita bloquear el arranque.
- **Privacidad:** todo local — ventaja competitiva real frente a IAs en la nube.
- **No romper lo que funciona:** `responderDatos()` (plantillas) es determinista y sin alucinaciones — mantenerlo para datos; RAG/LLM solo para documentos.
- **Compatibilidad de modelos ONNX:** verificar que el modelo funcione en `onnxruntime-web` (wasm) — la mayoría de sentence-transformers exportan bien con `optimum-cli export onnx`.

---

## 8. Referencia rápida de archivos

| Archivo | Rol |
|---|---|
| `core/ia.js` | Índices FlexSearch (4 tablas), búsqueda con scoring, estadísticas, predicción de ocupación |
| `core/ia-kb.js` | KB: backend dual (SQLite FTS5 / Dexie+FlexSearch), chunking, ingesta, QA por pasajes, router de intención, responderDatos |
| `modules/ia-jutia.js` | UI: búsqueda inteligente, gestión de documentos, chat persistido, estadísticas/predicciones |
| `core/db.js` | Dexie schema (incluye `documentos_ia`/`chunks_ia`), `dbLocal` de solo lectura |
| `admin/index.js` | Seed data + appRouter.init() |
| `assets/js/libs/` | FlexSearch, JSZip, pdf.min.js (lazy) |
| `AGENTS.md` / `specs/aha-citas.md` | Convenciones + bug log (Bug 27 = router de intención) |