# IA Jutia Smarter Search — Design Doc

**Fecha:** 2026-08-19
**Estado:** Aprobado por usuario (alcance 1+2+A+B+C)
**App:** AHA Citas (offline-first, file:// + Dexie + FlexSearch)

## Problema

1. **Bug**: la Búsqueda Inteligente no encuentra datos nuevos/editados. El índice
   FlexSearch de `core/ia.js` se construye una sola vez (`_cacheado = true`) y
   nunca se reindexa cuando cambian clientes/citas/servicios/profesionales.
   Reproducido: crear cliente "Test Increible Perez" → `buscar('increible')`
   devuelve `[]`; tras `indexarTodo(true)` aparece.
2. **Carencia funcional**: la Búsqueda Inteligente solo busca en BD de la app;
   no busca en los documentos de la Base de Conocimiento (`iaKb.buscar()` existe
   pero no está integrado en la caja de búsqueda).
3. **Mejoras solicitadas**: tolerancia a typos, ranking por relevancia, QA
   consolidado en el chat.

## Alcance (aprobado)

- Parte 1: Reindexación automática (fix del bug)
- Parte 2: Documentos integrados en la Búsqueda Inteligente
- Parte A: Tolerancia a typos + normalización de acentos
- Parte B: Ranking por relevancia ponderada
- Parte C: QA consolidado (top chunks) en `responder()`

## Diseño

### 1. Reindexación automática — `core/ia.js`

- Nuevo método `reindexarEntidad(tabla)`:
  - Recrea el índice de esa tabla (clear + re-add desde `dbLocal.getAll(tabla)`).
  - Soporta: `clientes`, `profesionales`, `servicios`, `citas`.
- Suscripción global a CustomEvent `modulo-refresh` (detail = nombre tabla)
  registrada en `init()` → reindexa la entidad afectada.
- `_cacheado` pasa a ser por-entidad (`_cacheadoClientes`, etc.) para permitir
  actualizaciones parciales sin bloquear `indexarTodo()`.

### 2. Documentos en la Búsqueda Inteligente — `modules/ia-jutia.js`

- `buscar(query)` del módulo combina:
  - `iaJutia.buscar(query)` → resultados BD (clientes/profesionales/servicios/citas)
  - `iaKb.buscar(query)` → resultados documentos (chunks con snippet)
- Resultado `_tipo: 'documento'` → tarjeta con badge "Documento", nombre del doc
  y snippet del chunk; click navega al chat con la consulta prefilled.
- Contador de resultados incluye ambas fuentes.

### 3. Tolerancia a typos — `core/ia.js`

- Añadir `threshold: 20` + `resolution: 3` a los 4 índices FlexSearch (typo
  tolerance sin falsos positivos excesivos).
- Normalización de acentos: campo `nombreNorm`/`textoNorm` sin diacríticos en
  cada índice (mismo patrón que `iaKb._conNorm()`).
- `buscar()` normaliza la query antes de consultar (acentos-insensitive).

### 4. Ranking por relevancia — `core/ia.js`

Post-ordenación con score ponderado (desc):

| Entidad | Peso |
|---|---|
| Cliente | nombre +3, teléfono +2, email +1; `totalVisitas > 0` +1 |
| Profesional | nombre +3, especialidad +2 |
| Servicio | nombre +3, categoría +2, descripción +1 |
| Cita | clienteNombre/profesionalNombre +3, servicioNombre +2, futuras +1, notas +1 |
| Documento | más términos coincidentes rankean arriba (reforzado por tokens) |

Orden global: score desc → por sección.

### 5. QA consolidado — `core/ia-kb.js`

- `responder()`: en vez de solo el snippet del primer resultado, consolida los
  top 3 chunks en una respuesta con formato:
  `"Según tus documentos: …"` + puntos clave de cada chunk relevante + fuentes citadas.
- Si solo hay 1 chunk relevante → formato actual (snippet único).
- Límite de caracteres para no saturar el chat.

## Archivos afectados

| Archivo | Cambio |
|---|---|
| `core/ia.js` | Reindexación por entidad + `modulo-refresh`, threshold/resolution, campos normalizados, ranking ponderado |
| `core/ia-kb.js` | `responder()` QA consolidado (top 3 chunks) |
| `modules/ia-jutia.js` | Búsqueda combinada BD + documentos, tarjetas tipo documento |
| `AGENTS.md` / `specs/aha-citas.md` | Actualizar convenciones + bugs (al final, tras validar) |

## Verificación (sin tooling, file://)

1. Crear cliente nuevo → buscarlo en IA Jutia sin recargar → debe aparecer.
2. Buscar "Jose" → debe encontrar "José" (acentos).
3. Buscar "juan lope" → debe encontrar "Juan López" (typos).
4. Cargar documento → buscar término del documento → tarjeta "Documento" con snippet.
5. Pregunta QA en chat → respuesta con ≥2 fuentes si el documento tiene varios chunks.
6. Consola sin errores.

## Fuera de alcance

- Sync con backend (app 100% offline).
- Búsqueda en SQLite FTS5 nativo (APK) — se mantiene backend existente.
- Mejoras visuales del chat más allá de tarjetas de documento.