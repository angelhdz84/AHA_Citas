# Adecuaciones UI y guardado de citas — design (2026-12-24)

## Intent
Corregir el fallo de "Nueva Cita No guarda" y las adecuaciones de UX reportadas desde el APK:
Caja del día primero, rango del calendario sin corte, icono único, mini-guía de arranque,
espacio superior del sidebar, teclado que tapa inputs y alta de cliente desde Nueva Cita.

## Why
En el APK el flujo diario empieza por abrir caja; el usuario no ve esa acción al entrar.
Guardar una cita falla sin mensaje por un desajuste entre la convención de dinero del
esquema (`monto`/`descuento` en pesos) y lo que escriben los módulos (`*Centavos`).

## Goals
- `dbSql._aFila()` y `_aObjeto()` aceptan y exponen `*Centavos` sin doble conversión.
- `mod_citas.guardar()` persiste cita + anticipo y muestra error visible si falla.
- Caja del día es el primer bloque del dashboard.
- Un solo SVG de marca en favicon, launcher Android, sidebar, header y auth.
- Rango `Lun 12/21 — Dom 12/27` legible a 390 px.
- Mini-guía de primeros pasos en el primer arranque.
- Sidebar con margen superior seguro; modales desplazables sobre el teclado virtual.
- "+ Cliente nuevo" dentro del modal Nueva Cita, reutilizando el alta de `clientes.js`.

## Non-goals
- Cambiar la convención de dinero a pesos en todos los módulos (enfoque 2, descartado).
- Revisar reportes/estadísticas más allá de leer correctamente `*Centavos`.
- Publicar release nueva: el usuario no pidió commit ni tag.

## Constraints
- Scripts globales planos, sin ES modules; orden estricto de `index.html`.
- DaisyUI v3 precompilado: sin arbitrary values ni opacity modifiers.
- SQLite única fuente; dinero INTEGER en centavos; `onConflict` con `DO UPDATE`.
- Sin `confirm()`/`alert()`/`prompt()` nativos; auditoría pasa por `AHA_AUDIT`.

## Approaches
1. **Corrección en la capa compartida + adecuaciones (elegido)**: una corrección en
   `core/data/db.js` resuelve lecturas y escrituras de dinero en todos los módulos,
   con bajo riesgo y pocas líneas (Ponytail: raíz única, no 30 parches).
2. Migrar módulos a pesos: más limpio a largo plazo, ~30 escrituras y riesgo alto.
3. Solo UI: deja el guardado roto.

## Decisions del builder
- `_aFila()` detecta la clave `*Centavos` del mapping `dinero` antes que la clave en
  pesos; si llega `*Centavos` lo escribe tal cual (sin `*100`). `_aObjeto()` emite
  ambas formas: la clave en pesos y la clave `*Centavos` para compatibilidad con los
  módulos existentes.
- Mark SVG único: calendario con check dentro de cuadrado redondo `#1a6b4c`, inline en
  `index.html` (favicon, sidebar, header, auth) y XML vectorial en
  `mobile/android/app/src/main/res/drawable/ic_launcher_foreground.xml` + colors.
- Teclado: `interactive-widget=resizes-content` en `capacitor.config.json` y
  `visualViewport` en `core/ui.js` al abrir un `<dialog>` (scroll del foco + tope de altura).
- Mini-guía: tarjeta en dashboard, visible mientras no haya caja abierta ni citas;
  5 pasos numerados con botones que navegan a la acción correspondiente.
- Alta de cliente desde Nueva Cita: botón "+ Cliente nuevo" junto al selector;
  reutiliza el modal `#modal-cliente` de `clientes.js` y, al guardar, recarga
  `cargarSelects()` y selecciona el cliente nuevo.

## Verification
- `node scripts/test-data.mjs`: nuevo bloque `[15]` con WRITE/GET de citas y pagos usando
  `*Centavos`, sin doble conversión, y `mod_citas.guardar()` completo.
- `node --check` en cada JS tocado.
- `node scripts/build-web.mjs` y `node scripts/build-desktop.mjs`.
- Playwright a 390 px y 1440 px: caja arriba, calendario sin solape, icono único,
  mini-guía, modal con teclado simulado, alta de cliente desde cita y guardado real.
