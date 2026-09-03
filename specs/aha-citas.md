# Especificación Técnica: AHA Citas

## 🎯 Descripción
Agenda de Citas offline para negocios de servicios (spas, clínicas, barberías, consultorios). App 100% offline-first que permite registrar clientes, agendar citas, gestionar servicios y profesionales, generar reportes, exportar backup/restore con formato ZIP (.ahabackup). Incluye búsqueda inteligente con IA Jutia Full (búsqueda + Base de Conocimiento con QA sobre documentos).

## ✅ Criterios de Aceptación (Gherkin)

```
Feature: Gestión de Citas
  Scenario: Agendar nueva cita
    Given un cliente registrado y un servicio disponible
    When selecciono fecha y hora disponible
    Then la cita se guarda en IndexedDB
    And aparece en la agenda del día

Feature: Búsqueda de Clientes
  Given hay clientes registrados en la base local
  When escribo en el campo de búsqueda
  Then IA Jutia encuentra coincidencias por nombre/teléfono/email

Feature: Reporte Diario
  Given hay citas completadas en el día
  When entro al módulo de reportes
  Then veo total de citas, ingresos y desglose por servicio
```

## 🧱 Arquitectura y Módulos

### Enfoque: SPA modular con Alpine.js
- Hash-based routing via Alpine stores
- Módulos independientes como objetos globales `mod_*`
- Comunicación via Alpine stores + CustomEvents

### Módulos
| Módulo | Archivo | Dependencias |
|--------|---------|--------------|
| Dashboard | `modules/dashboard.js` | db, stats |
| Clientes | `modules/clientes.js` | db, ia-jutia |
| Agenda Citas | `modules/citas.js` | db |
| Servicios | `modules/servicios.js` | db |
| Reportes | `modules/reportes.js` | db, chart.js |
| Configuración | `modules/configuracion.js` | db (settings), BackupManager |
| Notificaciones | `modules/notificaciones.js` | db |
| IA Jutia | `modules/ia-jutia.js` | flexsearch, db |
| Profesionales | `modules/profesionales.js` | db |

## 📐 Modelo de Datos Detallado

### Tablas (Dexie schema)

| Tabla | Campos | Cifrado | Índices |
|-------|--------|---------|---------|
| clientes | id, nombre, telefono, email, direccion, notas, **avatar**, totalVisitas, totalGastado, creadoEn | telefono, email, direccion | nombre, telefono, email |
| citas | id, clienteId, clienteNombre, **clienteAvatar**, servicioId, servicioNombre, profesionalId, profesionalNombre, fecha, hora, duracion, monto, estado, notas, creadoEn | — | clienteId, fecha, estado |
| servicios | id, nombre, descripcion, categoria, duracion, precio, activo | — | nombre, categoria |
| profesionales | id, nombre, especialidad, telefono, activo | telefono | nombre |
| configuracion | id, clave, valor | — | clave |
| notificaciones | id, tipo, titulo, mensaje, leida, creadoEn | — | tipo, leida |
| historial | id, clienteId, tipo, descripcion, creadoEn | — | clienteId |

### Relaciones
- `citas.clienteId` → `clientes.id`
- `citas.servicioId` → `servicios.id`
- `historial.clienteId` → `clientes.id`

## 🔐 Seguridad y Datos
- Cifrado AES de campos sensibles (teléfono, email, dirección)
- Todo almacenado localmente en IndexedDB
- Sin transmisión de datos a servidores externos
- Export opcional como `.ahabackup` (ZIP con data.json + metadata.json + assets/avatars/) vía JSZip
- Import: reemplaza todos los datos, restaura avatares como Object URLs en file://

## 🎨 UI/UX y Animaciones
- **Paleta unificada**: teal primario (#1a6b4c), violeta secundario (#7C3AED), ámbar servicios (#D97706), azul reportes (#0284C7). Success (#10B981), warning (#F59E0B), error (#EF4444)
- Fondo verde muy claro (#f0fdf4) y superficies blancas
- Esquinas redondeadas (rounded-2xl), sombras suaves
- Skeleton loading en todos los módulos
- Animate.css para transiciones suaves entre módulos
- Toast notifications para feedback de acciones
- **Badges de estado CSS** (`.badge-ok`, `.badge-err`, `.badge-warn`, `.badge-info`, `.badge-muted`) — reemplazan `bg-success/10` que no existen en Tailwind precompilado
- **Avatares de clientes**: Upload de foto en formulario, guardada como base64 en IndexedDB. Fallback a initial del nombre. Helper `avatarHtml()` en `core/ui.js`. Seed data con 5 fotos pre-cargadas en `assets/avatars/`. Avatares visibles en: tarjetas clientes, detalle cliente, búsqueda, citas, dashboard, IA Jutia.
- **Header mobile**: Logo "A" + nombre módulo + indicador estado (dot pulsante), hamburguesa con estilo propio (`.app-header-menu`)
- **Dashboard mobile**: KPI hero (`.kpi-hero`) con borde teal + KPIs mini (`.kpi-mini`), acciones rápidas en grid 3 columnas (`.qa-card-*`), calendario por cards (`.cal-prof-card`, `.cal-day-cell`) reemplaza tabla
- **CSS classes del sistema** (agregadas en `<style>` de index.html):
  - Badges: `.badge-ok`, `.badge-err`, `.badge-warn`, `.badge-info`, `.badge-muted`
  - KPI: `.kpi-hero`, `.kpi-hero-icon`, `.kpi-mini-value`, `.kpi-mini-label`
  - Dashboard: `.qa-card`, `.qa-card-purple`, `.qa-card-amber`, `.qa-card-blue`, `.cite-row`
  - Calendario: `.cal-prof-card`, `.cal-prof-header`, `.cal-prof-name`, `.cal-total`, `.cal-days-row`, `.cal-day-cell`, `.cal-day-empty`
  - Header: `.app-header`, `.app-header-menu`, `.app-header-brand`, `.app-header-logo`, `.app-header-title`, `.app-header-dot`

## 🧭 User Journeys

### Journey 1: Agendar cita
1. Usuario abre la app → ve Dashboard
2. Click "Nueva Cita" → se abre modal
3. Selecciona cliente (búsqueda con IA), servicio, profesional
4. Elige fecha y hora disponible
5. Confirma → cita guardada → toast éxito → redirige a agenda

### Journey 2: Reporte diario
1. Usuario navega a Reportes
2. Ve resumen: total citas, completadas, ingresos
3. Revisa gráficos por estado y por servicio
4. Exporta a PDF o Excel si necesita

### Journey 3: Backup & Restore
1. Usuario navega a Configuración → sección Datos
2. Click "Exportar Backup" → descarga `.ahabackup` con datos + avatares comprimidos
3. Click "Importar Backup" → selecciona archivo → confirma reemplazo
4. Todos los datos se reemplazan, avatares se restauran

## ✅ Testing Criteria

### Unitarios
- CRUD operaciones en Dexie para cada tabla
- Cifrado/descifrado de campos sensibles
- Búsqueda FlexSearch retorna resultados correctos

### E2E (Playwright)
- Flujo completo: registrar cliente → crear cita → marcar completada
- Navegación entre todos los módulos
- Exportación de datos (backup .ahabackup, PDF, Excel)
- Importación de backup con restauración de avatares

## 📚 Librerías Adicionales
- FlexSearch.js → `assets/js/libs/flexsearch.js` (IA Jutia Full — búsqueda + Base de Conocimiento)
- JSZip v3.10.1 → `assets/js/libs/jszip.min.js` (Backup/Restore ZIP .ahabackup)
- ONNX Runtime Web v1.21.1 → `assets/js/libs/ort.min.js` (WASM-only, commiteado ~45 KB); WASM `ort-wasm-simd-threaded.mjs/.wasm` (10.5 MB) NO commiteado — se descarga con `scripts/descargar-libs.ps1` (RAG semántico — embeddings)
- Modelo embeddings `Xenova/paraphrase-multilingual-MiniLM-L12-v2` int8 ONNX → `assets/models/minilm-l12-v2-int8.onnx` (~113 MB) + tokenizer `minilm-l12-v2-tokenizer.json` (~16 MB). **NO commiteados al repo** (superan límite y son descargas pesadas) — se descargan con `scripts/descargar-libs.ps1` (curl con resume desde HuggingFace)

## 🧠 IA Jutia
- Perfil: Full (búsqueda inteligente + Base de Conocimiento)
- Motor: FlexSearch v0.6.30 (búsqueda full-text client-side, tokenize forward + cache)
- Indexa clientes (nombre, teléfono, email), profesionales, servicios y citas
- **Reindexación automática**: `core/ia.js` se suscribe a `modulo-refresh` → `reindexarEntidad(tabla)` recrea solo el índice afectado (clientes/profesionales/servicios/citas). `_cacheado*` es por-entidad, NO global — el índice nunca queda obsoleto al crear/editar datos
- **Búsqueda inteligente**: índices con `threshold: 20` + `resolution: 3` (tolerancia a typos: "juan lope" → "Juan López") y campos normalizados `*Norm` sin acentos (`_conNorm()`: "miguel angel" → "Miguel Ángel"); `buscar()` normaliza la query. Resultados con `_score` ponderado (nombre > telefono/email > otros; citas futuras +1) y deduplicados
- **Búsqueda combinada**: la Búsqueda Inteligente del módulo combina BD (`iaJutia.buscar`) + documentos (`iaKb.buscar`) en tarjetas con badge "Documento" + snippet; click en documento → `preguntarDesdeBusqueda()` lanza la consulta en el chat
- **Base de Conocimiento** (`core/ia-kb.js`): documentos TXT/MD/DOCX/PDF → chunks (600 chars, solape 100) → tabla Dexie `chunks_ia` (con `embedding` Float32Array 384d, property no indexada => sin bump de schema) → índice FlexSearch (campo `texto` + `textoNorm`) → QA con fuentes citadas (chips con docNombre)
- **RAG semántico** (`core/embeddings.js`, `window.embeddings`): ONNX Runtime Web (build WASM-only) + `paraphrase-multilingual-MiniLM-L12-v2` int8 (384d). Tokenizer SentencePiece **UNIGRAM** (no WordPiece) + Viterbi; inputs ONNX `input_ids`/`attention_mask`/`token_type_ids` → `last_hidden_state` → MEAN pooling sobre attention_mask + L2 normalize. `agregarDocumento()` vectoriza cada chunk (batch); `buscar()`/`responder()` intenta **cosine similarity primero** (`_buscarSemantico`) y hace **fallback a FlexSearch keyword** si embeddings no están listos o fallan. Init lazy en background (`_initEmbeddingsBg()`), nunca bloquea `iaKb.init()`. **Contexto**: funciona en HTTP y Capacitor APK; en `file://` Chrome bloquea `import()`/XHR locales → degrada a keyword automáticamente
- **QA consolidado**: `responder()` consolida los top-3 chunks **completos** (`r.texto`, no `r.snippet`) — nunca corta el inicio del pasaje — en una respuesta con bullets + fuentes (límite ~1400 chars). `buscar()` (web) usa cosine primero y rankea por semejanza; fallback keyword por nº de términos de la query coincidentes; los snippets recortados quedan solo para tarjetas de la Búsqueda Inteligente
- Tablas Dexie extra: `documentos_ia` (++id, nombre, tipo, fecha, creadoEn) + `chunks_ia` (++id, docId, idx, texto) — version bump aditivo. `embedding` es property NO indexada en `chunks_ia` (no requiere bump de schema)
- **Indexado**: `agregarDocumento()` SIEMPRE usa `db.chunks_ia.bulkAdd(rows, { allKeys: true })` — sin `allKeys` Dexie devuelve un número y solo el chunk 1 entra al índice FlexSearch
- **Limpieza**: `_initWeb()` elimina chunks huérfanos (docId sin documento_ia existente)
- **Chat**: burbujas usuario (teal #1a6b4c) / IA (gris #F3F4F6) con historial persistente en localStorage (`jutia_chat`), indicador "escribiendo…" (`@keyframes blink`), preguntas sugeridas al inicio, botón "Nuevo chat", fuentes citadas como chips
- Estadísticas: totales, citas hoy, ingresos, ocupación
- Predicción: promedio de citas/día con nivel de confianza (día pico/valle por día de semana)

## ⚙️ Configuración (project.config.js)

```js
modulosActivos: ['dashboard', 'clientes', 'citas', 'servicios', 'reportes', 'configuracion', 'notificaciones', 'ia-jutia']
```

## 🐛 Bugs Conocidos y Correcciones

### Bug 1: appShell is not defined
- **Causa**: `Alpine.data('appShell', ...)` se registraba en `alpine:init` pero Alpine.js iniciaba antes de que `core/app.js` se cargara.
- **Solución**: Definir `window.appShell = () => ({...})` como función global y cargar `core/app.js` ANTES de `alpine.js`.

### Bug 2: modules stuck on skeleton
- **Causa**: `const mod_dashboard = {...}` NO crea propiedad en `window`. Alpine buscaba `window['mod_dashboard']` y recibía `undefined`.
- **Solución**: Usar `window.mod_dashboard = {...}` en todos los módulos.

### Bug 3: FlexSearch.Document is not a constructor
- **Causa**: FlexSearch v0.6.30 no tiene `FlexSearch.Document`. API distinta a v0.7+.
- **Solución**: Usar `new FlexSearch({doc: {id: 'id', field: [...]}})`.

### Bug 4: Bootstrap Icons font 404
- **Causa**: bootstrap-icons.css referenciaba `./fonts/` pero los fonts están en `assets/fonts/`, no en `assets/css/fonts/`.
- **Solución**: Cambiar a `../fonts/` en el CSS.

### Bug 5: Modales transparentes (sin Tailwind utilities)
- **Causa**: DaisyUI v4 full.css NO incluye Tailwind utilities (flex, grid, p-4, etc.). La página se veía sin estilo.
- **Solución**: Usar DaisyUI v3 (compatible con Tailwind v2) + tailwind.min.css v2.2.19. Agregar estilos inline para `.modal { z-index: 100; }`.

### Bug 6: Botones sin función (reportes, configuración)
- **Causa**: Faltaban onclick handlers en botones de reportes (PDF/CSV) y referencia incorrecta sin `window.` en configuración.
- **Solución**: Agregar `window.mod_reportes.exportarPDF/CSV()` y `window.mod_configuracion.*`.

### Bug 7: Arbitrary values no soportados
- **Causa**: Clases como `bg-[hsl(...)]` y `min-w-[4rem]` requieren JIT de Tailwind, no soportado en CSS pre-compilado.
- **Solución**: Usar `bg-base-200`, `w-16` u otras clases estándar de DaisyUI/Tailwind.

### Bug 8: Modales CRUD faltantes
- **Causa**: Modales (modal-cliente, modal-cita, modal-servicio) no existían en el DOM. Faltaban funciones: guardar(), completar(), cancelar(), eliminar(), buscar(), marcarLeida().
- **Solución**: Cada módulo incluye su propio `<dialog>` DaisyUI con formulario dentro del render(), y todas las funciones CRUD implementadas.

### Bug 9: Alpine directives en x-html no funcionan
- **Causa**: `x-text`, `x-model`, `@click` en HTML inyectado via `x-html` no pueden acceder a variables locales del render().
- **Solución**: Usar `onclick`/`oninput`/`onchange` estándar en lugar de Alpine directives en el contenido de módulos.

### Bug 10: reportes.js coma faltante
- **Causa**: Faltaba una coma tras el cierre de `render()` en reportes.js causando error de sintaxis.
- **Solución**: Añadir la coma faltante.

### Bug 11: clientes.js null guard en nuevoCliente()
- **Causa**: `document.querySelectorAll('#cliente-nombre, ...')` retornaba null cuando el DOM del modal no estaba renderizado.
- **Solución**: Añadir optional chaining (`?.`) en todas las referencias al DOM del modal.

### Bug 12: Dashboard quick actions sin vínculo
- **Causa**: Botones de acciones rápidas en Dashboard no navegaban al módulo correspondiente ni abrían el modal.
- **Solución**: Crear flag global `window.accionPendiente` + hook `postRender()` en cada módulo receptor.

### Bug 13: Dashboard y Reportes sin gráficos ApexCharts
- **Causa**: No existía mecanismo para inicializar ApexCharts tras el render del HTML.
- **Solución**: Implementar hook `postRender()` llamado desde `app.cargarModulo()` tras render + $nextTick.

### Bug 14: IA Jutia sin búsqueda
- **Causa**: FlexSearch v0.6 devuelve documentos completos en `search()`, no `[{field, result: [ids]}]` como en v0.7+.
- **Solución**: `buscar()` retorna array de documentos directamente.

### Bug 15: Temas DaisyUI no funcionaban
- **Causa**: Reglas CSS en `:root` sobrescribían las variables del tema DaisyUI.
- **Solución**: Cambiar selectores a `[data-theme="light"]` para que no compitan con otros temas.

### Bug 16: ApexCharts → Chart.js & NaN errors
- **Causa**: ApexChasts (~320KB) fallaba con NaN cuando containers no tenían dimensiones visibles. Chart.js (~206KB) es más pequeño pero necesita `<canvas>` explícito.
- **Solución**: Migrar a Chart.js v4 UMD. Usar `<canvas>` explícito en template. Pasar canvas a `new Chart(canvas, {...})`. Doble rAF delay en postRender. Verificar `el.isConnected && el.offsetWidth > 0` antes de renderizar.

### Bug 17: Sidebar footer solapaba navegación
- **Causa**: Footer con `position: absolute` se superponía al último item del nav.
- **Solución**: Layout `flex-col` con nav `flex-1 overflow-y-auto pb-16` y footer `shrink-0`.

### Bug 18: Dashboard congelado en skeleton al cargar
- **Causa**: Alpine `init()` ejecuta `cargarModulo('dashboard')` cuando alpine.js carga (antes que modules/*.js). `window.mod_dashboard` es `undefined`, el render se omite, el skeleton queda permanentemente.
- **Solución**: `cargarModulo()` espera con `requestAnimationFrame` poll loop hasta que `window[modName].render` esté disponible.

### Bug 19: "Unsafe attempt to load URL" warning en file://
- **Causa**: Chrome trata `file://` URLs como "unique origins". Cualquier intento de acceso cross-origin (Dexie, fuentes, etc.) genera advertencia en consola.
- **Solución**: Es inocuo para apps offline. Ignorar.

### Bug 20: QA de Base de Conocimiento no respondía preguntas (chunks 2+ no indexados)
- **Causa**: `db.chunks_ia.bulkAdd(rows)` sin opciones devuelve un **número** (la última key generada) cuando hay varias filas, NO un array de keys. Solo el primer row recibía id; el resto entraban a FlexSearch sin id válido y no se indexaban. Solo respondían secciones del chunk 1 (ej. política de cancelación); fallaban promociones, precios, pagos, reembolsos.
- **Solución**: `db.chunks_ia.bulkAdd(rows, { allKeys: true })` — Dexie devuelve siempre el array completo de keys. Verificado: 9/9 preguntas responden; reconstrucción manual del índice con ids reales de Dexie indexaba todo.
- **Bonus**: `_initWeb()` limpia chunks huérfanos (docId sin documento existente).

### Bug 21: Día seleccionado en calendario de citas no se resaltaba
- **Causa**: `seleccionarDia()` solo actualizaba `#lista-citas`; el calendario `#calendario-dias` no se regeneraba, así que el resaltado visual del día no cambiaba (sensación de app "pegada").
- **Solución**: `seleccionarDia()` ahora regenera `#calendario-dias` + título vía `_generarCalendario()` antes de pintar la lista. Verificado en vista semana y mes.

### Bug 22: F5/reload siempre volvía al Dashboard
- **Causa**: `appShell.init()` llamaba `cargarModulo('dashboard')` fijo; el módulo activo no se persistía.
- **Solución**: `app.navegar()` guarda el módulo en localStorage (`aha_ultimo_modulo`); `init()` restaura con `this.modulo = ultimo` ANTES de `cargarModulo()` para que el sidebar coincida con el contenido. Fallback a `dashboard` si el valor no está en `modulosActivos`.

### Bug 23: Botones redundantes "Seleccionar archivo" + "Cargar documento" en Base de Conocimiento
- **Causa**: El `<input type="file">` nativo mostraba su propio botón "Seleccionar archivo" y además existía un botón "Cargar documento" que disparaba el mismo flujo.
- **Solución**: Input oculto (`display:none`) + botón único estilizado que abre el file picker: `document.getElementById('jutia-doc-file').click()`.

### Bug 24: Búsqueda Inteligente no encontraba datos nuevos/creados
- **Causa**: `core/ia.js` construía el índice FlexSearch UNA sola vez (`_cacheado` global = true) y nunca reindexaba al crear/editar/eliminar clientes, citas, servicios o profesionales. Reproducido: cliente nuevo no aparecía en búsqueda hasta llamar `indexarTodo(true)` manualmente.
- **Solución**: `reindexarEntidad(tabla)` recrea el índice de la entidad afectada; `core/ia.js` se suscribe a `modulo-refresh` (CustomEvent con detail = tabla) que emiten todos los módulos tras guardar/eliminar. `_cacheado*` pasa a ser por-entidad. Verificado: cliente nuevo aparece sin recargar.

### Bug 25: Búsqueda Inteligente no incluía documentos de la Base de Conocimiento
- **Causa**: `buscar()` del módulo solo consultaba `iaJutia.buscar()` (BD de la app); `iaKb.buscar()` existía pero no estaba integrado en la caja de búsqueda — solo en el chat QA.
- **Solución**: `_ejecutarBusqueda()` ahora es async y combina BD + `iaKb.buscar(query, 4)`; resultados tipo documento se renderizan como tarjeta con badge "Documento" + snippet; click → `preguntarDesdeBusqueda(query)` lanza la consulta en el chat.

### Bug 26: Respuesta de IA en chat se cortaba al inicio del pasaje
- **Causa**: `responder()` usaba `r.snippet` (recortado por `_snippet()` con radio fijo de 90 chars centrado en el match). Si el término clave aparecía a mitad/final del chunk (chunks de 600 chars), el snippet empezaba con `…` a mitad de oración, perdiendo el título de sección y el contexto previo.
- **Solución**: `responder()` usa el chunk COMPLETO (`r.texto`) en lugar del snippet — nunca corta el inicio. Además `buscar()` (web) ahora rankea chunks por nº de términos de la query coincidentes (Map contador + sort desc) para que `top[0]` sea el pasaje más relevante. Los snippets recortados se conservan solo para tarjetas de la Búsqueda Inteligente (donde la concisión es deseable). Verificado con tests de lógica en Node (6/6).

### Bug 27: Chat respondía preguntas de datos con contenido de documentos
- **Causa**: `preguntar()` siempre llamaba `iaKb.responder()` (solo documentos); "Total Clientes" matcheaba el chunk de promociones por la palabra "clientes" → falso positivo.
- **Solución**: nuevo `responderChat()` con router de intención por keywords (`_clasificarIntencion()`): datos de la app → `responderDatos()` (totales, citas hoy, ingresos, próximas citas, categorías, más visitas, predicción ocupación, ingresos por profesional, comparativa semanal); documentos → QA sin cambios; ambiguo → compara ambos con regla uniforme (respuesta no vacía y sin prefijo "No encontré"). Verificado con test de lógica integrado en Node (6/6).

### Bug 28: Embeddings ONNX disponibles solo en HTTP/APK (no file://)
- **Causa**: el RAG semántico (`core/embeddings.js`) carga el modelo ONNX por XHR y ORT hace `import()` ESM eager del `.mjs` del WASM; en web `file://` (origin null) Chrome bloquea ambos → `_initSession()` lanza error.
- **Solución**: `iaKb.init()` lanza embeddings en background (`_initEmbeddingsBg()`, setTimeout) y `buscar()`/`responder()` hacen **fallback a FlexSearch keyword** cuando `embeddings.isReady()` es falso (`_metodo: 'keyword'`). En HTTP (localhost/server) y Capacitor APK las embeddings SÍ funcionan. No es un bug de código sino una limitación del sandbox `file://`; la app nunca se rompe, solo degrada la búsqueda a léxica.

### Bug 29: Chat de datos no respondía consultas por nombre de cliente ("citas de maria")
- **Causa**: en `responderDatos()`, la búsqueda de cliente por nombre solo se disparaba si la query traía "próximas". "citas de maria" / "maria" caían al final vacío → "No encontré información". Además "cuantas citas tiene maria" era capturada por el bloque Totales (devolvía el total global en vez del del cliente) y el caso "sin próximas" empezaba con "No encontré", haciendo que el router cayera a documentos con un resultado irrelevante.
- **Solución**: helper `_encontrarClientePorNombre(q)` (match por nombre completo normalizado o primer nombre, len>2) reutilizado en los branches; el bloque "Citas de un cliente por nombre" se movió ANTES de Totales para priorizar la consulta específica; el mensaje "sin próximas" ya no usa el prefijo "No encontré". Verificado en navegador real (HTTP con embeddings semánticos activos, DIM 384).

### Bug 30: Badges de estado invisibles en APK (bg-success/10 no existe)
- **Causa**: `bg-success/10`, `bg-error/10`, `bg-warning/10` son clases de Tailwind v3+ (opacity modifiers) que no existen en el CSS precompilado de DaisyUI v3 / Tailwind v2. Los badges solo mostraban texto coloreado sin fondo. Afectaba: dashboard.js, citas.js, reportes.js, profesionales.js, ia-jutia.js.
- **Solución**: Definir clases CSS custom en `<style>` de index.html: `.badge-ok` (bg #D1FAE5, color #065F46), `.badge-err` (bg #FEE2E2, color #991B1B), `.badge-warn` (bg #FEF3C7, color #92400E), `.badge-info` (bg #DBEAFE, color #1E40AF), `.badge-muted` (bg #F3F4F6, color #9CA3AF). Reemplazar todas las instancias en los 5 módulos.

## 📦 Pre-requisitos y Checklist
- [x] Navegador moderno (Chrome/Edge/Firefox)
- [x] curl disponible (Win10+ incluye)
- [x] Estructura de directorios creada
- [x] `project.config.js` configurado
- [x] Archivos core generados
- [x] Módulos generados
- [x] Librerías descargadas (10/10)
- [x] Bugs conocidos corregidos (30 bugs)
- [x] Dashboard: stats, citas hoy, acciones rápidas, chart Chart.js, próximas citas dinámicas
- [x] Clientes: CRUD completo, búsqueda, detalle con historial
- [x] Citas: calendario semanal/mensual con toggle, modal con selects, completar/cancelar, dots por día
- [x] Servicios: agrupado por categoría, CRUD completo
- [x] Profesionales: CRUD completo
- [x] Reportes: 3 stats, 2 charts (Chart.js doughnut + bar), Excel (XLS HTML), PDF, avatares embebidos
- [x] Configuración: formulario, 4 temas, export/clear datos
- [x] Notificaciones: lista, marcar leída/todas
- [x] IA Jutia Full: FlexSearch búsqueda, estadísticas, predicción, Base de Conocimiento (TXT/MD/DOCX/PDF → chunks → QA con fuentes), chat con historial persistente, **RAG semántico (embeddings ONNX MiniLM + cosine, fallback keyword)**
- [x] IA Jutia Smarter Search: reindexación automática (modulo-refresh), búsqueda combinada BD + documentos, typos (threshold/resolution), acentos (campos Norm), ranking ponderado, QA consolidado top-3
- [x] Seed data: 10 clientes (7 con avatares), 10 servicios, 3 profesionales, 32 citas (14 días), 12 notis, stats calculados
- [x] Avatares: upload en formulario, fotos en assets/avatars/, helper avatarHtml(), rendering en 6 ubicaciones
- [x] Skeleton loading en todos los módulos (8 templates)
- [x] UI Mobile redesign: badges con fondo real, header con logo+brand, KPI hero, calendario cards, quick-actions grid 3 cols, paleta unificada (teal/violeta/ámbar/azul), CSS classes (.badge-*, .kpi-*, .qa-card-*, .cal-*, .app-header-*)
- [x] Abrir `index.html` en navegador
- [x] Backup/Restore: .ahabackup ZIP con datos + avatares (JSZip)
- [x] PDF: avatares visibles como columna en reportes
- [x] Excel: avatares embebidos como base64 Data URIs

## ?? Aplicaci�n M�vil (Capacitor APK)

### Stack m�vil
- Wrapper **Capacitor 7.6.8** en mobile/ (package.json, capacitor.config.ts, android/) — appId com.ahacitas.app, webDir www
- mobile/www/ es staging generado por scripts/build-web.mjs (NO se commitea)
- Template Java (MainActivity.java), NO Kotlin
- minSdk 23 / targetSdk 35 / compileSdk 35 (variables.gradle); **JDK 21 obligatorio** (Capacitor 7.x compila source 21)
- ndroid:allowBackup="false" por privacidad de datos de pacientes

### Build web a APK
1. 
ode scripts/build-web.mjs — copia app a mobile/www; con AHA_PROD=1 inyecta ha-prod.js (window.AHA_DISABLE_DEMO_SEED=true → arranque vacío sin seed demo)
2. 
px cap sync android — sincroniza www a android/app/src/main/assets/public
3. ./gradlew assembleRelease (en mobile/android) — firma desde env vars si existen

### Firma y versión (build.gradle)
- signingConfigs.release: se arma desde KEYSTORE_BASE64 (base64 del .jks), KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD (env vars de CI)
- ersionCode = BUILD_VERSION_CODE, ersionName = BUILD_VERSION_NAME (env); fallback 1 / "1.0.0"
- Sin env vars → release queda sin firmar (inofensivo, pp-release-unsigned.apk)

### Exportaciones nativas (core/platform.js)
- esNativo() — true si window.Capacitor.isNativePlatform()
- exportarArchivo(blob, nombre, mime):
  - **APK**: Web Share API (
avigator.share con File) — share sheet Android (WhatsApp/Drive/guardar/imprimir). AbortError = usuario canceló → no-op true. Sin plugins Capacitor.
  - **Web**: Blob download clásico (<a download>)
- Backup (.ahabackup), PDF (imprime en ventana) y Excel (.xls) usan exportarArchivo

### Impresión nativa (bridge Java)
- AhaNativeBridge.imprimirHtml(html) en MainActivity.java — crea WebView invisible, renderiza HTML y lanza PrintManager (diálogo imprimir Android)
- Firma onWrite usa PageRange[] (android.print.PageRange), NO ImageFormat (error clásico de compilación)
- Invocado desde JS: window.AhaNative?.imprimirHtml(html) si existe

### Iconos y status bar
- scripts/generar-icono.mjs — genera PNGs Forest Clinic (icono 1024, splash 2732, foreground/background) en mobile/assets/
- mobile/assets/*.png son fuente; cap sync/Android resources los usan
- Status bar: ndroid:statusBarColor (verde primario) en themes.xml; bottom-nav y FAB con safe-area (env(safe-area-inset-bottom, 8px))

### CI (GitHub Actions)
- .github/workflows/build-apk.yml — workflow_dispatch (include_demo 0/1, version_name) + push de tags *:
  1. build-web: 
pm ci → AHA_PROD=1 node scripts/build-web.mjs (o demo si include_demo=1) → artefacto www
  2. android: descarga www → setup-java 21 → 
px cap sync android → ./gradlew assembleRelease con secrets → artefacto ha-citas-apk/app-release.apk → release en GitHub si tag *
- .github/workflows/generate-keystore.yml — bootstrap único: genera release.jks + credenciales.txt + keystore.b64, sube artefacto privado
- Secrets requeridos: ANDROID_KEYSTORE_BASE64, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD
- Artefactos locales en _release/ (ignorada por git): release.jks, keystore.b64, credenciales.txt, APK firmado (ej. aha-citas-1.0.0.apk)
- **Gotchas CI**: chmod +x gradlew (wrapper de Windows pierde bit ejecución en Linux); JDK 21 no 17

### Estado
- [x] Build web a www (scripts/build-web.mjs + AHA_PROD)
- [x] Wrapper Capacitor (mobile/, cap add android)
- [x] exportarArchivo/esNativo en core/platform.js
- [x] Backup/PDF/Excel nativos (share sheet en APK)
- [x] Bridge AhaNative.imprimirHtml (Java)
- [x] AHA_DISABLE_DEMO_SEED (arranque vacío en prod)
- [x] Icono/splash Forest Clinic + status bar
- [x] Safe areas (bottom-nav/FAB)
- [x] Firma release + versión parametrizable (build.gradle)
- [x] CI build-apk.yml + generate-keystore.yml (build firmado verificado)
