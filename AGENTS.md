# AHA Citas — Contexto del Proyecto

## Stack
- Perfil: Lite (file:// + Dexie + CryptoJS) — app 100% offline, sin backend
- UI: Alpine.js 3.14.1 + DaisyUI 3.9.4 + Bootstrap Icons 1.11.3 + Animate.css 4.1.1
- Font: Inter (self-hosted, 4 pesos: 400/500/600/700 en assets/fonts/inter/)
- Almacenamiento: Dexie 4.0.8 (IndexedDB), DB `AHA_Citas_DB` (7 tablas: clientes, citas, servicios, profesionales, configuracion, notificaciones, historial)
- Cifrado: CryptoJS AES (campos: telefono, email, direccion), clave hardcodeada en core/db.js
- IA Jutia: Full (FlexSearch v0.6.30) — búsqueda inteligente (clientes/profesionales/servicios/citas **+ documentos KB** con tarjetas) + **Base de Conocimiento** (`core/ia-kb.js`: documentos TXT/MD/DOCX/PDF → chunks → índice FlexSearch, QA con fuentes citadas; tablas Dexie `documentos_ia` + `chunks_ia`)
- **Reindexación IA Jutia**: `core/ia.js` se suscribe a `modulo-refresh` y reindexa la entidad afectada (clientes/profesionales/servicios/citas) — el índice NUNCA queda obsoleto al crear/editar datos. `_cacheado*` es por-entidad, NO global.
- Gráficos: Chart.js v4.4.7 (UMD, vendored en assets/js/libs/chart.js)
- Backup/Restore: JSZip v3.10.1 (vendored en assets/js/libs/jszip.min.js) + BackupManager en core/backup.js
- Formato backup: `.ahabackup` (ZIP con data.json + metadata.json + assets/avatars/)
- Command Palette: Ctrl+K (core/command-palette.js)

## Convenciones
- Módulos como `window.mod_*` (NO `const mod_*` — Alpine requiere `window.mod_*` para lookup en `window[modName]`)
- Scripts cargan en orden estricto: libs (Dexie→CryptoJS→Pako→FlexSearch→Chart.js→JSZip) → project.config.js → core/* (db→app→ui→ia→command-palette→backup) → alpine.js → modules/* → admin/index.js
- `core/app.js` define la shell de Alpine (`window.appShell = () => ({...})`) y se carga SIEMPRE antes que alpine.js
- **Lecturas** van vía `dbLocal` (core/db.js: solo-lectura: getAll/get/where/first). **Escrituras** directo `db[tabla]` (`put`, `bulkAdd`, `update`, `clear`) o `guardarConCifrado()` para tablas con campos cifrados
- Comunicación entre módulos vía CustomEvents: `navegar-a` (detail: modulo), `modulo-refresh`, `badge-refresh`. Helper global `navegarA(mod)` definida en admin/index.js
- **Módulo activo persistido** en `localStorage` (`aha_ultimo_modulo`): `app.navegar()` lo guarda; `app.init()` restaura con `this.modulo = ultimo` ANTES de `cargarModulo()` para que el sidebar (driven por `modulo`) coincida con el contenido renderizado
- **Chat de IA Jutia persistido** en `localStorage` (`jutia_chat`): burbujas usuario (violeta #8B5CF6) / IA (gris #F3F4F6); botón "Nuevo chat" limpia; `@keyframes blink` en index.html para el indicador "escribiendo…"
- `core/ia-kb.js` (`window.iaKb`): `agregarDocumento()` SIEMPRE usa `db.chunks_ia.bulkAdd(rows, { allKeys: true })` — sin `allKeys` Dexie devuelve un número y solo el primer chunk se indexa en FlexSearch. `buscar()` (web) rankea chunks por nº de términos de la query coincidentes (Map contador + sort desc) → `top[0]` de `responder()` es el pasaje más relevante. `responder()` usa chunks COMPLETOS (`r.texto`, no `r.snippet`) para no cortar el inicio del pasaje; los snippets recortados quedan solo para tarjetas de la Búsqueda Inteligente
- **Chat con datos de la app (core/ia-kb.js)**: `responderChat()` es el router del chat — clasifica la intención por keywords (`_clasificarIntencion()`): datos de la app → `responderDatos()` (totales, citas hoy, ingresos, próximas citas, **citas de un cliente por nombre (ej. "citas de maria")**, categorías, más visitas, predicción ocupación, ingresos por profesional, comparativa semanal — consultas Dexie + `iaJutia.estadisticas()`/`predecirOcupacion()`), documentos → `responder()` (QA), ambiguo → compara ambos. `modules/ia-jutia.js` `preguntar()` delega en `responderChat()`.
- **Búsqueda IA Jutia (core/ia.js)**: índices con `threshold: 20` + `resolution: 3` (typo tolerance) y campos normalizados `*Norm` sin acentos (`_conNorm()`); `buscar()` normaliza la query. Resultados con `_score` ponderado (nombre > telefono/email > otros; citas futuras +1). La Búsqueda Inteligente del módulo combina BD + documentos (`iaKb.buscar`) en tarjetas con badge "Documento"
- **Embeddings semánticos (core/embeddings.js, `window.embeddings`)**: ONNX Runtime Web (build WASM-only) + paraphrase-multilingual-MiniLM-L12-v2 int8 (384d). `vectorize(text)` → Float32Array(384) con MEAN pooling sobre attention_mask + normalización L2 (equivalente a sentence-transformers); `cosine(a,b)`. Al ingestar chunks, `agregarDocumento()` guarda `embedding` (Float32Array, property no indexada en `chunks_ia` — no requiere bump de schema Dexie). `iaKb.buscar()` **intenta cosine primero** (`_buscarSemantico`) y hace fallback a FlexSearch keyword si embeddings no están listos o fallan. `init()` lazy en background (`_initEmbeddingsBg()`) tras `iaKb.init()`; nunca bloquea el init del KB. **Tokenizer SentencePiece UNIGRAM** (¡NO WordPiece!): vocab de 250k pares `[token, score]` en tokenizer.json; ids `<s>`=0, `<pad>`=1, `</s>`=2, `<unk>`=3; normalización NFD + pre-tokenize Metaspace (`▁`, add_prefix_space) + **Viterbi** sobre scores; inputs ONNX `input_ids`/`attention_mask`/`token_type_ids`, output `last_hidden_state`. **Contexto de ejecución**: funciona en HTTP y Capacitor (APK); en web `file://` Chrome bloquea `import()`/XHR de archivos locales → fallback keyword automático ('Embeddings no disponibles'). Uso proyecto: el modelo ONNX (113 MB) + tokenizer (16 MB) + WASM (10.5 MB) hacen NUEVA la descarga; NO meter `Mejoras_IA/` ni docs sueltos en los commits.
- Helper globales en `core/ui.js`: mostrarToast(), mostrarToastDeshacer(), mostrarModal(), cerrarModal(), confirmarPersonalizado() (callback, no Promise), formatearFecha(), formatearHora(), formatearMoneda(), hoy(), ahora(), generarId(), cargarBtn(), **avatarHtml()**
- Skeleton: clases `.sk-el/.sk-heading/.sk-card/.sk-row/.sk-text/.sk-badge/.sk-chart/.sk-progress/.sk-avatar` en index.html; `app.cargarModulo()` muestra `generarSkeleton(mod)` antes del render
- Template para nuevos módulos: `modules/_template/module.js`

## Estructura
- `index.html` — entry point (script order here is authoritative)
- `core/` — db.js, app.js, ui.js, ia.js, ia-kb.js, command-palette.js, backup.js
- `modules/` — un archivo por módulo, exportan `render()` async que retorna HTML
- `admin/index.js` — seed data + appRouter.init() + helper `navegarA()`
- `project.config.js` — white-label config (tema, cifrado, tablas DB)
- `assets/` — CSS, JS libs, fonts descargados localmente
- `assets/avatars/` — 10 avatares: 7 de clientes (maria, juan, ana, carlos, laura, pedro, roberto) + 3 de profesionales (ana-perez, carlos-gomez, laura-diaz)
- `scripts/descargar-libs.ps1/.bat` — descarga vendor libs a assets/ (NOTA: jszip.min.js NO está en el script, se vendorea manualmente)
- `mobile/` — wrapper Capacitor para APK Android (package.json, capacitor.config.ts, android/); `mobile/www/` es staging generado por `scripts/build-web.mjs` (NO se commitea)
- `scripts/build-web.mjs` — copia la app a mobile/www; con `AHA_PROD=1` inyecta `aha-prod.js` (window.AHA_DISABLE_DEMO_SEED=true → arranque vacío)
- `scripts/generar-icono.mjs` — genera icono/splash PNG Forest Clinic (node, sin deps)
- `core/platform.js` — esNativo()/exportarArchivo(): share sheet en APK, Blob download en web
- `.github/workflows/build-apk.yml` — build APK firmado en GitHub Actions (keystore en secrets)
- `specs/aha-citas.md` — spec funcional (codificación corrupta UTF-8, leer con cuidado)

## Bugs Clave (prevenciones)
1. **Alpine.data() no funciona**: Usar `window.appShell = () => ({...})`, NO `Alpine.data('appShell', ...)`. Alpine inicia antes que core/app.js.
2. **window.mod_* undefined**: Siempre `window.mod_dashboard = {...}`, nunca `const mod_dashboard`. Alpine template lookup usa `window[modName].render`.
3. **Alpine init corre antes que modules**: Alpine procesa el DOM al cargar alpine.js (antes que modules/*.js). `cargarModulo()` usa rAF poll loop esperando `window[modName].render` si no está disponible aún.
4. **FlexSearch v0.6 API**: `new FlexSearch({doc: {id, field}})`, NO `new FlexSearch.Document({})`. `index.search()` retorna **documentos completos**, no `[{field, result}]`.
5. **DaisyUI v3, NO v4/v5**: v4+ full.css NO incluye Tailwind utilities. Usar DaisyUI v3 (compatible con Tailwind v2.2.19 pre-compilado).
6. **Arbitrary values**: Clases `bg-[hsl(...)]` y `min-w-[4rem]` NO funcionan en CSS pre-compilado. Usar clases DaisyUI/Tailwind estándar.
7. **Alpine directives en x-html**: `x-text`, `x-model`, `@click` en contenido inyectado via `x-html` no funcionan. Usar `onclick`/`oninput`/`onchange` estándar.
8. **Chart.js v4 containers**: Chart.js maneja dimensiones via `ResizeObserver`. Envolver en `maintainAspectRatio: false` + container con `style="height:260px"`. Destruir instancia anterior antes de recrear (`this._chart.destroy()`). Usar `<canvas>` explícito en el template — NO dejar que Chart.js lo cree internamente.
9. **Calendario citas**: `seleccionarDia()` regenera `#calendario-dias` + título vía `_generarCalendario()` para resaltar el día seleccionado (además de `#lista-citas`). Cambiar vista/periodo regenera el calendario.
10. **Sidebar footer**: Layout `flex-col` con nav `flex-1 overflow-y-auto pb-16` y footer `shrink-0`. Footer `absolute` solapaba último nav.
11. **Bootstrap Icons font path**: CSS referenciaba `./fonts/` pero los fonts están en `../fonts/`.
12. **Modal close buttons**: Siempre añadir `aria-label="Cerrar"` a `<button class="btn btn-sm btn-circle btn-ghost">` en modales para accesibilidad.
13. **Color contrast**: Texto secundario usa `#4B5563` (no `#6B7280` — fallaba WCAG AA 4.5:1). Placeholder/captions usan `#6B7280`. Iconos decorativos pueden usar `#9CA3AF`.
14. **Labels de formularios**: Usar `<label for="inputId">` con `for` apuntando al `<input>` — etiqueta envolvente (implicita) no funciona siempre en auditores de accesibilidad.
15. **Viewport meta**: NO usar `user-scalable=no` — rompe WCAG (zoom deshabilitado).
16. **JDK para Capacitor 7.x**: El build de APK requiere **JDK 21**, NO 17 — `capacitor-android` compila con source 21 ("invalid source release: 21"). En CI usar `setup-java` con `java-version: '21'` (ambos workflows).
17. **`./gradlew: Permission denied` en CI Linux**: El wrapper commiteado desde Windows pierde el bit de ejecución. Añadir `chmod +x ./gradlew` antes de `./gradlew assembleRelease`.
18. **`PrintDocumentAdapter.onWrite` firma**: El primer parámetro es `PageRange[]` (`android.print.PageRange`), NO `android.media.ImageFormat` — error clásico de compilación en `AhaNativeBridge.java`.
19. **Dexie `bulkAdd()` sin `{allKeys:true}`**: Con varias filas devuelve un **número** (la última key generada), NO un array de keys — solo la primera fila recibe su id y el resto quedan sin id. En `chunks_ia` esto rompía el indexado FlexSearch (solo el chunk 1 se indexaba). SIEMPRE pasar `{ allKeys: true }` cuando necesites los ids generados.
20. **Índice FlexSearch obsoleto**: `core/ia.js` construía el índice UNA sola vez (`_cacheado` global) y nunca reindexaba — clientes/citas nuevos no aparecían en la Búsqueda Inteligente. Ahora `reindexarEntidad()` se dispara con `modulo-refresh`; `_cacheado*` es por entidad. Si agregas una tabla nueva al índice, suscríbela también.
21. **IA Jutia: consultas de citas por nombre de cliente**: la búsqueda de cliente en `responderDatos()` solo se activaba con la palabra "próximas". "citas de maria" / "maria" devolvían "No encontré información". Solución: helper `_encontrarClientePorNombre(q)` (match por nombre completo o primer nombre) reutilizado en los branches de citas; el bloque "citas de cliente" se movió ANTES de Totales para que "cuantas citas tiene maria" devuelva el conteo del cliente y no el global; el caso "sin próximas" ya no empieza con "No encontré" para no caer a documentos. Verificado en navegador (file:// y HTTP).

## Design System
- **Paleta**: primary #1a6b4c (Forest Clinic), sidebar #1E293B, content bg #F5F7FA, card bg #FFFFFF
- **Sidebar**: ancho fijo 260px, #1E293B, nav items con hover/active states vía rgba
- **Layout**: sidebar + header (border-bottom, Online/Offline dot) + content scroll con padding 24px
- **Cards**: `.card-ds` (bg white, shadow `0 6px 16px rgba(0,0,0,0.06)`, rounded-xl, hover translateY(-2px))
- **Inputs**: `.input-ds` (height 44px, border-radius 24px, focus ring 3px rgba(primary))
- **Buttons**: `.btn-ds` (height 40px, border-radius 9999px), `-primary` (bg #1a6b4c), `-ghost`, `-danger`; en citas: `.btn-action-primary`/`.btn-action-icon`
- **Dashboard actual**: header quick actions + (1) 4 KPI cards, (2) mini calendario semana/mes por profesional, (3) grid 5-col: Citas de Hoy (col-span-2) + chart Próximos 7 Días (col-span-3)
- **Modals**: DaisyUI v3 `<dialog class="modal">` + `<div class="modal-box">` + `<form method="dialog" class="modal-backdrop">`; abrir/cerrar con `.showModal()`/`.close()`
- **Temas**: 4 disponibles (light/dark/emerald/autumn) vía `[data-theme]` en `<html>`
- **Design docs**: `docs/DESIGN.md` contiene tokens completos (layout 3-row ahí está desactualizado)

## Key Decisions
- No import/export ni type="module" — todo scope global plain scripts
- `onclick` handlers usan `window.prefix` (ej: `window.mod_clientes.guardar()`) porque funciones dentro de `window.obj = {...}` requieren referencia calificada desde inline event handlers
- Module name normalization: `mod_` + `mod.replace(/-/g, '_')` — `ia-jutia` → `window.mod_ia_jutia`
- Dashboard quick actions: `window.accionPendiente` global flag + module `postRender()` hook
- `postRender()` en `app.cargarModulo()` — llamado después de render + `$nextTick()` — para init diferido (charts, modals, IA Jutia)
- Seed data solo en primera ejecución (flag `seed_done` en tabla configuración)
- Cifrado AES via `guardarConCifrado()` — seed demo data usa raw `bulkAdd` (datos fake)
- Avatares: campo `avatar` en clientes/profesionales (ruta relativa o data URL), `clienteAvatar` denormalizado en citas para rendering en dashboard/listas
- Seed data: stats de cliente (totalVisitas, totalGastado) calculados programáticamente tras insertar citas — agrega completadas por clienteId y actualiza via `db.clientes.update()`
- Chart.js sobre ApexCharts: ~206KB vs ~320KB, sin errores NaN, ResizeObserver nativo. `<canvas>` explícito en templates previene "can't acquire context"
- Backup formato ZIP `.ahabackup`: JSZip v3.10.1 vendored (~95KB), BackupManager en core/backup.js, exporta data.json + metadata.json + assets/avatars/
- Import: Reemplazar (clear + bulkAdd), no fusionar. Usa `confirmarPersonalizado()` callback pattern (no Promise)
- Avatares en backup: se leen via `fetch()` como ArrayBuffer y se guardan en ZIP. En import, se restauran como Object URLs (file://) o rutas reales (Neutralino)
- PDF: avatar rutas relativas resuelven desde ventana hija (hereda origen en file://). Excel: avatares convertidos a base64 Data URIs (Blob download no resuelve rutas relativas)
- **Móvil (Capacitor APK)**: la migración es a Capacitor (no Neutralino) — `mobile/` wrapper + `scripts/build-web.mjs` staging. En APK, `exportarArchivo()` (core/platform.js) usa Web Share API (`navigator.share`), NO `<a download>` (el WebView lo ignora). `AbortError` = usuario canceló → no-op true

## Sin tooling (importante)
- NO hay package.json, build, test, lint ni CI para la **app web**. La app corre directo desde `file://` — la verificación es abrir `index.html` en el navegador y probar manualmente
- **SÍ hay CI para el APK**: `.github/workflows/build-apk.yml` + `generate-keystore.yml` (GitHub Actions) — build firmado con secrets (`ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`). Requiere JDK 21. Copia del keystore en `_release/` (ignorada por git — NO sube a GitHub)
- `syncData()` en app.js y el indicador Online/Offline son **cosméticos** (`pendingSync` siempre 0, `syncData` es no-op) — no hay sync real
- `scripts/descargar-libs.ps1` regenera los vendor libs en assets/ (requiere red; no tocar los libs a mano)

## Relevant Files
- `index.html` — Entry point (script order is authoritative)
- `core/app.js` — Alpine shell, routing, postRender hook, generarSkeleton()
- `core/db.js` — Dexie schema, dbLocal helper (solo-lectura), cifrado helpers
- `core/ia.js` — IA Jutia wrapper (FlexSearch v0.6)
- `core/embeddings.js` — Embeddings semánticos: ONNX MiniLM-L12 (384d), tokenizer Unigram, cosine, init lazy
- `core/ia-kb.js` — Base de Conocimiento: documentos → chunks → índice FlexSearch, QA con fuentes; `agregarDocumento()` con `bulkAdd(..., {allKeys:true})`, limpieza de chunks huérfanos en `_initWeb()`, `buscar()` semántico con fallback keyword
- `core/ui.js` — Global helpers (toast, modal, confirm, formatear*, **avatarHtml**)
- `core/command-palette.js` — Ctrl+K command palette
- `core/backup.js` — BackupManager: exportar/importar backup .ahabackup (ZIP con datos + avatares)
- `admin/index.js` — Seed data + appRouter.init() + helper global `navegarA()`
- `modules/_template/module.js` — Template para crear nuevos módulos
- `modules/*.js` — 9 módulos (dashboard, clientes, citas, servicios, profesionales, reportes, configuracion, notificaciones, ia-jutia)
- `project.config.js` — Config: tema, cifrado, tablas DB, módulos activos
- `scripts/descargar-libs.ps1` — Descarga todas las libs a assets/
- `assets/models/minilm-l12-v2-int8.onnx` — Modelo ONNX MiniLM-L12 int8 (~113 MB, NUEVA descarga)
- `assets/models/minilm-l12-v2-tokenizer.json` — Tokenizer SentencePiece/Unigram 250k vocab (~16 MB, NUEVA descarga)
- `assets/js/libs/ort.min.js` — ONNX Runtime Web WASM-only (v1.21.1)
- `assets/js/libs/ort-wasm-simd-threaded.mjs` / `.wasm` — WASM de ORT (10.5 MB, vendored; ORT lo carga lazy relativo a su URL)
- `scripts/build-web.mjs` — Copia la app a `mobile/www`; con `AHA_PROD=1` inyecta `aha-prod.js` (demo off)
- `scripts/generar-icono.mjs` — Genera icono/splash PNG Forest Clinic en `mobile/assets/`
- `core/platform.js` — `esNativo()`/`exportarArchivo()`: share sheet en APK, Blob download en web
- `mobile/` — Wrapper Capacitor (package.json, capacitor.config.ts, android/); `mobile/www/` = staging (NO se commitea)
- `mobile/android/app/build.gradle` — Firma release desde env + versión parametrizable
- `mobile/android/app/src/main/java/com/ahacitas/app/MainActivity.java` — Bridge `AhaNative.imprimirHtml` (impresión nativa)
- `.github/workflows/build-apk.yml` — Build APK firmado (JDK 21, secrets)
- `.github/workflows/generate-keystore.yml` — Bootstrap keystore (una vez)
- `docs/DESIGN.md` — Design system tokens completos
- `specs/aha-citas.md` — Spec funcional (codificación UTF-8 corrupta)
