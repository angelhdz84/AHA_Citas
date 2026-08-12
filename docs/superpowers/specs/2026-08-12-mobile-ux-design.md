# AHA Citas — Mejoras UX/UI para Móvil

**Fecha:** 2026-08-12
**Estado:** Aprobado (Enfoque 3 — CSS-first + retoques puntuales)
**Alcance:** Pantallas de celular (viewports <1024px, test objetivo 390×844)
**Principio rector:** 90% de cambios via CSS global con media queries en `index.html`; los módulos mantienen su patrón existente (`window.mod_*`, `onclick`, `x-html`); desktop sin cambios.

## Contexto

La app ya cuenta con base responsive: bottom-nav (5 ítems), FAB móvil, drawer lateral con overlay, safe-area en bottom-nav, grillas `grid-cols-1 md:... lg:...`, tablas de reportes con `overflow-x-auto`, espacios menores `.hide-mobile`. El diagnóstico en viewport 390×844 reveló 5 áreas de mejora que se abordan aquí. Sin overflow horizontal actual en dashboard ni agenda; header 57px; bottom-nav 62px con `pb-16` (64px) justo al límite; targets táctiles de 32–34px por debajo del mínimo recomendado (44px).

## Restricciones del proyecto (no negociables)

- No hay build ni tests — verificación manual abriendo `index.html` en navegador, y en viewport móvil emulado.
- DaisyUI v3 + Tailwind pre-compilado: NO usar arbitrary values (`bg-[hsl(...)]`) ni clases dinámicas.
- Alpine directives en `x-html` NO funcionan: solo `onclick`/`oninput`/`onchange` estándar.
- El orden de scripts en `index.html` es autoritativo; no añadir type="module".
- No cambiar lógica de negocio ni esquema de datos (Dexie).
- Desktop (≥1024px) debe verse idéntico: todos los cambios móviles van en media queries `@media (max-width:1023px)` salvo los que afectan estructura base (grids).

## Sección A — Agenda: calendario táctil

**Archivos:** `modules/citas.js`, `index.html` (style)

1. Celdas de semana con `min-height:44px` en móvil y dot más grande (`w-2 h-2`, antes `w-1.5 h-1.5`). Implementar via CSS: clase `#calendario-dias button` en media query móvil → `min-height:44px`; `.cal-dot` móvil → `width:8px;height:8px`.
2. Swipe entre semanas: listeners `touchstart`/`touchend` sobre `#calendario-dias` en `postRender()` de citas. Si `deltaX` absoluto > 50px → `cambiarPeriodo(deltaX < 0 ? 1 : -1)`. Vanilla JS, sin librerías. No interferir con scroll vertical (solo disparar si `|deltaX| > |deltaY|`).
3. Labels de día: `diasSemana()` ya emite 3 letras; en móvil mantener 3 letras (`Dom/Lun/...`) — cabe en 48px/celda a `font-size:10px`. Ajustar via CSS media query en la fila header del calendario (`font-size:10px`).

## Sección B — Dashboard compacto

**Archivos:** `modules/dashboard.js`, `index.html` (style)

1. Grilla KPIs: `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4` → `grid grid-cols-2 lg:grid-cols-4` (2 columnas en base/mobile, 4 en desktop). Cards `p-5` → en móvil `p-4` (media query sobre `.card-ds` dentro de la grilla KPI, o clase auxiliar).
2. Quick actions (Nueva Cita / Nuevo Cliente / Reporte / Agenda): en móvil la fila horizontal desborda. Cambiar container a `flex-wrap` y compactar botones: en mobile ocultar el texto secundario o reducir padding via media query (mantener icono + label corto). Opción elegida: `flex-wrap` + `gap-2` y botones `px-2.5 py-1.5 text-[11px]` en móvil.
3. Mini calendario: ya oculta columnas `.hide-mobile`; en móvil compactar font (`font-size:11px` ya existe a ≤640px) y celdas `td` padding vía media query. Sin cambios funcionales.

## Sección C — Modales bottom-sheet

**Archivos:** `index.html` (style, global) — aplica a todos los modales (`modal-cita`, `modal-posponer`, `modal-confirmar`, modales de clientes/servicios/profesionales/configuración, `modal-citas-profesional`)

Media query `@media (max-width:1023px)`:

1. `.modal-box` → `width:100%; max-width:100%; margin:auto auto 0; border-radius:16px 16px 0 0; max-height:90dvh; overflow-y:auto;` — bottom-sheet anclado abajo (el `margin:auto auto 0` centra horizontal y ancla abajo).
2. Closure: añadir `bottom:0` implícito vía el margin; el backdrop de DaisyUI ya cubre. Verificar que `dialog.showModal()` + esta clase funcionan sin JS extra.
3. Handle visual: `.modal-box::before` con barrita 32×4px, `border-radius:2px`, gris (`#D1D5DB`), centrada arriba (`position:absolute; top:8px; left:50%; transform:translateX(-50%)`). El modal-box necesita `position:relative`.
4. Footer sticky: en modales con botones al final, aplicar a `.modal-box > :last-child` que tenga `border-top` o `mt-6/pt-4` (patrón actual: `flex items-center justify-end gap-3 mt-6 pt-4 border-top`) → `position:sticky; bottom:0; background:#fff; padding-bottom:calc(1rem + env(safe-area-inset-bottom));` para que Cancelar/Guardar queden visibles al hacer scroll dentro del sheet.
5. Desktop: sin cambios (fuera de media query).

Riesgo: los `dialog` de DaisyUI usan `align-items:end` internamente? — verificar en la práctica; si el CSS puro no ancla, agregar clase DaisyUI `/modal-bottom` como refuerzo (solo en móvil). Decisión de implementación se confirma durante coding.

## Sección D — Touch targets ≥44px

**Archivos:** `index.html` (style global, media query móvil)

| Selector | Hoy | Móvil |
|---|---|---|
| `.btn-ds` | 40px | 46px |
| `.btn-ds-sm` | 32px | 40px (compromiso de fila) |
| `.btn-action-icon` | 34px | 42px |
| `.btn-action-primary` | 34px | 40px |
| `.noti-tab` | ~34px | padding 10px 12px (~42px) |
| `.custom-select-option` | ~36px | padding 12px 10px (~44px) |
| `.cal-cell` (botón día) | ~46px | min-height 44px (Sección A) |
| `.bottom-nav-item` | ~48px | mantener |
| `.nav-item` (drawer) | ~40px | padding 12px 16px (~44px) |

Sin cambios de layout en desktop.

## Sección E — Header compacto + espacios

**Archivos:** `index.html`

Media query móvil:
1. `header` → `padding:10px 12px` (hoy `padding:12px 24px` inline + `px-6 py-3`). Resultado ~44px de alto vs 57px.
2. Indicador "En vivo/Sin conexión": ocultar en móvil (`display:none`) — ahorra fila y es cosmético. Mantener el dot del estado si es trivial; default: ocultar todo el template en `x-show` móvil no es viable (Alpine) → usar clase CSS `status-indicator` + media query display:none.
3. Botón sync (`syncData`): oculto en móvil (es no-op cosmético).
4. `main` → `padding:16px` (hoy `p-6` = 24px). Vía media query sobre `main`.
5. `pb-16` (64px) del contenedor principal → en móvil `padding-bottom:96px` vía media query (`.content-wrap` actualmente `pb-16` inline Tailwind; añadir clase y override CSS).
6. Botón hamburguesa en móvil se mantiene; título del módulo se mantiene.

## Archivos afectados (resumen)

- `index.html` — la mayoría de cambios CSS (media queries) + clase wrapper para header/main/pb.
- `modules/citas.js` — swipe listeners en `postRender`, clases de celda si necesario.
- `modules/dashboard.js` — grilla KPI 2×2 (clase grid), container quick actions con flex-wrap.

## Verificación

1. Abrir `index.html` en Chrome + DevTools con emulación móvil 390×844 (dispositivo con touch).
2. Comprobar por sección:
   - A: calendario con celdas ≥44px, dots visibles, swipe cambia semana, click en día sigue funcionando.
   - B: KPIs 2×2, quick actions no desbordan, mini calendario legible.
   - C: modales anclados abajo, handle visible, footer sticky con botones visibles, scroll interno del sheet funciona, cierre correcto.
   - D: targets ≥40px en todos los selectores listados (via inspector).
   - E: header ~44px, sin indicador online, main padding 16px, último card no oculto tras bottom-nav (pb-96px).
3. Regresión desktop: viewport 1280×800 — todo idéntico a antes (KPIs 4-col, modales centrados, header 57px, targets originales).
4. Sin errores en consola.

## Fuera de alcance (YAGNI)

- Bottom-sheet con arrastre real (drag-to-close) — solo handle visual.
- Cambios de navegación (drawer → pestañas) — bottom-nav ya existe.
- Modo oscuro/temas extra para móvil.
- PWA/standalone.