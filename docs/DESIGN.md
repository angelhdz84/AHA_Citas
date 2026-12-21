# AHA Citas — Design System

## North Star
Modern SaaS dashboard con sidebar oscura, cards con sombra sutil, y tipografía Inter. Inspirado en Linear/PostHog.

## Color Palette

| Token | Hex | Uso |
|-------|-----|-----|
| `--sidebar-bg` | `#1E293B` | Fondo sidebar |
| `--sidebar-text` | `#94A3B8` | Texto nav sidebar |
| `--sidebar-active` | `#1a6b4c` | Nav item activo |
| `--content-bg` | `#F5F7FA` | Fondo contenido principal |
| `--card-bg` | `#FFFFFF` | Fondo cards |
| `--card-border` | `#E7EBF2` | Borde sutil cards |
| `--primary` | `#1a6b4c` | Forest Teal (botones, links) |
| `--secondary` | `#2d8a6a` | Verde medio (iconos, acentos) |
| `--accent` | `#F59E0B` | Ámbar (tags, warnings) |
| `--success` | `#10B981` | Verde (completado, $) |
| `--error` | `#EF4444` | Rojo (eliminar, cancelar) |
| `--text-primary` | `#1F2937` | Títulos |
| `--text-secondary` | `#374151` | Subtítulos |
| `--text-muted` | `#6B7280` | Body text |
| `--text-dim` | `#9CA3AF` | Placeholder, metadata |

## Typography

- **Font**: Inter (400, 500, 600, 700)
- **Headings**: `text-lg font-semibold` (18px, #1F2937)
- **Subheadings**: `text-sm font-semibold` (14px, #374151)
- **Body**: `text-sm` (14px, #6B7280)
- **KPI value**: `kpi-value` class (24px, #1F2937, semibold)
- **KPI label**: `kpi-label` class (12px, #6B7280, uppercase, 0.5px letter-spacing)
- **Small**: `text-xs` (12px, #9CA3AF)

## Spacing

- Page padding: 24px
- Card padding: 24px (`.card-ds.p-6`)
- Gap between cards: 20px (`.gap-5`)
- Gap between sections: 24px (`.space-y-6`)
- Modal padding: 24px
- Form field gap: 16px (`.space-y-4`)
- Sidebar width: 260px

## Components

### side-bar
```css
.sidebar { 
  width: 260px; min-width: 260px; 
  background: #1E293B; 
}
.nav-item {
  padding: 8px 16px; border-radius: 8px;
  color: #94A3B8; font-size: 14px;
  transition: all 0.15s;
}
.nav-item:hover { background: rgba(255,255,255,0.06); color: #E2E8F0; }
.nav-item.active { background: rgba(26,107,76,0.18); color: #fff; }
```

### card-ds
```css
.card-ds {
  background: #FFFFFF;
  border-radius: 16px;
  box-shadow: 0 6px 16px rgba(0,0,0,0.06);
}
.card-ds:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(0,0,0,0.08);
}
```

### KPI
```css
.kpi-value { font-size: 24px; font-weight: 600; color: #1F2937; }
.kpi-label { font-size: 12px; color: #6B7280; text-transform: uppercase; letter-spacing: 0.5px; }
```

### Buttons
- **Primary**: `.btn-ds.btn-ds-primary` — height 40px, border-radius 9999px, padding 0 24px, bg #1a6b4c
- **Ghost**: `.btn-ds.btn-ds-ghost` — height 40px, border-radius 9999px, bg #F3F4F6, color #6B7280
- **Danger**: `.btn-ds.btn-ds-danger` — height 40px, border-radius 9999px, bg rgba(239,68,68,0.1), color #EF4444
- **Action groups**: Botones de acciones en cards con `flex-1`, `font-size:12px`

### Inputs
- **Standard**: `.input-ds` — height 44px, border-radius 24px (pill), border 1px solid #E7EBF2, focus ring #1a6b4c
- **Textarea**: `textarea.input-ds` — border-radius 16px, min-height 80px
- **Select**: `select.input-ds` — same as input-ds with native appearance

### Profile image placeholder
Avatar circular con inicial: `width:44px; height:44px; border-radius:50%; background:rgba(139,92,246,0.12); color:#8B5CF6`

## Layout

### App Shell (horizontal)
```
┌──────────────────────────────────────────────────────┐
│ [sidebar 260px] │ [header 60px]                      │
│                 │─────────────────────────────────────│
│ nav             │ [content scroll]                    │
│ items           │   padding: 24px                     │
│                 │                                     │
│ [sidebar       │                                     │
│  footer]       │                                     │
└──────────────────────────────────────────────────────┘
```

### Row patterns (3-row dashboard)
1. KPI row: 4 cards en grid `grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5`
2. Mixed row: `grid grid-cols-1 lg:grid-cols-5 gap-5` (3 cols list + 2 cols chart)
3. Action row: `grid grid-cols-1 lg:grid-cols-2 gap-5`

## Animation

- Button hover: `transition-all duration-200 hover:-translate-y-0.5`
- Nav item hover: `transition-colors`
- Card shadow: `transition-shadow`
- Progress bar: `transition-all duration-500`

## DaisyUI Theme Tokens

```css
[data-theme="light"] {
  --p: 156 62% 37%;     /* #1a6b4c Forest Teal */
  --pf: 156 62% 30%;
  --s: 152 50% 36%;     /* #2d8a6a */
  --sf: 152 50% 28%;
  --a: 156 62% 37%;     /* accent = primary */
  --af: 156 62% 30%;
  --n: 160 25% 14%;     /* #1a2e2a Deep Forest */
  --nc: 150 20% 72%;
  --b1: 150 20% 97%;    /* #f5f8f5 */
  --b2: 0 0% 100%;      /* #ffffff */
  --b3: 150 10% 92%;
  --bc: 160 25% 14%;
  --in: 156 62% 37%;
  --su: 152 76% 40%;    /* #10B981 */
  --wa: 38 92% 50%;     /* #F59E0B */
  --er: 0 72% 51%;      /* #EF4444 */
}
```

## Inter Font (self-hosted)

4 weights descargados en `assets/fonts/inter/`:
- Inter-Regular.ttf (400)
- Inter-Medium.ttf (500)
- Inter-SemiBold.ttf (600)
- Inter-Bold.ttf (700)

Cargados via `assets/css/inter.css` con `font-display:swap`.

---

## Actualización 2026-12: auth, badges, auditoría y dashboard clickeable

### Badges de estado (`.badge-ds`)
Base único para todos los badges de estado, con punto indicador, altura 24 px, tipografía 11 px/600 y borde suave. Utiliza helpers de `core/ui.js` en vez de clases de color de Tailwind.

| Clase | Uso | Fondo / Texto / Punto |
|-------|-----|----------------------|
| `.badge-ds.badge-ok` | Completada, activa, caja abierta | `#D1FAE5` / `#065F46` / `#10B981` |
| `.badge-ds.badge-err` | Cancelada, cerrada, error | `#FEE2E2` / `#991B1B` / `#EF4444` |
| `.badge-ds.badge-warn` | Pendiente, por confirmar | `#FEF3C7` / `#92400E` / `#F59E0B` |
| `.badge-ds.badge-info` | Confirmada, informativa | `#DBEAFE` / `#1E40AF` / `#0284C7` |
| `.badge-ds.badge-muted` | Inactiva, sin abrir | `#F3F4F6` / `#6B7280` / `#9CA3AF` |

Helpers globales:
- `_badgeEstado(estado, etiqueta)` → HTML del badge para estados de cita.
- `_badgeHtml(texto, tono)` → badge genérico con tono `ok|err|warn|info|muted`.
- `_etiquetaEstado(estado)` y `_badgeClase(estado)`.

### Auth overlay
- Pantalla completa `position:fixed` con fondo `--ink` translúcido y `auth-card` centrada (máx. ~420 px).
- Marca: logo "A" teal + nombre app + subtítulo "Acceso local · sin internet".
- Selección de empleado con `.auth-emp` (avatar/inicial, nombre, rol, estado activo) y estado seleccionado con acento teal.
- Ingreso de PIN con 4 `.auth-dot` (24 px) y teclado `.auth-key` de 3 columnas (1–9, borrar, 0, limpiar). Altura táctil mínima 48 px.
- Estados: `login`, `setup` (2 admin + frase), `setup-listo`, `recuperar`, mensajes de error/éxito con `role="alert"`/`status`.
- Header de app con `.app-user-btn` (inicial + nombre), menú `.app-user-menu` con “Cambiar usuario” y “Cerrar sesión”, y etiqueta de rol.

### Dashboard clickeable
- KPIs, alertas y filas de cola son `<button>` reales con `.dash-click`, `.dash-alert-btn`, `.cite-row-btn`; hover y press con `:active scale(0.995)`; foco visible.
- KPIs mini en grid de 3 columnas (108 px a 390 px), KPI hero a ancho completo.
- Celdas del mini calendario con `role="button"` y `tabindex="0"`, activación con `Enter`/`Espacio`.
- Cita destino tras navegar: `.is-target` (borde teal 2 px y fondo `#F0FDF4`) con scroll suave salvo `prefers-reduced-motion`.
- Gráfico Chart.js: clic en barra/punto navega a Reportes de esa fecha; cursor pointer solo cuando hay elemento activo.

### Modales y confirmaciones
- `<dialog>` con `mostrarModal()`/`cerrarModal()`. Nunca `confirm()`/`alert()`/`prompt()` nativos.
- `confirmarPersonalizado(titulo, mensaje, tipo, onConfirm, textoBoton, opciones)`:
  - `tipo='danger'` → icono de alerta rojo, botón `.btn-ds-danger`.
  - `{ motivo: true, placeholder }` → muestra `#confirm-extra` con campo `#confirm-motivo` (máx. 160); el callback recibe el motivo.
  - Reembolso: título “¿Reembolsar este pago?”, CTA “Reembolsar”, motivo opcional auditado en `pagos.reembolso`.

### Motion y accesibilidad
- Curva única `--ease-out`; duraciones `--dur-ui` y `--dur-press`; hover solo en `(hover:hover) and (pointer:fine)`.
- `@media (prefers-reduced-motion: reduce)`: duraciones a 0.01 ms y `transform: none` en botones, tarjetas, filas, celdas y nav.
- Teclado: Ctrl+K abre command palette; Enter/Espacio activan botones y celdas con rol; Escape cierra overlay/modales.
- Contraste y tamaños táctiles ≥ 44 px en acciones principales; badges no dependen solo del color (incluyen texto y punto).

### Navegación contextual
- `navegarA(modulo, params)` + `consumirNavParams()`: los módulos leen una vez fecha/filtros y los limpian. Params soportados: `fecha`, `desde`, `hasta`, `estado`, `filtro`, `citaId`, `filtroProfesional`, `filtroServicio`, `filtroCliente`.
- Agenda muestra chip de filtro activo con botón “Quitar filtro”; Reportes restaura rango y filtros; Dashboard refleja estados reales (caja abierta/cerrada/sin abrir con badges).

### Tablas y formularios
- `.input-ds` para campos de texto, PIN y motivo; etiquetas a 12 px; foco teal visible.
- Mantener densidad media, radios 12–16 px y sombras `--shadow-1`/`--shadow-2`.
- No usar arbitrary values ni opacity modifiers de Tailwind (`bg-success/10`); usar las clases definidas en `<style>` de `index.html`.
