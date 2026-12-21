# AHA Citas — AGENTS.md

App de agenda **offline-first** (100% `file://`, sin backend) para spas/clínicas/barberías. Stack: Alpine 3.14 + DaisyUI 3.9 + Dexie 4 + CryptoJS, IA Jutia (FlexSearch 0.6 + embeddings ONNX MiniLM). APK vía Capacitor.

## Reglas críticas (no negociables)
- **Sin ES modules / `type="module"`**: todo son scripts globales planos. Los módulos se exponen como `window.mod_*` (NO `const mod_*`); los handlers inline usan `window.prefix` (`window.mod_clientes.guardar()`).
- **Orden de scripts estricto** (fuente de verdad = `index.html`, nunca reordenes ni uses `defer`/`async`): libs (Dexie→CryptoJS→Pako→FlexSearch→Chart.js→JSZip→ORT) → `project.config.js` → `core/db.js` → `core/embeddings.js` → `core/app.js` → `core/ui.js` → `core/platform.js` → `core/ia.js` → `core/ia-kb.js` → `core/command-palette.js` → `core/backup.js` → `core/native.js` → `alpine.js` → `modules/*` → `admin/index.js`.
- **Lecturas** vía `dbLocal` (solo-lectura: getAll/get/where/first). **Escrituras** directo `db[tabla]` (`put`/`bulkAdd`/`update`/`clear`) o `guardarConCifrado()` para tablas con campos cifrados.
- **`db[tabla].bulkAdd(rows, { allKeys: true })` SIEMPRE** que necesites los ids generados; sin `{allKeys:true}` Dexie devuelve un número y solo la primera fila queda indexada.
- **FlexSearch v0.6**: `new FlexSearch({ doc: { id, field } })` (NO `FlexSearch.Document`). `index.search()` devuelve documentos completos.
- **DaisyUI v3 (NO v4/v5)** — v4+ no incluye utilidades Tailwind. CSS precompilado: **sin arbitrary values** (`bg-[hsl(...)]`, `min-w-[4rem]` no funcionan); usa clases estándar. **Sin opacity modifiers** (`bg-success/10`, `text-error/80` no existen) — usa clases CSS custom (`.badge-ok`, `.badge-err`, `.badge-warn`).
- **Alpine**: shell con `window.appShell = () => ({...})` (NO `Alpine.data`). Las directivas Alpine (`x-text`, `@click`, `x-model`) NO funcionan en contenido inyectado vía `x-html` → usa `onclick`/`oninput`/`onchange` estándar.
- **Chart.js v4**: container con `style="height:260px"` + `maintainAspectRatio:false`; destruir instancia anterior (`this._chart.destroy()`) antes de recrear; `<canvas>` explícito en el template.
- **IA Jutia — índice no obsoleto**: `core/ia.js` se suscribe a `modulo-refresh` y reindexa por entidad (`_cacheado*` por-entidad). Si agregas una tabla nueva al índice, suscríbela.
- **IA Jutia — consultas por nombre**: usa `_encontrarClientePorNombre(q)` para "citas de maria"/"maria"; el bloque de citas por cliente va ANTES de Totales.
- **Embeddings semánticos**: ONNX MiniLM-L12 int8 384d; tokenizer **SentencePiece UNIGRAM** (NO WordPiece); `init()` lazy en background. Funcionan en **HTTP y APK**; en `file://` Chrome bloquea cargar el modelo → fallback keyword automático.
- **APK**: JDK **21** (no 17). En CI/Linux `chmod +x ./gradlew` (el wrapper de Windows pierde el bit). Firma desde secrets (`ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`).
- **Commits**: solo con petición explícita. **NO commitear binarios grandes** (gitignored: `assets/models/`, `ort-wasm-simd-threaded.*`); se reproducen con `scripts/descargar-libs.ps1`. `syncData()` y el indicador Online/Offline son cosméticos (no hay sync real).

## Estructura
- `index.html` — entry point; el orden de `<script>` es la fuente de verdad. Bloque `<style>` contiene todas las CSS classes del sistema (badges, KPI, dashboard, calendario, header, empty states, skeletons).
- `core/` — `db.js` (Dexie + `dbLocal` + cifrado), `embeddings.js` (ONNX), `app.js` (shell Alpine, routing, `postRender()`, `generarSkeleton()`), `ui.js` (toast/modal/`confirmarPersonalizado(callback)`/formatear*/`avatarHtml()`), `platform.js` (esNativo/exportarArchivo), `ia.js` (búsqueda), `ia-kb.js` (KB + chat), `command-palette.js`, `backup.js`, `native.js` (bridge Android).
- `modules/*.js` — uno por módulo; exportan `render()` async que retorna HTML; `cargarModulo()` usa rAF poll esperando `window[modName].render`. Plantilla: `modules/_template/module.js`.
- **CSS classes del sistema** (en `<style>` de index.html — usar estas, NO inline styles):
  - Badges: `.badge-ok` (success), `.badge-err` (error), `.badge-warn` (warning), `.badge-info` (info), `.badge-muted` (inactivo)
  - KPI: `.kpi-hero` (métrica principal), `.kpi-hero-icon`, `.kpi-mini` (métricas secundarias), `.kpi-mini-value`, `.kpi-mini-label`
  - Dashboard: `.qa-card` + `.qa-card-purple/amber/blue` (acciones rápidas), `.cite-row` (fila de cita)
  - Calendario: `.cal-prof-card`, `.cal-prof-header`, `.cal-days-row`, `.cal-day-cell` + `.cal-day-empty`
  - Header: `.app-header`, `.app-header-menu`, `.app-header-brand`, `.app-header-logo`, `.app-header-title`, `.app-header-dot`
- **Paleta de colores**: teal #1a6b4c (brand primario), #7C3AED (violeta secundario), #D97706 (ámbar servicios), #0284C7 (azul reportes), #10B981 (success), #F59E0B (warning), #EF4444 (error)
- `admin/index.js` — seed (primera ejecución, flag `seed_done`) + `appRouter.init()` + `navegarA()`.
- `project.config.js` — tema, cifrado, tablas, módulos activos.
- `mobile/` — wrapper Capacitor; `mobile/www/` es staging de `scripts/build-web.mjs` (no se commitea).
- `scripts/descargar-libs.ps1` — descarga vendor libs + modelo/tokenizer ONNX. `scripts/build-web.mjs` — copia app a `mobile/www` (`AHA_PROD=1` inyecta `aha-prod.js` → arranque vacío).

## Verificación
- **Web**: NO hay package.json/build/test/lint. Verificar abriendo `index.html` en el navegador. Para embeddings/IA: sirve por HTTP (`python -m http.server 8899`) y evalúa `window.iaKb.*` / `window.embeddings.*` (en `file://` los embeddings no cargan).
- **APK**: CI `build-apk.yml` (workflow_dispatch + tags) hace build-web → `cap sync android` → `gradlew assembleRelease` con JDK 21 y firma. `generate-keystore.yml` bootstrap del keystore. Local: `node scripts/build-web.mjs` → `npx cap sync android` → `./gradlew assembleRelease` (en `mobile/android`). `build-web.mjs` copia los binarios gitignored a `mobile/www` (incluye el modelo ONNX) → corre `descargar-libs.ps1` antes si quieres RAG semántico en el APK.

## Referencias
- Design tokens: `docs/DESIGN.md`. Spec funcional: `specs/aha-citas.md`. Técnico IA: `docs/IA-JUTIA-TECNICO.md`.

## Citas, QR y ticket (2026-12)

- `core/qr.js` expone `window.AHA_QR`. Cada cita tiene `qrToken` (16 chars) y `qrCodigo` (6 chars, para dictar). El QR contiene `AHACITA:<token>`.
- El consumo es de un solo uso y atómico: `UPDATE citas ... WHERE id = ? AND qrUsadoEn IS NULL AND qrExpira IS NOT NULL AND qrExpira > ?`. Reemitir genera token/código nuevos e invalida el anterior.
- La confirmación manual por nombre es el respaldo (`confirmarManual`). El modal "Llegadas" de `modules/citas.js` captura el lector USB tipo teclado en `#scan-input` y reenfoca el campo tras cada lectura.
- `core/ticket.js` expone `window.AHA_TICKET` y genera el ticket térmico (58/80 mm según `impresion.anchoMm`) en un iframe con `@page`. `nombre_negocio` es la fuente del nombre del negocio en el ticket.
- `AHA_SCHEMA.version = 2`: migración `ALTER TABLE citas ADD COLUMN qrCodigo TEXT`. Los índices `idx_citas_qr` (único parcial) e `idx_citas_qrcodigo` cubren las búsquedas.

## Datos: SQLite reemplaza Dexie (2026-12)

Las reglas numeradas de arriba sobre Dexie, `bulkAdd(allKeys)`, cifrado por campo, FlexSearch e IA Jutia quedan **obsoletas** desde este cambio.

- **Fuente única**: SQLite. `core/data/` contiene `schema.js`, `drivers.js`, `db.js` y `periodo.js`. `core/db.js` es un shim que expone `dbLocal` y `db[tabla]` sobre SQLite, así que la superficie que usan los módulos no cambió: `getAll/get/where/first` para leer, `put/add/update/delete/clear/bulkAdd` para escribir.
- **`db[tabla].bulkAdd(rows, { allKeys: true })`** sigue devolviendo los ids generados; sin `allKeys` devuelve el número de filas.
- **`onConflict`**: `put` usa `INSERT ... ON CONFLICT(pk) DO UPDATE`, nunca `INSERT OR REPLACE` (con un índice único como `qrToken`, REPLACE borraría otra fila en silencio).
- **Fechas**: `fecha`/`hora` siguen TEXT; los instantes (`creadoEn`, `inicio`, `fin`, `qrExpira`, `bloqueadoHasta`, `abiertaEn`, etc.) son epoch ms INTEGER. `dbSql` normaliza ISO a ms al escribir y al leer. No uses `.localeCompare()` con ellos: ordena con resta numérica.
- **Dinero**: centavos INTEGER en SQLite, pesos en los objetos JS. El mapeo vive en `AHA_SCHEMA.tablas[t].dinero`. Nunca escribas `montoCentavos` a mano.
- **PK natural**: `configuracion` usa `clave` como llave (una fila por ajuste). El resto usa `id` autoincremental.
- **Día operativo**: `window.AHA_PERIODO` resuelve `fechaOperativa` con la hora de corte configurable (`negocio.horaCorte`, por defecto 16:00). Se graba al cobrar y no se recalcula.
- **Dinero ≠ estado**: `estado='completada'` ya no implica ingreso. Los ingresos salen de `pagos` (pagos + anticipos + abonos − reembolsos).
- **Arranque**: `window.AHA_LISTO = appRouter.init()` abre y migra la base. `cargarModulo()` espera esa promesa; no leas la base desde código de arranque propio.
- **Plataformas**: solo APK (driver Capacitor) y `.exe` (driver Tauri con SQLCipher). En un navegador suelto `dbSql` lanza error explícito.

## IA Jutia eliminada (2026-12)

Se borraron `core/ia.js`, `core/ia-kb.js`, `core/embeddings.js` y `modules/ia-jutia.js`. El dashboard calcula sus KPI con SQL en `modules/dashboard.js`. No reintroduzcas FlexSearch, ONNX ni `assets/models/`.

## Escritorio (.exe)

- `desktop/` — proyecto Tauri 2. `desktop/src-tauri/src/db.rs` expone `sql_open`, `sql_exec`, `sql_query`, `sql_close` y `sql_ruta` sobre `rusqlite` con SQLCipher.
- La UI se prepara con `node scripts/build-desktop.mjs` → `desktop/ui` (excluye modelos ONNX y libs de IA).
- Compilar requiere Rust (`cargo`). CI: el runner `windows-latest` ya lo trae.

## Caja del día

- `caja_dias` usa `fechaOperativa` como PK (una fila por día operativo según `AHA_PERIODO.hoy()`, corte configurable).
- `Abrir Caja` crea o reabre la fila del día. `Cerrar Caja` sella `cerradaEn/cerradaPor/cerradaPorNombre` y totales. `Reabrir caja` (mismo día operativo) limpia los campos de cierre y reinicia `contado/diferencia`.
- `dashboard.js` muestra `Reabrir caja` solo cuando la caja del día actual está cerrada; al cambiar el día operativo aparece una fila nueva por abrir.

## Skills (Superpowers)

Las skills de Superpowers viven en `.opencode/skills/superpowers/` (copiadas del proyecto Jimena). Antes de responder o actuar, invoca con la herramienta `skill` la que aplique: `using-superpowers`, `brainstorming`, `systematic-debugging`, `test-driven-development`, `verification-before-completion`, `writing-plans`/`executing-plans`, `requesting-code-review`/`receiving-code-review`, entre otras.

## Verificación de datos

```
node scripts/test-data.mjs
```
Prueba esquema, migración, dinero en centavos, PK de configuración, ganchos de citas y consumo de QR de un solo uso con el SQLite nativo de Node 24.
