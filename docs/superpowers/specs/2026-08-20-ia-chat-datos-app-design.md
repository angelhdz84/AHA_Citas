# IA Jutia Chat con Datos de la App — Design Doc

**Fecha:** 2026-08-20
**Estado:** Aprobado por usuario (alcance C — Todo)
**App:** AHA Citas (offline-first, file:// + Dexie + FlexSearch)

## Problema

El chat "Pregunta a tus documentos" de IA Jutia SIEMPRE delega en
`iaKb.responder(query)` — solo busca en los documentos de la Base de
Conocimiento. Nunca consulta la BD de la app. Resultado: preguntas sobre datos
de la app responden con contenido irrelevante de documentos.

**Reproducción:** preguntar `"Total Clientes"` → la IA responde con un
fragmento de `test-ia-politicas.txt` (promociones de servicios) porque el
chunk contiene la palabra "clientes" ("descuento del 10% para **clientes**…").
El dato real (10 clientes en tabla `clientes` de Dexie) nunca se consulta.

Causa raíz: **falso positivo de routing** — el chat solo sabe buscar en
documentos, no distingue preguntas sobre datos de la app.

## Alcance (aprobado — Opción C: Todo)

El chat debe responder preguntas de 3 niveles:

- **A) Métricas simples**: totales (clientes/citas/servicios), citas de hoy,
  ingresos de hoy, ocupación promedio.
- **B) Consultas específicas**: próximas citas de un cliente, citas completadas
  en un rango, servicios por categoría, clientes con más visitas.
- **C) Análisis y predicción**: predicción de ocupación / día pico / día valle,
  ingresos por profesional, comparativas semana vs semana / por profesional.

## Diseño

### 1. Router de intención — `core/ia-kb.js` (nuevo `responderChat`)

Nuevo método `window.iaKb.responderChat(query)` que decide el destino:

```
responderChat(query)
  ├─ 1. Clasificar intención (keywords + heurística, sin IA externa)
  │    ├─ ¿Datos de la app?   → 2a. responderDatos(query)
  │    ├─ ¿Documentos?        → 2b. responder(query)  (QA actual)
  │    └─ ¿Ambiguo/ninguna?   → 2c. ambos, priorizar confianza
  ├─ 2a. responderDatos(query)  → dato real de BD + formato natural
  ├─ 2b. responder(query)       → pasajes de documentos + fuentes (sin cambios)
  └─ 2c. comparar confianza     → elegir el mejor (datos si hay keyword clara;
                                   documentos si hay match fuerte de chunks)
```

**Keywords de datos de app**: `total, cuántos, cuántas, clientes, citas,
servicios, profesionales, hoy, ingresos, ganancia, ocupación, predicción,
semana, mes, próximas, pendientes, completadas, más visitas, estadísticas,
mejor, peor, promedio, día pico, día valle, por profesional, por categoría,
comparar, comparativa, ingresos por, cuánto he ganado`.

**Keywords de documentos**: `política, horarios, requisitos, procedimiento,
formas de pago, reembolso, cancelación, promociones vigentes, documento,
según tus documentos, cómo, qué incluye, cuánto cuesta, precios, tarifas`.

**Reglas**:
- Keywords de datos SIN keywords de documentos → datos.
- Keywords de documentos → documentos.
- Ambas o ninguna → modo ambiguo (2c).

### 2. `responderDatos(query)` — consultas reales a BD

| Intención detectada | Consulta | Respuesta ejemplo |
|---|---|---|
| Total clientes | `dbLocal.getAll('clientes').length` | "Tienes **10 clientes** registrados." |
| Total citas / hoy / pendientes / completadas | `estadisticas()` + filtros | "Hay **5 citas hoy** (3 pendientes, 2 completadas)." |
| Ingresos hoy / semana / mes | `estadisticas()` + suma por rango | "Los ingresos de hoy son **$2,500**." |
| Próximas citas de X | `dbLocal.where('citas','clienteId',id)` o filtro por nombre | "Juan tiene **3 citas próximas** (2026-08-21, 2026-08-28…)." |
| Servicios por categoría | `dbLocal.getAll('servicios')` filtro | "Hay **4 servicios** de depilación: láser zona pequeña, zona grande…" |
| Cliente con más visitas | agrupar citas completadas por clienteId | "**María García** es la cliente con más visitas (12)." |
| Predicción ocupación / día pico / valle | `predecirOcupacion()` | "La ocupación promedio es **2 citas/día**. El día pico es **domingo** (4)." |
| Ingresos por profesional | agrupar citas completadas por profesional | "**Ana Pérez** genera más ingresos: $8,400." |
| Comparativa semana vs semana | agrupar citas/ingresos por semana | "Esta semana tienes **18 citas** vs **14** la anterior (+29%)." |

**Formato**: respuesta en 1-3 líneas con el dato real, sin chips de fuentes
(no hay documento fuente). Si el dato es 0/vacío: "Aún no tienes citas hoy." etc.

**Fuente de datos**: `responderDatos()` usa `dbLocal` (core/db.js, ya disponible
en `iaKb`) para lecturas directas de tablas, y llama `window.iaJutia.estadisticas()`
/ `window.iaJutia.predecirOcupacion()` (definidos en core/ia.js, cargado antes)
para métricas y predicción. Acceso en runtime (no en init), por lo que el orden
de carga no es problema.

### 3. Integración en el chat — `modules/ia-jutia.js`

En `preguntar()`:

```js
// ANTES: const r = await window.iaKb.responder(q);
// DESPUÉS:
const r = await window.iaKb.responderChat(q);
```

- `responderChat` devuelve `{ respuesta, fuentes: [] }` — mismo contrato que
  `responder()`, sin romper el render del chat.
- Chips de fuentes solo cuando hay documentos.
- Typing indicator, historial y preguntas sugeridas sin cambios.

### 4. Manejo de errores y edge cases

- **Sin datos en BD** → "Aún no tienes clientes registrados." (respuestas
  específicas por intención).
- **Pregunta ambigua sin match** → "No encontré información. Prueba preguntar
  por tus datos (ej: 'total clientes') o por tus documentos (ej: 'política de
  cancelación')."
- **Nombres propios**: normalizar sin acentos para match ("Juan" → "juan").
- **Performance**: consultas a IndexedDB local, sin red — instantáneas.

## Archivos afectados

| Archivo | Cambio |
|---|---|
| `core/ia-kb.js` | Nuevo `responderChat()` + `responderDatos()` (router de intención) |
| `modules/ia-jutia.js` | `preguntar()` delega en `responderChat()` |
| `AGENTS.md` / `specs/aha-citas.md` | Actualizar convenciones + bug (al final, tras validar) |

## Verificación (sin tooling, file://)

1. "Total Clientes" → "Tienes 10 clientes registrados." (NO fragmento del documento)
2. "citas de hoy" → dato real de la BD.
3. "próximas citas de Juan" → lista real de citas del cliente.
4. "política de cancelación" → sigue respondiendo desde documentos (regresión).
5. "¿qué día tendré más ocupación?" → predicción real (`predecirOcupacion`).
6. "¿cuánto he ganado esta semana?" → suma de ingresos real.
7. Búsqueda Inteligente (caja de arriba) → sin cambios (ya combina BD + documentos).
8. Consola sin errores.

## Fuera de alcance

- Sync con backend (app 100% offline).
- Procesamiento de lenguaje natural real (heurística por keywords, sin LLM).
- Mejoras visuales del chat.