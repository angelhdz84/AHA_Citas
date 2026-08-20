# IA Jutia Chat con Datos de la App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hacer que el chat de IA Jutia responda preguntas sobre datos de la app (BD local) además de documentos, con un router de intención por keywords (alcance C).

**Architecture:** Nuevo método `window.iaKb.responderChat(query)` que clasifica la intención con keywords → si es datos de la app llama `responderDatos()` (consulta Dexie + `iaJutia.estadisticas()`/`predecirOcupacion()`), si es documentos delega en `responder()` (QA actual sin cambios), si es ambiguo compara. El módulo `preguntar()` solo cambia una línea para delegar en `responderChat()`.

**Tech Stack:** JS vanilla (ES5-ish, scope global, sin imports), Dexie (`dbLocal`), FlexSearch v0.6, Alpine.js. App 100% offline desde `file://`.

**Contexto clave:**
- `dbLocal` (core/db.js): `getAll(table)`, `get(table, id)`, `where(table, field, value)`, `first(table, field, value)`.
- Tablas: `clientes` (nombre, telefono, email, totalVisitas, totalGastado), `citas` (clienteId, clienteNombre, profesionalId, profesionalNombre, servicioId, servicioNombre, fecha YYYY-MM-DD, hora HH:MM, estado pendiente/completada/cancelada, monto, notas), `servicios` (nombre, categoria, descripcion, precio, duracion), `profesionales` (nombre, especialidad).
- `iaJutia.estadisticas()` → `{ totalClientes, totalCitas, totalServicios, citasHoy, citasPendientes, ingresosHoy }`.
- `iaJutia.predecirOcupacion(historial?)` → `{ confianza, promedio, porDiaSemana, diaPico, diaValle, totalCitas, numDias }`.
- Helpers core/ui.js: `hoy()`, `formatearMoneda(n)`.
- Sin tooling (sin test runner): la verificación es tests de lógica pura en Node (funciones extraídas) + `node --check` + prueba manual en navegador.

---

## Task 1: Clasificador de intención — `_clasificarIntencion()`

**Files:**
- Modify: `core/ia-kb.js` (añadir métodos después de `responder()`, ~línea 286)
- Test: `C:\Users\Angel\AppData\Local\Temp\opencode\test-ia-intencion.js`

- [ ] **Step 1: Escribir el test de lógica pura (failing)**

Crear `C:\Users\Angel\AppData\Local\Temp\opencode\test-ia-intencion.js`:

```js
// Test clasificador de intención — lógica pura extraída de ia-kb.js
const KW_DATOS = ['total', 'cuantos', 'cuantas', 'clientes', 'citas', 'servicios', 'profesionales', 'hoy', 'ingresos', 'ganancia', 'ocupacion', 'prediccion', 'semana', 'mes', 'proximas', 'pendientes', 'completadas', 'visitas', 'estadisticas', 'mejor', 'peor', 'promedio', 'pico', 'valle', 'categoria', 'comparar', 'comparativa', 'ganado', 'cuanto'];
const KW_DOCS = ['politica', 'horarios', 'requisitos', 'procedimiento', 'pago', 'reembolso', 'cancelacion', 'promociones', 'documento', 'precios', 'tarifas', 'incluye', 'cuesta', 'como', 'cuales son', 'que servicios ofrecen'];

function normalizar(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function clasificarIntencion(query) {
  const q = normalizar(query);
  const hitsDatos = KW_DATOS.filter(k => q.includes(k)).length;
  const hitsDocs = KW_DOCS.filter(k => q.includes(k)).length;
  if (hitsDocs > 0 && hitsDatos === 0) return 'documentos';
  if (hitsDatos > 0 && hitsDocs === 0) return 'datos';
  return 'ambiguo';
}

let fallos = 0;
function assertEq(nombre, real, esperado) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) { fallos++; console.error('❌ FAIL ' + nombre + '\n  real:     ' + real + '\n  esperado: ' + esperado); }
  else console.log('✅ OK ' + nombre);
}

assertEq('Total Clientes → datos', clasificarIntencion('Total Clientes'), 'datos');
assertEq('citas de hoy → datos', clasificarIntencion('¿cuántas citas hay hoy?'), 'datos');
assertEq('política de cancelación → documentos', clasificarIntencion('¿Cuál es la política de cancelación?'), 'documentos');
assertEq('formas de pago → documentos', clasificarIntencion('¿Qué formas de pago aceptan?'), 'documentos');
assertEq('ingresos esta semana → datos', clasificarIntencion('¿cuánto he ganado esta semana?'), 'datos');
assertEq('día pico → datos', clasificarIntencion('¿qué día tendré más ocupación?'), 'datos');
assertEq('ambigua sin keywords → ambiguo', clasificarIntencion('hola buenos días'), 'ambiguo');

console.log(fallos === 0 ? '\n🎉 TODOS LOS TESTS PASAN' : `\n❌ ${fallos} test(s) fallaron`);
process.exit(fallos === 0 ? 0 : 1);
```

- [ ] **Step 2: Correr el test — verificar que pasa (lógica ya está en el test)**

Run: `node "C:\Users\Angel\AppData\Local\Temp\opencode\test-ia-intencion.js"`
Expected: ✅ TODOS LOS TESTS PASAN (el test valida el diseño de keywords ANTES de implementar en el archivo real)

- [ ] **Step 3: Implementar `_clasificarIntencion()` en `core/ia-kb.js`**

Añadir después de `responder()` (antes de la sección Utilidades):

```js
  /* ---------- Router de intención (chat con datos de la app) ---------- */
  _KW_DATOS: ['total', 'cuantos', 'cuantas', 'clientes', 'citas', 'servicios', 'profesionales', 'hoy', 'ingresos', 'ganancia', 'ocupacion', 'prediccion', 'semana', 'mes', 'proximas', 'pendientes', 'completadas', 'visitas', 'estadisticas', 'mejor', 'peor', 'promedio', 'pico', 'valle', 'categoria', 'comparar', 'comparativa', 'ganado', 'cuanto'],

  _KW_DOCS: ['politica', 'horarios', 'requisitos', 'procedimiento', 'pago', 'reembolso', 'cancelacion', 'promociones', 'documento', 'precios', 'tarifas', 'incluye', 'cuesta', 'como', 'cuales son', 'que servicios ofrecen'],

  _clasificarIntencion(query) {
    const q = this._normalizar(query);
    const hitsDatos = this._KW_DATOS.filter(k => q.includes(k)).length;
    const hitsDocs = this._KW_DOCS.filter(k => q.includes(k)).length;
    if (hitsDocs > 0 && hitsDatos === 0) return 'documentos';
    if (hitsDatos > 0 && hitsDocs === 0) return 'datos';
    return 'ambiguo';
  },
```

- [ ] **Step 4: Verificar sintaxis**

Run: `node --check core/ia-kb.js`
Expected: sin salida, exit 0

- [ ] **Step 5: Commit**

```bash
git add core/ia-kb.js
git commit -m "feat(ia-kb): clasificador de intención para router de chat (datos vs documentos)"
```

---

## Task 2: `responderDatos()` — métricas simples (nivel A)

**Files:**
- Modify: `core/ia-kb.js` (añadir `responderDatos()` tras `_clasificarIntencion()`)
- Test: `C:\Users\Angel\AppData\Local\Temp\opencode\test-ia-datos.js`

- [ ] **Step 1: Escribir el test de lógica pura (failing)**

Crear `C:\Users\Angel\AppData\Local\Temp\opencode\test-ia-datos.js`:

```js
// Test formateo de respuestas de datos — lógica pura de responderDatos()
function formatearMoneda(n) {
  return '$' + Number(n || 0).toLocaleString('es-MX');
}

// Simula las respuestas de estadisticas() con datos seed reales
const stats = { totalClientes: 10, totalCitas: 32, totalServicios: 8, citasHoy: 5, citasPendientes: 3, ingresosHoy: 2500 };

function respuestaTotal(query) {
  const q = (query || '').toLowerCase();
  if (q.includes('clientes')) return 'Tienes **' + stats.totalClientes + ' clientes** registrados.';
  if (q.includes('servicio')) return 'Tienes **' + stats.totalServicios + ' servicios** registrados.';
  if (q.includes('cita')) return 'Tienes **' + stats.totalCitas + ' citas** registradas.';
  return '';
}

let fallos = 0;
function assertEq(nombre, real, esperado) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) { fallos++; console.error('❌ FAIL ' + nombre + '\n  real:     ' + real + '\n  esperado: ' + esperado); }
  else console.log('✅ OK ' + nombre);
}

assertEq('Total Clientes → 10', respuestaTotal('Total Clientes'), 'Tienes **10 clientes** registrados.');
assertEq('Cuántos servicios → 8', respuestaTotal('cuántos servicios hay'), 'Tienes **8 servicios** registrados.');
assertEq('Total citas → 32', respuestaTotal('total de citas'), 'Tienes **32 citas** registradas.');
assertEq('formatearMoneda 2500', formatearMoneda(2500), '$2,500');
assertEq('formatearMoneda 8400', formatearMoneda(8400), '$8,400');

console.log(fallos === 0 ? '\n🎉 TODOS LOS TESTS PASAN' : `\n❌ ${fallos} test(s) fallaron`);
process.exit(fallos === 0 ? 0 : 1);
```

- [ ] **Step 2: Correr el test — verificar que pasa (lógica de formato)**

Run: `node "C:\Users\Angel\AppData\Local\Temp\opencode\test-ia-datos.js"`
Expected: ✅ TODOS LOS TESTS PASAN

- [ ] **Step 3: Implementar `responderDatos(query)` en `core/ia-kb.js` (nivel A)**

```js
  /* Responde preguntas sobre datos de la app consultando la BD local */
  async responderDatos(query) {
    const q = this._normalizar(query);
    if (!window.iaJutia) return { respuesta: '', fuentes: [] };
    const stats = await window.iaJutia.estadisticas();

    // ---- Totales (nivel A) ----
    if (q.includes('total') || q.includes('cuantos') || q.includes('cuantas')) {
      if (q.includes('cliente')) {
        return { respuesta: 'Tienes **' + stats.totalClientes + ' clientes** registrados.', fuentes: [] };
      }
      if (q.includes('servicio')) {
        return { respuesta: 'Tienes **' + stats.totalServicios + ' servicios** registrados.', fuentes: [] };
      }
      if (q.includes('cita') || q.includes('citas')) {
        return { respuesta: 'Tienes **' + stats.totalCitas + ' citas** registradas.', fuentes: [] };
      }
      if (q.includes('profesional')) {
        const profs = await dbLocal.getAll('profesionales');
        return { respuesta: 'Tienes **' + profs.length + ' profesionales** registrados.', fuentes: [] };
      }
    }

    // ---- Citas hoy / pendientes / completadas (nivel A) ----
    if (q.includes('hoy')) {
      let completadas = 0;
      try {
        const todas = await dbLocal.getAll('citas');
        completadas = todas.filter(c => c.fecha === hoy() && c.estado === 'completada').length;
      } catch (e) { /* getAll fallback seguro */ }
      return { respuesta: 'Hay **' + stats.citasHoy + ' citas** hoy (' + (stats.citasHoy - completadas) + ' pendientes, ' + completadas + ' completadas).', fuentes: [] };
    }

    // ---- Ingresos hoy (nivel A) ----
    if (q.includes('ingreso') || q.includes('ganancia') || q.includes('ganado')) {
      if (q.includes('hoy') || !q.includes('semana') && !q.includes('mes')) {
        return { respuesta: 'Los ingresos de hoy son **' + formatearMoneda(stats.ingresosHoy) + '**.', fuentes: [] };
      }
    }

    return { respuesta: '', fuentes: [] };
  },
```

- [ ] **Step 4: Verificar sintaxis**

Run: `node --check core/ia-kb.js`
Expected: sin salida, exit 0

- [ ] **Step 5: Commit**

```bash
git add core/ia-kb.js
git commit -m "feat(ia-kb): responderDatos nivel A (totales, citas hoy, ingresos hoy)"
```

---

## Task 3: `responderDatos()` — consultas específicas y análisis (niveles B y C)

**Files:**
- Modify: `core/ia-kb.js` (extender `responderDatos()` antes del `return { respuesta: '', fuentes: [] }` final)

- [ ] **Step 1: Escribir el test de lógica pura (failing)**

Crear `C:\Users\Angel\AppData\Local\Temp\opencode\test-ia-datos-bc.js`:

```js
// Test lógica niveles B y C — agrupaciones y formatos de respuesta
function formatearMoneda(n) {
  return '$' + Number(n || 0).toLocaleString('es-MX');
}

// Simula citas de prueba (completadas)
const citas = [
  { clienteId: 'c1', clienteNombre: 'María García', profesionalNombre: 'Ana Pérez', fecha: '2026-08-15', estado: 'completada', monto: 900 },
  { clienteId: 'c2', clienteNombre: 'Juan López', profesionalNombre: 'Carlos Gómez', fecha: '2026-08-16', estado: 'completada', monto: 700 },
  { clienteId: 'c1', clienteNombre: 'María García', profesionalNombre: 'Ana Pérez', fecha: '2026-08-17', estado: 'completada', monto: 1500 },
  { clienteId: 'c3', clienteNombre: 'Laura Díaz', profesionalNombre: 'Ana Pérez', fecha: '2026-08-18', estado: 'completada', monto: 350 }
];

// Cliente con más visitas (completadas)
function clienteMasVisitas() {
  const porCliente = {};
  for (const c of citas) {
    if (c.estado !== 'completada') continue;
    if (!porCliente[c.clienteId]) porCliente[c.clienteId] = { nombre: c.clienteNombre, n: 0 };
    porCliente[c.clienteId].n++;
  }
  const top = Object.values(porCliente).sort((a, b) => b.n - a.n)[0];
  return '**' + top.nombre + '** es la cliente con más visitas (' + top.n + ').';
}

// Ingresos por profesional (completadas)
function ingresosPorProfesional() {
  const porProf = {};
  for (const c of citas) {
    if (c.estado !== 'completada') continue;
    if (!porProf[c.profesionalNombre]) porProf[c.profesionalNombre] = 0;
    porProf[c.profesionalNombre] += c.monto || 0;
  }
  const top = Object.entries(porProf).sort((a, b) => b[1] - a[1])[0];
  return '**' + top[0] + '** genera más ingresos: ' + formatearMoneda(top[1]) + '.';
}

// Próximas citas de un cliente (pendientes, fecha >= hoy)
function proximasCitas(nombre, todas) {
  const q = (nombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const list = (todas || citas).filter(c =>
    (c.clienteNombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q) &&
    c.estado === 'pendiente' && c.fecha >= '2026-08-20'
  ).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));
  if (list.length === 0) return 'No encontré citas próximas para ese cliente.';
  return '**' + list[0].clienteNombre + '** tiene **' + list.length + ' citas próximas**: ' + list.map(c => c.fecha + ' ' + (c.hora || '')).join(', ') + '.';
}

let fallos = 0;
function assertEq(nombre, real, esperado) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) { fallos++; console.error('❌ FAIL ' + nombre + '\n  real:     ' + real + '\n  esperado: ' + esperado); }
  else console.log('✅ OK ' + nombre);
}

assertEq('cliente con más visitas → María (2)', clienteMasVisitas(), '**María García** es la cliente con más visitas (2).');
assertEq('ingresos por profesional → Ana Pérez $2,750', ingresosPorProfesional(), '**Ana Pérez** genera más ingresos: $2,750.');
// Próximas citas: agregar 2 pendientes futuras de Juan
const todas = citas.concat([
  { clienteId: 'c2', clienteNombre: 'Juan López', fecha: '2026-08-21', hora: '10:00', estado: 'pendiente' },
  { clienteId: 'c2', clienteNombre: 'Juan López', fecha: '2026-08-28', hora: '16:30', estado: 'pendiente' }
]);
assertEq('próximas citas Juan → 2', proximasCitas('Juan', todas), '**Juan López** tiene **2 citas próximas**: 2026-08-21 10:00, 2026-08-28 16:30.');
assertEq('sin citas → mensaje vacío', proximasCitas('Roberto', todas), 'No encontré citas próximas para ese cliente.');

console.log(fallos === 0 ? '\n🎉 TODOS LOS TESTS PASAN' : `\n❌ ${fallos} test(s) fallaron`);
process.exit(fallos === 0 ? 0 : 1);
```

- [ ] **Step 2: Correr el test — verificar que pasa**

Run: `node "C:\Users\Angel\AppData\Local\Temp\opencode\test-ia-datos-bc.js"`
Expected: ✅ TODOS LOS TESTS PASAN

- [ ] **Step 3: Implementar niveles B y C en `responderDatos()`**

Reemplazar el bloque final `return { respuesta: '', fuentes: [] };` de `responderDatos()` por:

```js
    // ---- Próximas citas de un cliente (nivel B) ----
    const matchCliente = (q.match(/de\s+([a-záéíóúüñ\s]+)$/) || [])[1];
    if (q.includes('proximas') || q.includes('próximas')) {
      const todas = await dbLocal.getAll('citas');
      const clientes = await dbLocal.getAll('clientes');
      let nombreBuscado = matchCliente ? matchCliente.trim() : '';
      if (!nombreBuscado) {
        // Buscar nombre de cliente mencionado en la query
        for (const cl of clientes) {
          const n = this._normalizar(cl.nombre);
          if (n && q.includes(n)) { nombreBuscado = cl.nombre; break; }
        }
      }
      const hoyStr = hoy();
      const list = todas.filter(c =>
        (c.clienteNombre || '').toLowerCase().includes(nombreBuscado.toLowerCase()) &&
        c.estado === 'pendiente' && c.fecha >= hoyStr
      ).sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || '').localeCompare(b.hora || ''));
      if (list.length === 0) return { respuesta: 'No encontré citas próximas para ese cliente.', fuentes: [] };
      return { respuesta: '**' + list[0].clienteNombre + '** tiene **' + list.length + ' citas próximas**: ' + list.map(c => c.fecha + ' ' + (c.hora || '')).join(', ') + '.', fuentes: [] };
    }

    // ---- Servicios por categoría (nivel B) ----
    if (q.includes('servicio') && (q.includes('categoria') || q.includes('categoría') || q.includes('depilacion') || q.includes('facial') || q.includes('masaje'))) {
      const todas = await dbLocal.getAll('servicios');
      let categoria = '';
      if (q.includes('depilacion')) categoria = 'Depilación';
      else if (q.includes('facial')) categoria = 'Facial';
      else if (q.includes('masaje')) categoria = 'Masaje';
      const list = categoria
        ? todas.filter(s => (s.categoria || '').toLowerCase().includes(categoria.toLowerCase()))
        : todas;
      if (list.length === 0) return { respuesta: 'No encontré servicios en esa categoría.', fuentes: [] };
      const nombres = list.map(s => s.nombre).join(', ');
      return { respuesta: 'Hay **' + list.length + ' servicios**' + (categoria ? ' de ' + categoria.toLowerCase() : '') + ': ' + nombres + '.', fuentes: [] };
    }

    // ---- Cliente con más visitas (nivel B) ----
    if (q.includes('visitas') || (q.includes('cliente') && q.includes('mas'))) {
      const todas = await dbLocal.getAll('citas');
      const porCliente = {};
      for (const c of todas) {
        if (c.estado !== 'completada') continue;
        if (!porCliente[c.clienteId]) porCliente[c.clienteId] = { nombre: c.clienteNombre, n: 0 };
        porCliente[c.clienteId].n++;
      }
      const top = Object.values(porCliente).sort((a, b) => b.n - a.n)[0];
      if (!top) return { respuesta: 'Aún no hay citas completadas para calcular.', fuentes: [] };
      return { respuesta: '**' + top.nombre + '** es la cliente con más visitas (' + top.n + ').', fuentes: [] };
    }

    // ---- Predicción de ocupación / día pico / valle (nivel C) ----
    if (q.includes('ocupacion') || q.includes('prediccion') || q.includes('pico') || q.includes('valle')) {
      const pred = await window.iaJutia.predecirOcupacion();
      if (pred.confianza === 'baja' || pred.numDias < 2) {
        return { respuesta: 'Aún no tengo suficientes datos para predecir la ocupación. Registra citas durante unos días y vuelve a preguntar.', fuentes: [] };
      }
      return { respuesta: 'La ocupación promedio es **' + pred.promedio + ' citas/día**. El día pico es **' + pred.diaPico + '** y el valle **' + pred.diaValle + '**.', fuentes: [] };
    }

    // ---- Ingresos por profesional (nivel C) ----
    if (q.includes('profesional') && (q.includes('ingreso') || q.includes('ganancia') || q.includes('ganado'))) {
      const todas = await dbLocal.getAll('citas');
      const porProf = {};
      for (const c of todas) {
        if (c.estado !== 'completada') continue;
        if (!porProf[c.profesionalNombre]) porProf[c.profesionalNombre] = 0;
        porProf[c.profesionalNombre] += c.monto || 0;
      }
      const top = Object.entries(porProf).sort((a, b) => b[1] - a[1])[0];
      if (!top) return { respuesta: 'Aún no hay citas completadas para calcular.', fuentes: [] };
      return { respuesta: '**' + top[0] + '** genera más ingresos: ' + formatearMoneda(top[1]) + '.', fuentes: [] };
    }

    // ---- Ingresos semana vs semana (nivel C) ----
    if ((q.includes('ingreso') || q.includes('ganancia') || q.includes('ganado')) && q.includes('semana')) {
      const todas = await dbLocal.getAll('citas');
      const completadas = todas.filter(c => c.estado === 'completada');
      const semanaActual = [];
      const semanaAnterior = [];
      const hoyD = new Date();
      const inicioSemana = new Date(hoyD); inicioSemana.setDate(hoyD.getDate() - hoyD.getDay()); // domingo
      const iniStr = inicioSemana.toISOString().split('T')[0];
      const iniAnt = new Date(inicioSemana); iniAnt.setDate(inicioSemana.getDate() - 7);
      const iniAntStr = iniAnt.toISOString().split('T')[0];
      for (const c of completadas) {
        if (c.fecha >= iniStr) semanaActual.push(c);
        else if (c.fecha >= iniAntStr) semanaAnterior.push(c);
      }
      const suma = (arr) => arr.reduce((s, c) => s + (c.monto || 0), 0);
      const actual = suma(semanaActual), anterior = suma(semanaAnterior);
      const pct = anterior > 0 ? Math.round(((actual - anterior) / anterior) * 100) : (actual > 0 ? 100 : 0);
      const signo = pct >= 0 ? '+' : '';
      return { respuesta: 'Esta semana tienes **' + semanaActual.length + ' citas** (' + formatearMoneda(actual) + ') vs **' + semanaAnterior.length + '** la anterior (' + formatearMoneda(anterior) + '). Variación: ' + signo + pct + '%.', fuentes: [] };
    }

    return { respuesta: '', fuentes: [] };
```

**Nota**: el bloque "Ingresos hoy" del nivel A debe moverse ANTES de este bloque de semana (orden: hoy → semana). Ajustar la condición del nivel A para que no intercepte la pregunta de semana: cambiar `if (q.includes('ingreso') || q.includes('ganancia') || q.includes('ganado'))` a `if ((q.includes('ingreso') || q.includes('ganancia') || q.includes('ganado')) && q.includes('hoy'))`.

- [ ] **Step 4: Verificar sintaxis**

Run: `node --check core/ia-kb.js`
Expected: sin salida, exit 0

- [ ] **Step 5: Commit**

```bash
git add core/ia-kb.js
git commit -m "feat(ia-kb): responderDatos niveles B y C (próximas citas, categorías, predicción, comparativas)"
```

---

## Task 4: `responderChat()` — router completo + integración en el chat

**Files:**
- Modify: `core/ia-kb.js` (añadir `responderChat()` tras `responderDatos()`)
- Modify: `modules/ia-jutia.js:298` (cambiar `window.iaKb.responder(q)` → `window.iaKb.responderChat(q)`)

- [ ] **Step 1: Implementar `responderChat()` en `core/ia-kb.js`**

```js
  /* Router principal del chat: decide entre datos de la app o documentos */
  async responderChat(query) {
    if (!query) return { respuesta: '', fuentes: [] };
    const intencion = this._clasificarIntencion(query);

    if (intencion === 'datos') {
      const r = await this.responderDatos(query);
      if (r && r.respuesta) return r;
      // Keyword de datos pero sin handler → intentar documentos
      const d = await this.responder(query);
      if (d && d.respuesta && !d.respuesta.startsWith('No encontré')) return d;
      return { respuesta: 'No encontré información. Prueba preguntar por tus datos (ej: "total clientes") o por tus documentos (ej: "política de cancelación").', fuentes: [] };
    }

    if (intencion === 'documentos') {
      return await this.responder(query);
    }

    // Ambiguo: probar ambos, priorizar documentos si hay match fuerte
    const [datos, docs] = await Promise.all([this.responderDatos(query), this.responder(query)]);
    if (datos && datos.respuesta) return datos;
    if (docs && docs.respuesta && !docs.respuesta.startsWith('No encontré')) return docs;
    return { respuesta: 'No encontré información. Prueba preguntar por tus datos (ej: "total clientes") o por tus documentos (ej: "política de cancelación").', fuentes: [] };
  },
```

- [ ] **Step 2: Integrar en el chat — `modules/ia-jutia.js`**

Cambiar línea 298:
```js
    const r = await window.iaKb.responder(q);
```
por:
```js
    const r = await window.iaKb.responderChat(q);
```

- [ ] **Step 3: Verificar sintaxis de ambos archivos**

Run: `node --check core/ia-kb.js`
Run: `node --check modules/ia-jutia.js`
Expected: sin salida, exit 0 (ambos)

- [ ] **Step 4: Commit**

```bash
git add core/ia-kb.js modules/ia-jutia.js
git commit -m "feat(ia-jutia): responderChat router completo (datos app + documentos + ambiguo)"
```

---

## Task 5: Verificación manual en navegador + docs

**Files:**
- Modify: `AGENTS.md` (sección IA Jutia — añadir `responderChat()`/`responderDatos()`)
- Modify: `specs/aha-citas.md` (nuevo bug 27 + checklist)

- [ ] **Step 1: Verificación manual en navegador (file://)**

Abrir `index.html`, módulo IA Jutia, probar:
1. `Total Clientes` → "Tienes **10 clientes** registrados." (NO fragmento del documento)
2. `citas de hoy` → "Hay **N citas** hoy (X pendientes, Y completadas)."
3. `próximas citas de Juan` → lista real de citas pendientes futuras
4. `política de cancelación` → responde desde documentos (regresión OK)
5. `¿qué día tendré más ocupación?` → predicción real (o mensaje de datos insuficientes)
6. `¿cuánto he ganado esta semana?` → suma real con variación
7. Búsqueda Inteligente (caja de arriba) → sin cambios
8. Consola sin errores

- [ ] **Step 2: Actualizar `AGENTS.md`**

Añadir a la sección IA Jutia:
```
- **Chat con datos de la app (core/ia-kb.js)**: `responderChat()` es el router del chat — clasifica la intención por keywords (`_clasificarIntencion()`): datos de la app → `responderDatos()` (consulta Dexie + `iaJutia.estadisticas()`/`predecirOcupacion()`), documentos → `responder()` (QA), ambiguo → compara ambos. `modules/ia-jutia.js` `preguntar()` delega en `responderChat()`.
```

- [ ] **Step 3: Actualizar `specs/aha-citas.md`**

Añadir bug 27 + checklist (26 bugs → 27):
```
### Bug 27: Chat respondía preguntas de datos con contenido de documentos
- **Causa**: `preguntar()` siempre llamaba `iaKb.responder()` (solo documentos); "Total Clientes" matcheaba el chunk de promociones por la palabra "clientes" → falso positivo.
- **Solución**: nuevo `responderChat()` con router de intención por keywords: datos de la app → `responderDatos()` (totales, citas hoy, ingresos, próximas citas, categorías, más visitas, predicción ocupación, ingresos por profesional, comparativa semanal); documentos → QA sin cambios; ambiguo → compara ambos.
```

- [ ] **Step 4: Commit**

```bash
git add AGENTS.md specs/aha-citas.md
git commit -m "docs: bug 27 chat con datos de la app (router de intención)"
```

---

## Self-Review

**Spec coverage:**
- Router `responderChat` + `_clasificarIntencion` → Task 1, Task 4 ✓
- `responderDatos` nivel A (totales, citas hoy, ingresos hoy) → Task 2 ✓
- `responderDatos` nivel B (próximas citas, servicios por categoría, más visitas) → Task 3 ✓
- `responderDatos` nivel C (predicción, ingresos por profesional, comparativa semanal) → Task 3 ✓
- Integración `preguntar()` → Task 4 ✓
- Edge cases (sin datos, ambigua, normalización acentos) → en cada handler + `responderChat` fallback ✓
- Docs (AGENTS.md + specs bug 27) → Task 5 ✓
- Verificación manual → Task 5 ✓

**Placeholder scan:** sin TBD/TODO; cada paso tiene código completo. ✓

**Type consistency:** `responderChat`/`responderDatos`/`_clasificarIntencion` usan los mismos nombres en todas las tareas; contrato `{ respuesta, fuentes }` idéntico al `responder()` existente. ✓

**Nota**: todos los handlers usan `dbLocal.getAll()` + filter (patrón consistente con `estadisticas()`) para máxima compatibilidad; no dependen de `dbLocal.where` con índices por fecha.