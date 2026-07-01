# AHA Citas — Contexto del Proyecto

## Stack
- Perfil: Lite (file:// + Dexie + CryptoJS)
- UI: Alpine.js v3.14 + DaisyUI v3 + Bootstrap Icons + Animate.css
- Font: Inter (self-hosted, 4 pesos: 400/500/600/700 en assets/fonts/inter/)
- Almacenamiento: Dexie 4.0 (IndexedDB)
- Cifrado: CryptoJS AES (campos: telefono, email, direccion)
- IA Jutia: Lite (FlexSearch v0.6.x)
- Gráficos: Chart.js v4 (UMD, vendored en assets/js/libs/chart.js)
- Backup/Restore: JSZip v3.10.1 (vendored en assets/js/libs/jszip.min.js) + BackupManager en core/backup.js
- Formato backup: `.ahabackup` (ZIP con data.json + metadata.json + assets/avatars/)
- Command Palette: Ctrl+K (core/command-palette.js)

## Convenciones
- Módulos como `window.mod_*` (NO `const mod_*` — Alpine requiere `window.mod_*` para lookup en `window[modName]`)
- Scripts cargan en orden estricto: libs (Dexie→CryptoJS→Pako→FlexSearch→Chart.js→JSZip) → project.config.js → core/* (db→app→ui→ia→command-palette→backup) → alpine.js → modules/* → admin/index.js
- `core/app.js` define la shell de Alpine y se carga SIEMPRE antes que alpine.js
- Funciones helper globales en `core/ui.js`: mostrarToast(), mostrarModal(), cerrarModal(), formatearFecha(), formatearMoneda(), hoy(), **avatarHtml()**
- BD vía `dbLocal` helper en `core/db.js` (solo-lectura directo de Dexie)
- Template para nuevos módulos: `modules/_template/module.js`

## Estructura
- `index.html` — entry point (script order here is authoritative)
- `core/` — db.js, app.js, ui.js, ia.js, command-palette.js, backup.js
- `modules/` — un archivo por módulo, exportan `render()` async que retorna HTML
- `admin/index.js` — seed data + app init (appRouter.init())
- `project.config.js` — white-label config (tema, cifrado, tablas DB)
- `assets/` — CSS, JS libs, fonts descargados localmente
- `assets/avatars/` — Fotos de avatar de clientes (7 seed demo: maria, juan, ana, carlos, laura, pedro, roberto)
- `scripts/` — descargar-libs.ps1/.bat (download all deps to assets/)

## Bugs Clave (prevenciones)
1. **Alpine.data() no funciona**: Usar `window.appShell = () => ({...})`, NO `Alpine.data('appShell', ...)`. Alpine inicia antes que core/app.js.
2. **window.mod_* undefined**: Siempre `window.mod_dashboard = {...}`, nunca `const mod_dashboard`. Alpine template lookup usa `window[modName].render`.
2. **Alpine init corre antes que modules**: Alpine procesa el DOM al cargar alpine.js (antes que modules/*.js). `cargarModulo()` usa rAF poll loop esperando `window[modName].render` si no está disponible aún.
3. **FlexSearch v0.6 API**: `new FlexSearch({doc: {id, field}})`, NO `new FlexSearch.Document({})`. `index.search()` retorna **documentos completos**, no `[{field, result}]`.
4. **DaisyUI v3, NO v4/v5**: v4+ full.css NO incluye Tailwind utilities. Usar DaisyUI v3 (compatible con Tailwind v2.2.19 pre-compilado).
5. **Arbitrary values**: Clases `bg-[hsl(...)]` y `min-w-[4rem]` NO funcionan en CSS pre-compilado. Usar clases DaisyUI/Tailwind estándar.
6. **Alpine directives en x-html**: `x-text`, `x-model`, `@click` en contenido inyectado via `x-html` no funcionan. Usar `onclick`/`oninput`/`onchange` estándar.
7. **Chart.js v4 containers**: Chart.js maneja dimensiones via `ResizeObserver`. Envolver en `maintainAspectRatio: false` + container con `style="height:260px"`. Destruir instancia anterior antes de recrear (`this._chart.destroy()`). Usar `<canvas>` explícito en el template — NO dejar que Chart.js lo cree internamente.
8. **Calendario citas**: `seleccionarDia()` actualiza solo `#lista-citas` (no re-renderiza todo el módulo). `generarCalendario()` se cachea por semana/mes.
8. **Sidebar footer**: Layout `flex-col` con nav `flex-1 overflow-y-auto pb-16` y footer `shrink-0`. Footer `absolute` solapaba último nav.
9. **Bootstrap Icons font path**: CSS referenciaba `./fonts/` pero los fonts están en `../fonts/`.
10. **Modal close buttons**: Siempre añadir `aria-label="Cerrar"` a `<button class="btn btn-sm btn-circle btn-ghost">` en modales para accesibilidad.
11. **Color contrast**: Texto secundario usa `#4B5563` (no `#6B7280` — fallaba WCAG AA 4.5:1). Placeholder/captions usan `#6B7280`. Iconos decorativos pueden usar `#9CA3AF`.
12. **Labels de formularios**: Usar `<label for="inputId">` con `for` apuntando al `<input>` — etiqueta envolvente (implicita) no funciona siempre en auditores de accesibilidad.
13. **Viewport meta**: NO usar `user-scalable=no` — rompe WCAG (zoom deshabilitado).

## Design System
- **Paleta**: primary #1a6b4c (Forest Clinic), sidebar #1E293B, content bg #F5F7FA, card bg #FFFFFF
- **Sidebar**: ancho fijo 260px, #1E293B, nav items con hover/active states vía rgba
- **Layout**: sidebar + header (border-bottom, Online/Offline dot) + content scroll con padding 24px
- **Cards**: `.card-ds` (bg white, shadow `0 6px 16px rgba(0,0,0,0.06)`, rounded-xl, hover translateY(-2px))
- **Inputs**: `.input-ds` (height 44px, border-radius 24px, focus ring 3px rgba(primary))
- **Buttons**: `.btn-ds` (height 40px, border-radius 9999px), `-primary` (bg #1a6b4c), `-ghost`, `-danger`
- **Dashboard 3-row**: (1) 4 KPI cards, (2) grid 5-col: citas hoy + chart 7 días, (3) grid 2-col: acciones rápidas + próximas
- **Modals**: DaisyUI v3 `<dialog class="modal">` + `<div class="modal-box">` + `<form method="dialog" class="modal-backdrop">`
- **Temas**: 4 disponibles (light/dark/emerald/autumn) vía `[data-theme]` en `<html>`
- **Design docs**: `docs/DESIGN.md` contiene tokens completos

## Key Decisions
- No import/export ni type="module" — todo scope global plain scripts
- `onclick` handlers usan `window.prefix` (ej: `window.mod_clientes.guardar()`) porque funciones dentro de `window.obj = {...}` requieren referencia calificada desde inline event handlers
- Module name normalization: `mod_` + `mod.replace(/-/g, '_')` — `ia-jutia` → `window.mod_ia_jutia`
- Dashboard quick actions: `window.accionPendiente` global flag + module `postRender()` hook
- `postRender()` en `app.cargarModulo()` — llamado después de render + `$nextTick()` — para init diferido (charts, modals, IA Jutia)
- Seed data solo en primera ejecución (flag `seed_done` en tabla configuración)
- Cifrado AES via `guardarConCifrado()` — seed demo data usa raw `bulkAdd` (datos fake)
- Avatares: campo `avatar` en clientes (base64 data URL o ruta relativa), `clienteAvatar` denormalizado en citas para rendering en dashboard/listas
- Seed data: stats de cliente (totalVisitas, totalGastado) calculados programáticamente tras insertar citas — agrega completadas por clienteId y actualiza via `db.clientes.update()`
- Module wait polling: `cargarModulo()` usa `requestAnimationFrame` loop si `window[modName].render` no existe aún (Alpine init corre antes que modules carguen)
- Chart.js sobre ApexCharts: ~206KB vs ~320KB, sin errores NaN, ResizeObserver nativo. `<canvas>` explícito en templates previene "can't acquire context"
- Backup formato ZIP `.ahabackup`: JSZip v3.10.1 vendored (~95KB), BackupManager en core/backup.js, exporta data.json + metadata.json + assets/avatars/
- Import: Reemplazar (clear + bulkAdd), no fusionar. Usa `confirmarPersonalizado()` callback pattern (no Promise)
- Avatares en backup: se leen via `fetch()` como ArrayBuffer y se guardan en ZIP. En import, se restauran como Object URLs (file://) o rutas reales (Neutralino)
- PDF: avatar rutas relativas resuelven desde ventana hija (hereda origen en file://). Excel: avatares convertidos a base64 Data URIs (Blob download no resuelve rutas relativas)
- Neutralino migration: file save/open dialogs reemplazarán Blob downloads; avatares se escribirán al filesystem real

## Relevant Files
- `index.html` — Entry point (script order is authoritative)
- `core/app.js` — Alpine shell, routing, postRender hook, generarSkeleton()
- `core/db.js` — Dexie schema, dbLocal helper, cifrado helpers
- `core/ia.js` — IA Jutia wrapper (FlexSearch v0.6)
- `core/ui.js` — Global helpers (toast, modal, formatear*, **avatarHtml**)
- `core/command-palette.js` — Ctrl+K command palette
- `core/backup.js` — BackupManager: exportar/importar backup .ahabackup (ZIP con datos + avatares)
- `admin/index.js` — Seed data + appRouter.init()
- `modules/_template/module.js` — Template para crear nuevos módulos
- `modules/*.js` — 9 módulos (dashboard, clientes, citas, servicios, profesionales, reportes, configuracion, notificaciones, ia-jutia)
- `project.config.js` — Config: tema, cifrado, tablas DB, módulos activos
- `scripts/descargar-libs.ps1` — Descarga todas las libs a assets/
- `docs/DESIGN.md` — Design system tokens completos
