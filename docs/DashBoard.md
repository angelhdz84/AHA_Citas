# Reverse Engineering del Design System

## Dashboard SaaS Financiero (Enterprise Analytics UI)

> **Objetivo:** reconstrucción del lenguaje visual, arquitectura y Design System inferidos a partir de la captura. El resultado está orientado a reutilización por agentes de IA (OpenCode, Cursor, Claude Code, Copilot, GPT) para generar nuevas pantallas manteniendo la misma identidad visual.

---

# 1. Identidad Visual General

## Estilo

* SaaS Dashboard
* Enterprise
* Fintech
* Analytics
* Data-heavy
* Flat Modern
* Soft UI (muy ligero)
* Minimalista
* Corporate
* Dashboard administrativo

No utiliza Glassmorphism ni Neumorphism.

---

## Personalidad

El producto transmite:

* confianza
* estabilidad
* limpieza
* profesionalismo
* rapidez
* organización
* precisión

Está claramente pensado para aplicaciones donde el usuario permanece muchas horas trabajando.

---

## Densidad visual

Media.

Existe bastante información pero nunca se siente saturada.

Todo está separado mediante tarjetas (cards).

---

## Uso del espacio negativo

Muy alto.

Características:

* grandes márgenes
* widgets independientes
* separación constante
* respiración visual

El espacio negativo es parte importante del diseño.

---

## Jerarquía

Muy clara.

Jerarquía:

```
Dashboard

↓

Widgets

↓

Cards

↓

Contenido

↓

Microacciones
```

---

## Contraste

Moderado.

No existe negro puro.

Los fondos son casi blancos.

---

## Lenguaje visual

Reglas principales:

* fondos muy claros
* bordes casi invisibles
* sombras suaves
* componentes redondeados
* iconografía simple
* tipografía geométrica

---

# 2. Arquitectura del Layout

## Distribución general

```
┌──────────────────────────────┐
│ Header                       │
├──────────────┬───────────────┤
│ Sidebar      │ Main          │
│              │               │
│              │ Widgets       │
│              │ Charts        │
│              │ Tables        │
│              │ Cards         │
└──────────────┴───────────────┘
```

---

## Sidebar

≈20%

Contiene:

* logo
* avatar
* navegación
* submenús
* footer

Ancho estimado:

```
250-270 px
```

---

## Main

≈80%

Contiene:

* toolbar
* métricas
* gráficos
* tarjetas
* tablas

---

## Header

Altura aproximada

```
72 px
```

Contiene:

* buscador
* navegación secundaria
* acciones rápidas
* notificaciones
* usuario
* filtros

---

# 3. Sistema de Grid

## Grid principal

12 columnas

Muy probablemente:

```
CSS Grid
```

Combinado con

```
Flexbox
```

---

## Widgets

Distribución:

```
4 columnas

↓

2 columnas

↓

1 columna
```

según el ancho.

---

## Gutters

Aproximadamente

```
24 px
```

---

## Márgenes

Exterior

```
32 px
```

Interior

```
24 px
```

---

## Anchura máxima

≈1400 px

---

## Responsive

Desktop first.

---

# 4. Sistema de Espaciado

Escala detectada

```
4
8
12
16
20
24
32
40
48
64
80
96
```

Uso

| Valor | Uso               |
| ----- | ----------------- |
| 4     | iconos            |
| 8     | texto interno     |
| 12    | inputs            |
| 16    | botones           |
| 20    | cards pequeñas    |
| 24    | padding principal |
| 32    | secciones         |
| 40    | widgets           |
| 48    | bloques           |
| 64    | espacios grandes  |
| 80    | hero              |
| 96    | layout            |

---

# 5. Design Tokens

## Colores

```yaml
Primary:
  #2F67D8

Primary Dark:
  #1F4FAF

Secondary Orange:
  #F68B1F

Success:
  #3FB950

Danger:
  #E25757

Warning:
  #F5C451

Info:
  #5B8CFF

Background:
  #F5F7FC

Surface:
  #FFFFFF

Surface Alt:
  #FAFBFD

Border:
  #E7EBF2

Divider:
  #EEF1F5

Text Primary:
  #2C2E43

Text Secondary:
  #6B7285

Muted:
  #A1A7B3
```

---

## Tipografía

Muy probablemente

```
Poppins
```

o

```
Nunito Sans
```

Pesos

```
400
500
600
700
```

Escala

```
Display 40

H1 32

H2 28

H3 24

Title 20

Subtitle 18

Body 16

Small 14

Caption 12
```

Line-height

```
1.4
```

Tracking

```
0
```

---

## Border Radius

Escala

```
4
8
12
16
20
24
```

Uso

Cards

```
16
```

Inputs

```
12
```

Buttons

```
9999 (pill)
```

---

## Shadows

```yaml
sm:
0 1 3 rgba(0,0,0,.05)

md:
0 6 16 rgba(0,0,0,.06)

lg:
0 12 32 rgba(0,0,0,.08)

xl:
0 20 48 rgba(0,0,0,.10)
```

Sombras extremadamente suaves.

---

# 6. Biblioteca Completa de Componentes

## Sidebar

Estados

* default
* active
* hover
* collapsed

---

## Navigation Item

Propiedades

* icon
* label
* badge
* submenu
* active

---

## Search Bar

Estados

* focus
* typing
* loading
* disabled

---

## Button

Variantes

Primary

Secondary

Ghost

Icon

Outline

---

## Card

Propiedades

```
padding 24

radius 16

shadow md

background white
```

Estados

* hover
* loading
* selected

---

## Metric Card

Incluye

* icon
* value
* trend
* delta

---

## Chart

Line chart

Tooltip

Legend

Hover

---

## Credit Card Widget

Incluye

* color variante
* branding
* número
* expiración

---

## Avatar

Circular

Con estados online.

---

## Dropdown

Icono derecho

Animación

---

## Badge

Success

Danger

Warning

Info

Neutral

---

## Tabs

Subrayado o pill.

---

## Data Table

Cabecera

Filas

Estados hover

---

## Notification

Icon badge

Counter

---

# 7. Inventario Completo de Componentes

* Sidebar
* Logo
* Avatar
* User Card
* Navigation
* Accordion Menu
* Search
* Top Navigation
* Icon Buttons
* Notification Badge
* Dropdown
* Filter Button
* Metric Cards
* Analytics Cards
* Statistic Widget
* Line Chart
* Legends
* Tooltip
* Credit Cards
* Trading Activity
* Order Panel
* Status Badge
* Tabs
* Context Menu
* Progress Visualization
* Icons
* Labels
* Chips
* Buttons
* Divider
* Scroll Container

---

# 8. Anatomía de Componentes

## Card

```
Padding
24

Gap
16

Radius
16

Shadow
md

Background
white
```

Hover

```
translateY(-2px)

shadow-lg
```

---

## Button

Altura

```
40 px
```

Padding

```
16 x 24
```

Radius

```
9999
```

---

## Input

Altura

```
44 px
```

Padding

```
16
```

Radius

```
24
```

---

## Sidebar Item

Altura

```
44
```

Gap

```
12
```

Icon

```
20
```

---

# 9. Patrones UX

Detectados

✔ Dashboard

✔ Widgets

✔ Navegación lateral

✔ Búsqueda global

✔ Filtros

✔ Dropdowns

✔ Indicadores

✔ Acciones rápidas

✔ Menús contextuales

✔ Gráficos interactivos

✔ Tooltips

✔ Tabs

✔ Estados visuales

No se observan:

* CRUD complejo
* Drag & Drop
* Formularios extensos

---

# 10. Responsive

## Desktop

Sidebar fija.

Widgets 4 columnas.

---

## Laptop

Widgets

2-3 columnas.

---

## Tablet

Sidebar colapsable.

Cards apiladas.

Charts ancho completo.

---

## Mobile

Sidebar Drawer.

Header compacto.

Widgets una columna.

Cards full width.

Charts desplazables horizontalmente.

---

# 11. Sistema de Iconografía

Estilo

Outline

Peso

2 px

Tamaño

```
16

20

24
```

Iconos consistentes.

Probablemente:

* Remix
* Feather
* Heroicons
* Tabler

---

# 12. Sistema de Ilustraciones

No existen ilustraciones.

Toda la interfaz se basa en:

* iconos
* gráficos
* widgets
* avatares

---

# 13. Sistema de Gráficos

Tipos detectados

* Line Chart
* Circular Multi Progress
* Trend Indicators

Paleta

Azul

Naranja

Verde

Rojo

Tooltip

Card blanca

Sombra ligera

Animaciones

Muy probablemente:

* fade
* easing
* line draw

---

# 14. Accesibilidad

Contraste aproximado

WCAG AA.

Áreas táctiles

≥44 px.

Focus

Outline azul.

Roles

* navigation
* main
* search
* menu
* button

ARIA

Compatible.

---

# 15. Arquitectura de Componentes (OpenCode)

```text
App
 ├── Layout
 │   ├── Sidebar
 │   │   ├── Logo
 │   │   ├── UserCard
 │   │   ├── Navigation
 │   │   └── Footer
 │   │
 │   ├── Header
 │   │   ├── SearchBar
 │   │   ├── TopLinks
 │   │   ├── Notifications
 │   │   ├── Actions
 │   │   └── Filters
 │   │
 │   └── Dashboard
 │
 ├── MetricsRow
 │   ├── MetricCard
 │   ├── MetricCard
 │   ├── MetricCard
 │   └── MetricCard
 │
 ├── AnalyticsSection
 │   ├── StatisticWidget
 │   └── MarketChart
 │
 ├── WalletCards
 │   ├── CreditCard
 │   ├── CreditCard
 │   ├── CreditCard
 │   └── CreditCard
 │
 ├── TradingActivity
 │
 ├── SellOrder
 │
 └── BuyOrder
```

---

# 16. Organización Recomendada del Proyecto

```text
src/

components/
    buttons/
    cards/
    charts/
    badges/
    avatar/
    inputs/
    dropdown/
    navigation/

layout/
    sidebar/
    header/
    footer/

dashboard/
    metrics/
    analytics/
    wallet/
    orders/
    activity/

hooks/

services/

stores/

styles/

tokens/

icons/

utils/

types/
```

---

# 17. Design Tokens JSON

```json
{
  "colors": {
    "primary": "#2F67D8",
    "primaryDark": "#1F4FAF",
    "secondary": "#F68B1F",
    "background": "#F5F7FC",
    "surface": "#FFFFFF",
    "border": "#E7EBF2",
    "text": "#2C2E43",
    "muted": "#6B7285",
    "success": "#3FB950",
    "danger": "#E25757",
    "warning": "#F5C451",
    "info": "#5B8CFF"
  },
  "spacing": {
    "1": 4,
    "2": 8,
    "3": 12,
    "4": 16,
    "5": 20,
    "6": 24,
    "8": 32,
    "10": 40,
    "12": 48,
    "16": 64,
    "20": 80,
    "24": 96
  },
  "radius": {
    "sm": 4,
    "md": 8,
    "lg": 12,
    "xl": 16,
    "2xl": 20,
    "full": 9999
  },
  "typography": {
    "fontFamily": "Poppins, Nunito Sans, sans-serif",
    "weights": {
      "regular": 400,
      "medium": 500,
      "semibold": 600,
      "bold": 700
    }
  },
  "shadow": {
    "sm": "0 1px 3px rgba(0,0,0,.05)",
    "md": "0 6px 16px rgba(0,0,0,.06)",
    "lg": "0 12px 32px rgba(0,0,0,.08)",
    "xl": "0 20px 48px rgba(0,0,0,.10)"
  }
}
```

---

# 18. Tailwind Mapping

```text
bg-slate-50
bg-white
text-slate-800
text-slate-500
border
border-slate-200
rounded-xl
rounded-2xl
rounded-full
shadow-sm
shadow-md
flex
grid
grid-cols-12
gap-6
gap-8
px-6
py-4
p-6
max-w-7xl
w-full
h-11
items-center
justify-between
transition-all
duration-200
hover:shadow-lg
hover:-translate-y-0.5
focus:ring-2
focus:ring-blue-500
```

---

# 19. Prompt Maestro para Recrear el Estilo

```text
Actúa como un Senior Product Designer y Frontend Architect. Utiliza el siguiente Design System como única fuente de verdad. Diseña una nueva interfaz (dashboard, CRM, ERP, e-commerce, panel administrativo o aplicación SaaS) manteniendo exactamente el mismo lenguaje visual.

Respeta estrictamente:

- identidad Enterprise SaaS minimalista
- layout con sidebar fija y header superior
- grid de 12 columnas
- sistema de espaciado basado en múltiplos de 4/8
- cards blancas con radio de 16 px y sombras suaves
- tipografía geométrica con jerarquía clara
- paleta neutra con un único color primario azul y acentos limitados
- iconografía outline consistente
- componentes modulares reutilizables
- gráficos limpios con tooltips discretos
- botones de altura uniforme y bordes completamente redondeados
- alto uso de espacio negativo
- responsive desktop-first con degradación progresiva hacia tablet y móvil

Genera nuevas pantallas conservando la coherencia visual sin reutilizar el contenido de la interfaz original.
```

---

# 20. Reglas del Lenguaje Visual

1. Todo el contenido se organiza mediante **cards independientes**.
2. Todas las cards comparten **radio de 16 px**.
3. Nunca se utilizan más de **dos colores de acento simultáneamente** en un mismo bloque funcional.
4. El fondo global permanece en un tono **gris muy claro**, mientras que las superficies son siempre blancas.
5. El espaciado sigue una **escala modular basada en múltiplos de 4 y 8 px**.
6. Los botones principales utilizan forma **pill** con altura uniforme (~40–44 px).
7. Las sombras son sutiles y de baja opacidad; la profundidad se comunica principalmente mediante el espacio.
8. La tipografía mantiene una jerarquía consistente: títulos semibold, métricas en negrita y texto auxiliar en tonos grises.
9. Los iconos son **outline**, de trazo uniforme (≈2 px) y tamaños consistentes (16, 20 y 24 px).
10. Los gráficos emplean una paleta reducida y priorizan la legibilidad frente a la decoración.
11. Los indicadores de estado usan el color como apoyo, complementado por etiquetas o iconos para evitar depender únicamente del color.
12. Las alineaciones son rigurosamente horizontales y verticales; todos los widgets comparten la misma retícula base.
13. Las transiciones son discretas (150–250 ms), limitadas a hover, focus y elevación de componentes.
14. El layout está pensado para escalar mediante componentes modulares, permitiendo construir nuevas pantallas (CRM, ERP, Analytics o Backoffice) sin romper la coherencia del sistema visual.
