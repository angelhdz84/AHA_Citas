# AHA Citas — Contexto del Proyecto

## Stack
- Perfil: Lite (file:// + Dexie + CryptoJS)
- UI: Alpine.js v3.14 + DaisyUI v3 + Bootstrap Icons + Animate.css
- Font: Inter (self-hosted, 4 pesos: 400/500/600/700 en assets/fonts/inter/)
- Almacenamiento: Dexie 4.0 (IndexedDB)
- Cifrado: CryptoJS AES (campos: telefono, email, direccion)
- IA Jutia: Lite (FlexSearch v0.6.x)
- Gráficos: ApexCharts
- Design System: Modern SaaS (sidebar oscura #1E293B, fondo #F5F7FA, cards #FFFFFF con sombra sutil)

## Convenciones
- Módulos como `window.mod_*` (NO `const mod_*` — Alpine requiere `window.mod_*` para lookup en `window[modName]`)
- Scripts cargan en orden: libs → project.config.js → core/* → alpine.js → modules/* → admin/index.js
- `core/app.js` define la shell de Alpine y se carga SIEMPRE antes que alpine.js
- Funciones helper globales en `core/ui.js`: mostrarToast(), formatearFecha(), formatearMoneda(), hoy(), etc.
- BD vía `dbLocal` helper en `core/db.js` (solo-lectura directo de Dexie)

## Estructura
- `index.html` — entry point
- `core/` — db.js, app.js, ui.js, ia.js
- `modules/` — un archivo por módulo, exportan `render()` async que retorna HTML
- `specs/aha-citas.md` — especificación técnica
- `assets/` — CSS, JS libs, fonts descargados localmente

## Bugs Conocidos (corregidos)
1. **appShell is not defined**: `Alpine.data('appShell', ...)` no funcionaba porque alpine.js iniciaba antes de core/app.js. Solución: `window.appShell = () => ({...})` y cargar core/app.js ANTES que alpine.js
2. **window.mod_* undefined**: `const mod_dashboard = {...}` no crea propiedad en `window`. Solución: usar `window.mod_dashboard = {...}`
3. **FlexSearch v0.6 API**: FlexSearch.Document no existe en v0.6. Solución: usar `new FlexSearch({doc: {id, field: [...]}})`
4. **Bootstrap Icons font path**: CSS referenciaba `./fonts/` pero los fonts están en `../fonts/`. Solución: corregido en bootstrap-icons.css
5. **Modales transparentes**: DaisyUI v4 full.css NO incluye Tailwind utilities. Solución: usar DaisyUI v3 (compatible con Tailwind v2) + tailwind.min.css v2.2.19
6. **Botones sin funcionalidad**: Faltaban onclick handlers en botones de reportes y configuración. Solución: agregar `window.mod_*` a todos los onclick
7. **Arbitrary values no soportados**: Clases como `bg-[hsl(...)]` y `min-w-[4rem]` no funcionan en CSS pre-compilado. Solución: usar clases DaisyUI/Tailwind estándar (`bg-base-200`, `w-16`)
8. **Modales y funciones CRUD faltantes**: Modales (modal-cliente, modal-cita, modal-servicio) no existían. Faltaban funciones: guardar(), completar(), cancelar(), eliminar(), buscar(), marcarLeida(). Solución: crear modales DaisyUI `<dialog>` dentro del render() de cada módulo e implementar todas las funciones CRUD
9. **Alpine directives en x-html**: `x-text`, `x-model`, `@click` en contenido inyectado via `x-html` no pueden acceder a variables locales del render(). Solución: usar `onclick`/`oninput`/`onchange` estándar en lugar de Alpine directives en módulos
10. **reportes.js coma faltante**: Falta coma tras cierre de `render()`. Solución: añadir coma
11. **clientes.js null guard en nuevoCliente()**: TypeError por acceder a DOM no renderizado. Solución: añadir `?.` null guard en `document.querySelectorAll`
12. **Dashboard quick actions sin vínculo**: Botones no navegaban ni abrían modal. Solución: `window.accionPendiente` flag global + `postRender()` hook en cada módulo
13. **Dashboard y Reportes sin gráficos ApexCharts**: postRender() no existía. Solución: implementar `postRender()` con charts vía setTimeout(100)
14. **IA Jutia sin búsqueda**: FlexSearch v0.6 devuelve documentos completos en `search()`, no `{field, result}`. Solución: `buscar()` retorna array de documentos directamente
15. **Temas DaisyUI no funcionaban**: `:root` sobrescribía variables del tema. Solución: cambiar a `[data-theme="light"]` scoped
16. **ApexCharts NaN errors**: Chart container sin dimensiones al renderizar. Solución: `setTimeout(100)` + `el.isConnected` guard
17. **Sidebar footer solapaba último nav**: Footer `absolute` no dejaba ver último link. Solución: layout `flex-col` con nav `flex-1 overflow-y-auto pb-16` y footer `shrink-0`

## Design System (Modern SaaS — Jun 2026)
- **Paleta**: primary #3B82F6, secondary #8B5CF6, accent #3B82F6, sidebar #1E293B, content bg #F5F7FA, card bg #FFFFFF
- **Tipografía**: Inter font (400/500/600/700), headings `text-lg font-semibold #1F2937`, KPI value 24px semibold
- **Clases utilitarias custom**: `.card-ds` (bg white, shadow sutil, rounded-xl), `.kpi-value`/`.kpi-label`, `.nav-item`, `.sidebar`
- **Sidebar**: ancho fijo 260px, #1E293B, nav items con hover/active states vía rgba
- **Layout app shell**: sidebar + header (border-bottom, Online/Offline dot) + content scroll con padding 24px
- **Dashboard 3-row**: (1) 4 KPI cards con íconos, (2) grid 5-col: citas hoy + chart 7 días, (3) grid 2-col: acciones rápidas + próximas
- **Cards (todos los módulos)**: `.card-ds p-5` con sombra `0 1px 3px rgba(0,0,0,0.05)`, border-radius 12px
- **Botones acción en cards**: inline styles con background a 10% opacidad + hover translateY(-2px)
- **Tablas**: inline `<table>` styles con uppercase headers 11px, #6B7280, letter-spacing 0.5px; rows con border-bottom #F3F4F6
- **Design docs**: `docs/DESIGN.md` contiene tokens completos (colores, tipografía, spacing, componentes, layout, animación, tema DaisyUI)

## Key Decisions
- DaisyUI v3 over v4/v5 because v3 full.css includes Tailwind utility classes. v4+ requires Tailwind CLI/JIT.
- `window.mod_nombre = {...}` instead of `const mod_nombre` because Alpine template lookup uses `window[modName].render`, and `const` does not create a window property.
- `core/app.js` loads BEFORE `alpine.js` and defines `window.appShell` as a plain function so Alpine finds it when processing the DOM.
- `onclick` handlers use `window.prefix` consistently because functions declared inside `window.obj = {...}` require fully qualified reference from inline event handlers.
- FlexSearch v0.6 (auto-resolved from latest tag) uses `new FlexSearch({doc: {id, field}})`, not `new FlexSearch.Document({})`.
- No import/export or type="module" anywhere — all scripts are plain global-scope.
- Dashboard quick actions: `window.accionPendiente` global flag + module `postRender()` hook.
- `postRender()` hook in `app.cargarModulo()` — called after render + `$nextTick()` — enables deferred init (charts, modals, IA Jutia).
- Module name normalization: `mod_` + `mod.replace(/-/g, '_')` so `ia-jutia` resolves to `window.mod_ia_jutia`.

## Critical Context
- FlexSearch v0.6: `index.search(query)` returns **full documents** directly, not `[{field, result: [ids]}]`.
- DaisyUI v3 modals use `<dialog class="modal">` + `<div class="modal-box">` + `<form method="dialog" class="modal-backdrop">`.
- Seed data triggers only on first run (flag `seed_done` in config table) via `admin/index.js`.
- ApexCharts requires DOM element with visible dimensions; `setTimeout(100)` + `el.isConnected` guard ensures.
- postRender charts are wrapped in `setTimeout(100)` and check `el.isConnected` to avoid NaN errors on detached elements.
- Bootstrap Icons font path fix: `./fonts/` → `../fonts/` in `assets/css/bootstrap-icons.css`.
- Cifrado AES applied via `guardarConCifrado()` helper — seed demo data uses raw `bulkAdd` (demo data is fake).
- `.skeleton-pulse` CSS had `animation: shimmer 1.5s initial` typo → fixed to `infinite`.

## Audit Status (Jun 2026)
- All 8 modules load without errors in Chrome DevTools
- Dashboard: 4 stat cards, citas hoy list, quick actions (4 btns), ApexCharts bar chart renders
- Clientes: CRUD modal opens, search filter works, detail modal shows historial, edit/delete
- Citas: Calendar grid with day selection, nueva cita modal with 3 populated selects, completar/cancelar
- Servicios: Grouped by category, modal new/edit, save with validation
- Reportes: 3 stat cards, ApexCharts pie + bar charts render, CSV export (BOM UTF-8), PDF via window.print()
- Configuración: Form save, 4 DaisyUI themes, export JSON backup, clear data with confirmation
- Notificaciones: List with filter, mark single/all read
- IA Jutia: FlexSearch search returns client results, stats display, occupation prediction with confidence
- Only error: favicon.ico 404 (cosmetic)
- NaN ApexCharts warnings eliminated by isConnected guard

## Relevant Files
- `index.html` — Entry point
- `core/app.js` — Alpine shell, routing, postRender hook
- `core/db.js` — Dexie schema + cifrado helpers
- `core/ia.js` — IA Jutia wrapper (FlexSearch v0.6)
- `core/ui.js` — Global helpers
- `admin/index.js` — Seed data + app init
- `modules/*.js` — 8 modules (dashboard, clientes, citas, servicios, reportes, configuracion, notificaciones, ia-jutia)
- `project.config.js` — White-label config
- `assets/` — 10 local libs (Tailwind v2.2.19, DaisyUI v3.9.4, Alpine v3.14, Dexie 4.0, etc.)
- `assets/fonts/inter/` — Inter font files (Inter-Regular, Medium, SemiBold, Bold .ttf)
- `assets/css/inter.css` — @font-face declarations with font-display:swap
- `docs/DESIGN.md` — Design system tokens (colors, typography, spacing, components, layout)
- `docs/DashBoard.md` — Reference design (dark sidebar, grid 12 cols, 3-row layout)
