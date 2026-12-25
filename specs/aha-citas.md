# Especificación Técnica: AHA Citas

## 🎯 Descripción
Agenda de Citas offline para negocios de servicios (spas, clínicas, barberías, consultorios). App 100% offline que permite registrar clientes, agendar citas, gestionar servicios y profesionales, cobrar con caja del día, generar reportes y exportar/restaurar backups ZIP (`.ahabackup`). Los datos viven en SQLite local (APK Capacitor y `.exe` Tauri con SQLCipher). Incluye login por empleado con PIN, auditoría de todas las acciones y navegación contextual desde el dashboard. No hay backend, nube ni sincronización.

## ✅ Criterios de Aceptación (Gherkin)

```
Feature: Gestión de Citas
  Scenario: Agendar nueva cita
    Given un cliente registrado y un servicio disponible
    When selecciono fecha y hora disponible
    Then la cita se guarda en SQLite
    And aparece en la agenda del día
    And queda un evento en la auditoría

Feature: Acceso de empleados
  Scenario: Login con PIN
    Given un empleado activo con PIN de 4 dígitos
    When selecciono mi nombre e ingreso el PIN correcto
    Then se abre una sesión en memoria
    And el dashboard queda visible
    And se registra auth.login en la auditoría

  Scenario: Bloqueo por intentos
    Given un empleado activo
    When fallo el PIN 3 veces
    Then la cuenta se bloquea 5 minutos
    And el intento queda auditado sin guardar el PIN

Feature: Auditoría
  Scenario: Revisar acciones
    Given una sesión con rol admin
    When abro el módulo Auditoría
    Then veo los eventos del período con filtros y paginación
    And puedo exportarlos a CSV o JSON

Feature: Reporte Diario
  Given hay citas completadas en el día
  When entro al módulo de reportes
  Then veo total de citas, ingresos y desglose por servicio
```

## 🧱 Arquitectura y Módulos

### Enfoque: SPA modular con Alpine.js
- Hash-based routing via Alpine stores
- Módulos independientes como objetos globales `mod_*`
- Comunicación via Alpine stores + CustomEvents

### Módulos
| Módulo | Archivo | Dependencias |
|--------|---------|--------------|
| Dashboard | `modules/dashboard.js` | dbSql, Chart.js, AHA_PERIODO, AHA_AUDIT |
| Clientes | `modules/clientes.js` | dbSql |
| Agenda Citas | `modules/citas.js` | dbSql, AHA_QR, AHA_TICKET |
| Servicios | `modules/servicios.js` | dbSql |
| Profesionales | `modules/profesionales.js` | dbSql |
| Reportes | `modules/reportes.js` | dbSql, Chart.js |
| Configuración | `modules/configuracion.js` | dbSql, BackupManager, AHA_AUTH, AHA_AUDIT |
| Notificaciones | `modules/notificaciones.js` | dbSql |
| Auditoría | `modules/auditoria.js` | dbSql, AHA_AUDIT (solo admin) |

### Núcleo
| Archivo | Responsabilidad |
|---------|-----------------|
| `core/data/schema.js` | DDL, índices, migraciones y defaults de configuración |
| `core/data/db.js` | `window.dbSql`: lectura/escritura, transacciones, dinero en centavos |
| `core/db.js` | Shim `dbLocal` / `db[tabla]` sobre SQLite |
| `core/auth.js` | Login con PIN, sesión, bloqueo, onboarding y recuperación |
| `core/auditoria.js` | Eventos automáticos y semánticos, sanitización, retención |
| `core/app.js` | Shell Alpine, routing, navegación con parámetros, badges |
| `core/ui.js` | Toasts, modales, badges, formatos, `consumirNavParams()` |
| `core/backup.js` | Export/import `.ahabackup` |
| `core/qr.js` / `core/ticket.js` | QR de un solo uso y ticket térmico |
| `core/command-palette.js` | Ctrl+K: módulos, acciones y búsqueda |

## 📐 Modelo de Datos Detallado

### Tablas (SQLite, esquema v3)

| Tabla | Campos principales | Dinero (centavos) | Índices |
|-------|--------------------|-------------------|---------|
| clientes | id, nombre, nombreNorm, telefono, email, direccion, notas, avatar, totalVisitas, totalGastado, creadoEn, actualizadoEn | totalGastadoCentavos | nombre |
| citas | id, clienteId, clienteNombre, clienteAvatar, profesionalId, profesionalNombre, servicioId, servicioNombre, fecha, hora, duracion, estado, monto, descuento, descuentoMotivo, notas, origen, qrToken, qrCodigo, qrEmitidoEn, qrExpira, qrUsadoEn, qrUsadoPor, confirmadaPor, inicio, fin, creadoEn, actualizadoEn | montoCentavos, descuentoCentavos | fecha, estado, clienteId, profesionalId, inicio, qrToken (único parcial), qrCodigo |
| servicios | id, nombre, nombreNorm, categoria, categoriaIcono, descripcion, duracion, precio, activo, creadoEn, actualizadoEn | precioCentavos | — |
| profesionales | id, nombre, nombreNorm, especialidad, avatar, activo, creadoEn, actualizadoEn | — | — |
| pagos | id, citaId, tipo, monto, propina, metodo, empleadoId, empleadoNombre, referencia, nota, fechaOperativa, cajaId, creadoEn, anuladoEn, anuladoPor, anulaA | montoCentavos, propinaCentavos | citaId, fechaOperativa, cajaId, creadoEn |
| empleados | id, nombre, nombreNorm, pinHash, pinSalt, rol, activo, intentosFallidos, bloqueadoHasta, ultimoAcceso, creadoEn, actualizadoEn | — | — |
| caja_dias | fechaOperativa (PK), abiertaEn, abiertaPor, abiertaPorNombre, cerradaEn, cerradaPor, cerradaPorNombre, fondo, contado, diferencia, notas | fondoCentavos, contadoCentavos, diferenciaCentavos | PK fechaOperativa |
| caja_participacion | id, fechaOperativa, empleadoId, primeroEn, ultimoEn | — | — |
| configuracion | clave (PK), valor | — | PK clave |
| notificaciones | id, tipo, titulo, mensaje, leida, creadoEn | — | leida |
| historial | id, clienteId, tipo, descripcion, creadoEn | — | — |
| auditoria | id, empleadoId, empleadoNombre, accion, entidad, entidadId, detalle, creadoEn | — | creadoEn, accion, entidad |

### Relaciones
- `citas.clienteId` → `clientes.id`
- `citas.servicioId` → `servicios.id`
- `citas.profesionalId` → `profesionales.id`
- `pagos.citaId` → `citas.id`
- `pagos.cajaId` → `caja_dias.fechaOperativa`
- `caja_participacion.fechaOperativa` → `caja_dias.fechaOperativa`
- `historial.clienteId` → `clientes.id`
- `auditoria.empleadoId` → `empleados.id` (referencia lógica; se conserva el nombre)

## 🔐 Seguridad y Datos
- **Base local**: SQLite. En `.exe` la base completa está cifrada con SQLCipher; en APK vive en el almacenamiento privado de la app.
- **Sin transmisión**: no hay servidores externos, nube ni sincronización.
- **PIN de empleados**: 4 dígitos, hash PBKDF2-SHA256 con 10 000 iteraciones y salt de 16 bytes por empleado. Nunca se guarda el PIN en claro.
- **Sesión**: en memoria (`window.AHA_SESION`), expira a los 30 min de inactividad (configurable). 3 fallos bloquean la cuenta 5 min (configurable).
- **Primer arranque**: 2 administradores obligatorios + frase de recuperación de 20+ caracteres; solo se guarda su hash.
- **Auditoría**: toda escritura deja un evento. Los detalles se sanitizan para excluir `pin`, `pinHash`, `pinSalt`, `password`, `token`, `frase` y `secreto`. Retención por defecto: 180 días.
- **Backup**: `.ahabackup` (ZIP con `data.json`, metadata y `assets/avatars/`) incluye las tablas nuevas (`pagos`, `empleados`, `caja_dias`, `caja_participacion`, `auditoria`). La importación tolera backups antiguos sin esas tablas.
- **Import**: reemplaza todos los datos y restaura avatares; la operación se audita como `backup.importar`.

## 🎨 UI/UX y Animaciones
- **Paleta Ciruela & Cobre**: ciruela primaria (#6A2C55), cobre secundario (#A65528), oro viejo servicios (#A06A1A), azul pizarra reportes (#2F6C9E). Success (#10B981), warning (#F59E0B), error (#EF4444)
- Fondo ciruela muy claro (#F8F5F7 / #F8F1F6 selección) y superficies blancas
- Icono: Calendario + destello (check cobre, destello oro) sobre fondo ciruela (#6A2C55 → #481C3B)
- Esquinas redondeadas, sombras suaves y una sola curva de salida (`--ease-out`); press con `:active` y hover solo con puntero fino
- `prefers-reduced-motion` desactiva desplazamientos y transiciones
- Skeleton loading en todos los módulos
- Toast notifications para feedback de acciones
- **Badges del sistema**: `.badge-ds` (pill 24 px, borde suave, punto de estado, 11 px/600) + `.badge-ok`, `.badge-err`, `.badge-warn`, `.badge-info`, `.badge-muted`. Helpers en `core/ui.js`: `_badgeEstado()`, `_badgeHtml()`, `_etiquetaEstado()`, `_badgeClase()`. Reemplazan los antiguos `bg-success/10` inexistentes en Tailwind precompilado
- **Modales**: `<dialog>` con `mostrarModal()`/`cerrarModal()`; nunca `confirm()`/`alert()`/`prompt()` nativos. Reembolsos usan `confirmarPersonalizado(..., 'danger', cb, 'Reembolsar', { motivo: true })` con campo de motivo y auditoría `pagos.reembolso`
- **Login**: overlay a pantalla completa con selección de empleado, teclado PIN en pantalla, bloqueo por inactividad, onboarding de 2 administradores + frase de recuperación y recuperación de PIN. El header muestra inicial + nombre y menú “Cambiar usuario”/“Cerrar sesión”
- **Avatares de clientes**: upload en formulario, guardado como base64 en SQLite. Fallback a inicial del nombre. Helper `avatarHtml()` en `core/ui.js`. Avatares visibles en clientes, detalle, citas, dashboard y reportes
- **Header**: Logo "A" + nombre del módulo + indicador de estado, hamburguesa con estilo propio (`.app-header-menu`) y menú de usuario (`.app-user-*`)
- **Dashboard clickeable**: KPIs, alertas, cola de citas, caja, gráfico y mini calendario navegan con contexto (`navegarA(modulo, params)`). Filas y tarjetas usan `<button>` o `role="button"` con activación por teclado (`Enter`/`Espacio`); la cita destino se resalta con `.is-target`
- **CSS classes del sistema** (en `<style>` de index.html):
  - Badges: `.badge-ds`, `.badge-ok`, `.badge-err`, `.badge-warn`, `.badge-info`, `.badge-muted`
  - KPI: `.kpi-hero`, `.kpi-hero-icon`, `.kpi-mini`, `.kpi-mini-value`, `.kpi-mini-label`
  - Dashboard: `.qa-card`, `.qa-card-purple`, `.qa-card-amber`, `.qa-card-blue`, `.cite-row`, `.cite-row-btn`, `.dash-alert-btn`, `.dash-click`, `.is-target`
  - Calendario: `.cal-prof-card`, `.cal-prof-header`, `.cal-prof-name`, `.cal-total`, `.cal-days-row`, `.cal-day-cell`, `.cal-day-empty`
  - Header: `.app-header`, `.app-header-menu`, `.app-header-brand`, `.app-header-logo`, `.app-header-title`, `.app-header-dot`, `.app-user-*`
  - Auth: `.auth-overlay`, `.auth-card`, `.auth-emp`, `.auth-key`, `.auth-dot`, `.auth-phrase-box`

## 🧭 User Journeys

### Journey 0: Ingreso de empleado
1. Usuario abre la app → overlay de acceso local
2. Selecciona su nombre, ingresa PIN de 4 dígitos en el teclado
3. Si es el primer arranque: crea 2 administradores y frase de recuperación (20+ caracteres)
4. Entra al dashboard; su nombre y rol aparecen en el header
5. Tras 30 min de inactividad o “Cerrar sesión” vuelve el overlay; 3 fallos bloquean 5 min

### Journey 1: Agendar cita
1. Usuario entra al dashboard → ve Caja del día como primer bloque y KPIs/alertas clickeables
2. Si la caja del día no está abierta, la abre desde el primer bloque; sin caja abierta no puede agendar, confirmar, reprogramar ni cobrar
3. Click en “Citas hoy” / “Por cobrar” / una alerta → Agenda abre en la fecha y filtro correspondientes
4. Click "Nueva Cita" → se abre el modal
5. Selecciona cliente, servicio, profesional
6. Elige fecha y hora disponible
7. Confirma → cita guardada → toast éxito → aparece en la agenda; se audita la escritura

### Journey 2: Reporte diario
1. Usuario clickea “Cobrado hoy”, “Ticket prom.”, una barra del gráfico o “Ver movimientos” en el dashboard
2. Reportes abre con la fecha del día operativo o seleccionado
3. Ve resumen: total citas, completadas, ingresos
4. Revisa gráficos por estado y por servicio
5. Exporta a PDF o Excel si necesita

### Journey 3: Backup & Restore
1. Usuario navega a Configuración → sección Datos
2. Click "Exportar Backup" → descarga `.ahabackup` con datos + avatares comprimidos
3. Click "Importar Backup" → selecciona archivo → confirma reemplazo
4. Todos los datos se reemplazan, avatares se restauran; import y export quedan auditados

### Journey 4: Auditoría
1. Un administrador entra a Auditoría desde el sidebar o Ctrl+K
2. Ve KPIs del día/período y eventos agrupados por fecha
3. Filtra por rango, empleado, entidad, acción o texto
4. Exporta CSV/JSON para revisión externa

## ✅ Testing Criteria

### Unitarios / capa de datos
- `node scripts/test-data.mjs` (SQLite nativo de Node 24)
- Esquema/migración v3, dinero en centavos, PK de configuración y caja, QR de un solo uso
- Auditoría automática, sanitización de campos sensibles, `sinAuto`, retención
- PIN PBKDF2, bloqueo tras 3 fallos, sesión, recuperación y reset de PIN

### E2E (Playwright)
- Login/onboarding por PIN, bloqueo y menú de usuario
- Flujo completo: registrar cliente → crear cita → marcar completada → cobrar
- Navegación contextual desde el dashboard (KPIs, alertas, cola, gráfico, calendario)
- Auditoría solo admin; no-admin redirigido a dashboard
- Modal de reembolso con motivo (sin diálogos nativos)
- Exportación e importación de `.ahabackup` con restauración de avatares
- Badges consistentes a 390 px y consola sin errores

## 📚 Librerías Adicionales
- CryptoJS → `assets/js/libs/crypto-js.js` (PBKDF2-SHA256 para PIN y frase de recuperación)
- Pako → `assets/js/libs/pako.js` (compresión)
- Chart.js v4 → `assets/js/libs/chart.js` (gráficos)
- QRCode → `assets/js/libs/qrcode.js` (QR de citas)
- JSZip v3.10.1 → `assets/js/libs/jszip.min.js` (Backup/Restore ZIP `.ahabackup`)
- Alpine.js 3.14 + DaisyUI 3.9 + Tailwind precompilado + Bootstrap Icons + Inter (self-hosted)

## 🧠 IA Jutia eliminada (2026-12)
Se borraron `core/ia.js`, `core/ia-kb.js`, `core/embeddings.js` y `modules/ia-jutia.js`. El dashboard calcula sus KPI con SQL en `modules/dashboard.js`. No reintroduzcas FlexSearch, ONNX ni `assets/models/`.

## ⚙️ Configuración (project.config.js)

```js
modulosActivos: ['dashboard', 'clientes', 'citas', 'servicios', 'profesionales', 'reportes', 'auditoria', 'configuracion', 'notificaciones']
db.tables: ['clientes', 'citas', 'servicios', 'profesionales', 'configuracion', 'notificaciones', 'historial', 'pagos', 'empleados', 'caja_dias', 'caja_participacion', 'auditoria']
```

## 🐛 Bugs Conocidos y Correcciones

### Bug 1: appShell is not defined
- **Causa**: `Alpine.data('appShell', ...)` se registraba en `alpine:init` pero Alpine.js iniciaba antes de que `core/app.js` se cargara.
- **Solución**: Definir `window.appShell = () => ({...})` como función global y cargar `core/app.js` ANTES de `alpine.js`.

### Bug 2: modules stuck on skeleton
- **Causa**: `const mod_dashboard = {...}` NO crea propiedad en `window`. Alpine buscaba `window['mod_dashboard']` y recibía `undefined`.
- **Solución**: Usar `window.mod_dashboard = {...}` en todos los módulos.

### Bug 3: FlexSearch.Document is not a constructor
- **Causa**: FlexSearch v0.6.30 no tiene `FlexSearch.Document`. API distinta a v0.7+.
- **Solución**: Usar `new FlexSearch({doc: {id: 'id', field: [...]}})`.

### Bug 4: Bootstrap Icons font 404
- **Causa**: bootstrap-icons.css referenciaba `./fonts/` pero los fonts están en `assets/fonts/`, no en `assets/css/fonts/`.
- **Solución**: Cambiar a `../fonts/` en el CSS.

### Bug 5: Modales transparentes (sin Tailwind utilities)
- **Causa**: DaisyUI v4 full.css NO incluye Tailwind utilities (flex, grid, p-4, etc.). La página se veía sin estilo.
- **Solución**: Usar DaisyUI v3 (compatible con Tailwind v2) + tailwind.min.css v2.2.19. Agregar estilos inline para `.modal { z-index: 100; }`.

### Bug 6: Botones sin función (reportes, configuración)
- **Causa**: Faltaban onclick handlers en botones de reportes (PDF/CSV) y referencia incorrecta sin `window.` en configuración.
- **Solución**: Agregar `window.mod_reportes.exportarPDF/CSV()` y `window.mod_configuracion.*`.

### Bug 7: Arbitrary values no soportados
- **Causa**: Clases como `bg-[hsl(...)]` y `min-w-[4rem]` requieren JIT de Tailwind, no soportado en CSS pre-compilado.
- **Solución**: Usar `bg-base-200`, `w-16` u otras clases estándar de DaisyUI/Tailwind.

### Bug 8: Modales CRUD faltantes
- **Causa**: Modales (modal-cliente, modal-cita, modal-servicio) no existían en el DOM. Faltaban funciones: guardar(), completar(), cancelar(), eliminar(), buscar(), marcarLeida().
- **Solución**: Cada módulo incluye su propio `<dialog>` DaisyUI con formulario dentro del render(), y todas las funciones CRUD implementadas.

### Bug 9: Alpine directives en x-html no funcionan
- **Causa**: `x-text`, `x-model`, `@click` en HTML inyectado via `x-html` no pueden acceder a variables locales del render().
- **Solución**: Usar `onclick`/`oninput`/`onchange` estándar en lugar de Alpine directives en el contenido de módulos.

### Bug 10: reportes.js coma faltante
- **Causa**: Faltaba una coma tras el cierre de `render()` en reportes.js causando error de sintaxis.
- **Solución**: Añadir la coma faltante.

### Bug 11: clientes.js null guard en nuevoCliente()
- **Causa**: `document.querySelectorAll('#cliente-nombre, ...')` retornaba null cuando el DOM del modal no estaba renderizado.
- **Solución**: Añadir optional chaining (`?.`) en todas las referencias al DOM del modal.

### Bug 12: Dashboard quick actions sin vínculo
- **Causa**: Botones de acciones rápidas en Dashboard no navegaban al módulo correspondiente ni abrían el modal.
- **Solución**: Crear flag global `window.accionPendiente` + hook `postRender()` en cada módulo receptor.

### Bug 13: Dashboard y Reportes sin gráficos ApexCharts
- **Causa**: No existía mecanismo para inicializar ApexCharts tras el render del HTML.
- **Solución**: Implementar hook `postRender()` llamado desde `app.cargarModulo()` tras render + $nextTick.

### Bug 14: IA Jutia sin búsqueda
- **Causa**: FlexSearch v0.6 devuelve documentos completos en `search()`, no `[{field, result: [ids]}]` como en v0.7+.
- **Solución**: `buscar()` retorna array de documentos directamente.

### Bug 15: Temas DaisyUI no funcionaban
- **Causa**: Reglas CSS en `:root` sobrescribían las variables del tema DaisyUI.
- **Solución**: Cambiar selectores a `[data-theme="light"]` para que no compitan con otros temas.

### Bug 16: ApexCharts → Chart.js & NaN errors
- **Causa**: ApexChasts (~320KB) fallaba con NaN cuando containers no tenían dimensiones visibles. Chart.js (~206KB) es más pequeño pero necesita `<canvas>` explícito.
- **Solución**: Migrar a Chart.js v4 UMD. Usar `<canvas>` explícito en template. Pasar canvas a `new Chart(canvas, {...})`. Doble rAF delay en postRender. Verificar `el.isConnected && el.offsetWidth > 0` antes de renderizar.

### Bug 17: Sidebar footer solapaba navegación
- **Causa**: Footer con `position: absolute` se superponía al último item del nav.
- **Solución**: Layout `flex-col` con nav `flex-1 overflow-y-auto pb-16` y footer `shrink-0`.

### Bug 18: Dashboard congelado en skeleton al cargar
- **Causa**: Alpine `init()` ejecuta `cargarModulo('dashboard')` cuando alpine.js carga (antes que modules/*.js). `window.mod_dashboard` es `undefined`, el render se omite, el skeleton queda permanentemente.
- **Solución**: `cargarModulo()` espera con `requestAnimationFrame` poll loop hasta que `window[modName].render` esté disponible.

### Bug 19: "Unsafe attempt to load URL" warning en file://
- **Causa**: Chrome trata `file://` URLs como "unique origins". Cualquier intento de acceso cross-origin (Dexie, fuentes, etc.) genera advertencia en consola.
- **Solución**: Es inocuo para apps offline. Ignorar.

### Bug 20: QA de Base de Conocimiento no respondía preguntas (chunks 2+ no indexados)
- **Causa**: `db.chunks_ia.bulkAdd(rows)` sin opciones devuelve un **número** (la última key generada) cuando hay varias filas, NO un array de keys. Solo el primer row recibía id; el resto entraban a FlexSearch sin id válido y no se indexaban. Solo respondían secciones del chunk 1 (ej. política de cancelación); fallaban promociones, precios, pagos, reembolsos.
- **Solución**: `db.chunks_ia.bulkAdd(rows, { allKeys: true })` — Dexie devuelve siempre el array completo de keys. Verificado: 9/9 preguntas responden; reconstrucción manual del índice con ids reales de Dexie indexaba todo.
- **Bonus**: `_initWeb()` limpia chunks huérfanos (docId sin documento existente).

### Bug 21: Día seleccionado en calendario de citas no se resaltaba
- **Causa**: `seleccionarDia()` solo actualizaba `#lista-citas`; el calendario `#calendario-dias` no se regeneraba, así que el resaltado visual del día no cambiaba (sensación de app "pegada").
- **Solución**: `seleccionarDia()` ahora regenera `#calendario-dias` + título vía `_generarCalendario()` antes de pintar la lista. Verificado en vista semana y mes.

### Bug 22: F5/reload siempre volvía al Dashboard
- **Causa**: `appShell.init()` llamaba `cargarModulo('dashboard')` fijo; el módulo activo no se persistía.
- **Solución**: `app.navegar()` guarda el módulo en localStorage (`aha_ultimo_modulo`); `init()` restaura con `this.modulo = ultimo` ANTES de `cargarModulo()` para que el sidebar coincida con el contenido. Fallback a `dashboard` si el valor no está en `modulosActivos`.

### Bug 23: Botones redundantes "Seleccionar archivo" + "Cargar documento" en Base de Conocimiento
- **Causa**: El `<input type="file">` nativo mostraba su propio botón "Seleccionar archivo" y además existía un botón "Cargar documento" que disparaba el mismo flujo.
- **Solución**: Input oculto (`display:none`) + botón único estilizado que abre el file picker: `document.getElementById('jutia-doc-file').click()`.

### Bug 24: Búsqueda Inteligente no encontraba datos nuevos/creados
- **Causa**: `core/ia.js` construía el índice FlexSearch UNA sola vez (`_cacheado` global = true) y nunca reindexaba al crear/editar/eliminar clientes, citas, servicios o profesionales. Reproducido: cliente nuevo no aparecía en búsqueda hasta llamar `indexarTodo(true)` manualmente.
- **Solución**: `reindexarEntidad(tabla)` recrea el índice de la entidad afectada; `core/ia.js` se suscribe a `modulo-refresh` (CustomEvent con detail = tabla) que emiten todos los módulos tras guardar/eliminar. `_cacheado*` pasa a ser por-entidad. Verificado: cliente nuevo aparece sin recargar.

### Bug 25: Búsqueda Inteligente no incluía documentos de la Base de Conocimiento
- **Causa**: `buscar()` del módulo solo consultaba `iaJutia.buscar()` (BD de la app); `iaKb.buscar()` existía pero no estaba integrado en la caja de búsqueda — solo en el chat QA.
- **Solución**: `_ejecutarBusqueda()` ahora es async y combina BD + `iaKb.buscar(query, 4)`; resultados tipo documento se renderizan como tarjeta con badge "Documento" + snippet; click → `preguntarDesdeBusqueda(query)` lanza la consulta en el chat.

### Bug 26: Respuesta de IA en chat se cortaba al inicio del pasaje
- **Causa**: `responder()` usaba `r.snippet` (recortado por `_snippet()` con radio fijo de 90 chars centrado en el match). Si el término clave aparecía a mitad/final del chunk (chunks de 600 chars), el snippet empezaba con `…` a mitad de oración, perdiendo el título de sección y el contexto previo.
- **Solución**: `responder()` usa el chunk COMPLETO (`r.texto`) en lugar del snippet — nunca corta el inicio. Además `buscar()` (web) ahora rankea chunks por nº de términos de la query coincidentes (Map contador + sort desc) para que `top[0]` sea el pasaje más relevante. Los snippets recortados se conservan solo para tarjetas de la Búsqueda Inteligente (donde la concisión es deseable). Verificado con tests de lógica en Node (6/6).

### Bug 27: Chat respondía preguntas de datos con contenido de documentos
- **Causa**: `preguntar()` siempre llamaba `iaKb.responder()` (solo documentos); "Total Clientes" matcheaba el chunk de promociones por la palabra "clientes" → falso positivo.
- **Solución**: nuevo `responderChat()` con router de intención por keywords (`_clasificarIntencion()`): datos de la app → `responderDatos()` (totales, citas hoy, ingresos, próximas citas, categorías, más visitas, predicción ocupación, ingresos por profesional, comparativa semanal); documentos → QA sin cambios; ambiguo → compara ambos con regla uniforme (respuesta no vacía y sin prefijo "No encontré"). Verificado con test de lógica integrado en Node (6/6).

### Bug 28: Embeddings ONNX disponibles solo en HTTP/APK (no file://)
- **Causa**: el RAG semántico (`core/embeddings.js`) carga el modelo ONNX por XHR y ORT hace `import()` ESM eager del `.mjs` del WASM; en web `file://` (origin null) Chrome bloquea ambos → `_initSession()` lanza error.
- **Solución**: `iaKb.init()` lanza embeddings en background (`_initEmbeddingsBg()`, setTimeout) y `buscar()`/`responder()` hacen **fallback a FlexSearch keyword** cuando `embeddings.isReady()` es falso (`_metodo: 'keyword'`). En HTTP (localhost/server) y Capacitor APK las embeddings SÍ funcionan. No es un bug de código sino una limitación del sandbox `file://`; la app nunca se rompe, solo degrada la búsqueda a léxica.

### Bug 29: Chat de datos no respondía consultas por nombre de cliente ("citas de maria")
- **Causa**: en `responderDatos()`, la búsqueda de cliente por nombre solo se disparaba si la query traía "próximas". "citas de maria" / "maria" caían al final vacío → "No encontré información". Además "cuantas citas tiene maria" era capturada por el bloque Totales (devolvía el total global en vez del del cliente) y el caso "sin próximas" empezaba con "No encontré", haciendo que el router cayera a documentos con un resultado irrelevante.
- **Solución**: helper `_encontrarClientePorNombre(q)` (match por nombre completo normalizado o primer nombre, len>2) reutilizado en los branches; el bloque "Citas de un cliente por nombre" se movió ANTES de Totales para priorizar la consulta específica; el mensaje "sin próximas" ya no usa el prefijo "No encontré". Verificado en navegador real (HTTP con embeddings semánticos activos, DIM 384).

### Bug 30: Badges de estado invisibles en APK (bg-success/10 no existe)
- **Causa**: `bg-success/10`, `bg-error/10`, `bg-warning/10` son clases de Tailwind v3+ (opacity modifiers) que no existen en el CSS precompilado de DaisyUI v3 / Tailwind v2. Los badges solo mostraban texto coloreado sin fondo. Afectaba: dashboard.js, citas.js, reportes.js, profesionales.js, ia-jutia.js.
- **Solución**: Definir clases CSS custom en `<style>` de index.html: `.badge-ok` (bg #D1FAE5, color #065F46), `.badge-err` (bg #FEE2E2, color #991B1B), `.badge-warn` (bg #FEF3C7, color #92400E), `.badge-info` (bg #DBEAFE, color #1E40AF), `.badge-muted` (bg #F3F4F6, color #9CA3AF). Reemplazar todas las instancias en los 5 módulos.

## 📦 Pre-requisitos y Checklist
- [x] Navegador moderno (Chrome/Edge/Firefox)
- [x] curl disponible (Win10+ incluye)
- [x] Estructura de directorios creada
- [x] `project.config.js` configurado
- [x] Archivos core generados
- [x] Módulos generados
- [x] Librerías descargadas (10/10)
- [x] Bugs conocidos corregidos (30 bugs)
- [x] Dashboard: stats, citas hoy, acciones rápidas, chart Chart.js, próximas citas dinámicas
- [x] Clientes: CRUD completo, búsqueda, detalle con historial
- [x] Citas: calendario semanal/mensual con toggle, modal con selects, completar/cancelar, dots por día
- [x] Servicios: agrupado por categoría, CRUD completo
- [x] Profesionales: CRUD completo
- [x] Reportes: 3 stats, 2 charts (Chart.js doughnut + bar), Excel (XLS HTML), PDF, avatares embebidos
- [x] Configuración: formulario, 4 temas, export/clear datos
- [x] Notificaciones: lista, marcar leída/todas
- [x] IA Jutia Full: FlexSearch búsqueda, estadísticas, predicción, Base de Conocimiento (TXT/MD/DOCX/PDF → chunks → QA con fuentes), chat con historial persistente, **RAG semántico (embeddings ONNX MiniLM + cosine, fallback keyword)**
- [x] IA Jutia Smarter Search: reindexación automática (modulo-refresh), búsqueda combinada BD + documentos, typos (threshold/resolution), acentos (campos Norm), ranking ponderado, QA consolidado top-3
- [x] Seed data: 10 clientes (7 con avatares), 10 servicios, 3 profesionales, 32 citas (14 días), 12 notis, stats calculados
- [x] Avatares: upload en formulario, fotos en assets/avatars/, helper avatarHtml(), rendering en 6 ubicaciones
- [x] Skeleton loading en todos los módulos (8 templates)
- [x] UI Mobile redesign: badges con fondo real, header con logo+brand, KPI hero, calendario cards, quick-actions grid 3 cols, paleta Ciruela & Cobre, CSS classes (.badge-*, .kpi-*, .qa-card-*, .cal-*, .app-header-*)
- [x] Abrir `index.html` en navegador
- [x] Backup/Restore: .ahabackup ZIP con datos + avatares (JSZip)
- [x] PDF: avatares visibles como columna en reportes
- [x] Excel: avatares embebidos como base64 Data URIs

## ?? Aplicaci�n M�vil (Capacitor APK)

### Stack m�vil
- Wrapper **Capacitor 7.6.8** en mobile/ (package.json, capacitor.config.ts, android/) — appId com.ahacitas.app, webDir www
- mobile/www/ es staging generado por scripts/build-web.mjs (NO se commitea)
- Template Java (MainActivity.java), NO Kotlin
- minSdk 23 / targetSdk 35 / compileSdk 35 (variables.gradle); **JDK 21 obligatorio** (Capacitor 7.x compila source 21)
- ndroid:allowBackup="false" por privacidad de datos de pacientes

### Build web a APK
1. 
ode scripts/build-web.mjs — copia app a mobile/www; con AHA_PROD=1 inyecta ha-prod.js (window.AHA_DISABLE_DEMO_SEED=true → arranque vacío sin seed demo)
2. 
px cap sync android — sincroniza www a android/app/src/main/assets/public
3. ./gradlew assembleRelease (en mobile/android) — firma desde env vars si existen

### Firma y versión (build.gradle)
- signingConfigs.release: se arma desde KEYSTORE_BASE64 (base64 del .jks), KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD (env vars de CI)
- ersionCode = BUILD_VERSION_CODE, ersionName = BUILD_VERSION_NAME (env); fallback 1 / "1.0.0"
- Sin env vars → release queda sin firmar (inofensivo, pp-release-unsigned.apk)

### Exportaciones nativas (core/platform.js)
- esNativo() — true si window.Capacitor.isNativePlatform()
- exportarArchivo(blob, nombre, mime):
  - **APK**: Web Share API (
avigator.share con File) — share sheet Android (WhatsApp/Drive/guardar/imprimir). AbortError = usuario canceló → no-op true. Sin plugins Capacitor.
  - **Web**: Blob download clásico (<a download>)
- Backup (.ahabackup), PDF (imprime en ventana) y Excel (.xls) usan exportarArchivo

### Impresión nativa (bridge Java)
- AhaNativeBridge.imprimirHtml(html) en MainActivity.java — crea WebView invisible, renderiza HTML y lanza PrintManager (diálogo imprimir Android)
- Firma onWrite usa PageRange[] (android.print.PageRange), NO ImageFormat (error clásico de compilación)
- Invocado desde JS: window.AhaNative?.imprimirHtml(html) si existe

### Iconos y status bar
- `assets/img/icono-calendario.svg` — SVG canónico del icono (Calendario + destello, Ciruela & Cobre)
- `scripts/generar-icono.mjs` — genera iconos/splash Ciruela & Cobre: PNG 1024 y splash 2732 en `mobile/assets/`, mipmaps y splash Android por densidad, `desktop/src-tauri/icons/icon.ico` multirresolución
- Android adaptativo: `drawable/ic_launcher_background.xml` (gradiente ciruela), `drawable/ic_launcher_foreground.xml` (calendario+destello en zona segura 66dp, también en drawable-v24) y `drawable/ic_launcher_monochrome.xml` referenciada desde `mipmap-anydpi-v33/`
- Status bar: `android:statusBarColor` ciruela oscuro (#481C3B) en `values/colors.xml`/`styles.xml`; bottom-nav y FAB con safe-area (env(safe-area-inset-bottom, 8px))

### CI (GitHub Actions)
- .github/workflows/build-apk.yml — workflow_dispatch (include_demo 0/1, version_name) + push de tags *:
  1. build-web: 
pm ci → AHA_PROD=1 node scripts/build-web.mjs (o demo si include_demo=1) → artefacto www
  2. android: descarga www → setup-java 21 → 
px cap sync android → ./gradlew assembleRelease con secrets → artefacto ha-citas-apk/app-release.apk → release en GitHub si tag *
- .github/workflows/generate-keystore.yml — bootstrap único: genera release.jks + credenciales.txt + keystore.b64, sube artefacto privado
- Secrets requeridos: ANDROID_KEYSTORE_BASE64, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD
- Artefactos locales en _release/ (ignorada por git): release.jks, keystore.b64, credenciales.txt, APK firmado (ej. aha-citas-1.0.0.apk)
- **Gotchas CI**: chmod +x gradlew (wrapper de Windows pierde bit ejecución en Linux); JDK 21 no 17

### Estado
- [x] Build web a www (scripts/build-web.mjs + AHA_PROD)
- [x] Wrapper Capacitor (mobile/, cap add android)
- [x] exportarArchivo/esNativo en core/platform.js
- [x] Backup/PDF/Excel nativos (share sheet en APK)
- [x] Bridge AhaNative.imprimirHtml (Java)
- [x] AHA_DISABLE_DEMO_SEED (arranque vacío en prod)
- [x] Icono/splash Ciruela & Cobre (Calendario + destello) + status bar
- [x] Safe areas (bottom-nav/FAB)
- [x] Firma release + versión parametrizable (build.gradle)
- [x] CI build-apk.yml + generate-keystore.yml (build firmado verificado)

## 🔄 Actualización 2026-12: SQLite, auth con PIN, auditoría y dashboard clickeable

> Las secciones anteriores sobre Dexie, IndexedDB, IA Jutia y cifrado por campo son históricas. El estado vigente es el siguiente.

### Datos y migraciones
- **SQLite** como fuente única (`core/data/`): `schema.js` (esquema v3), `drivers.js` (Capacitor/Tauri), `driver-dev.js` (HTTP local), `db.js` (`window.dbSql`) y `periodo.js` (`window.AHA_PERIODO`).
- `core/db.js` es un shim que conserva la API: `dbLocal.getAll/get/where/first` para leer y `db[tabla].put/add/update/delete/clear/bulkAdd` para escribir.
- **Dinero**: centavos INTEGER en SQLite, pesos en JS (`AHA_SCHEMA.tablas[t].dinero`). **Fechas**: `fecha`/`hora` TEXT e instantes epoch ms INTEGER.
- **Migración v2**: `ALTER TABLE citas ADD COLUMN qrCodigo TEXT`. **v3**: tablas `empleados`, `caja_dias`, `caja_participacion`, `auditoria`; defaults `seguridad.sesionMinutos=30`, `seguridad.intentosMax=3`, `seguridad.bloqueoMinutos=5`, `auditoria.retenerDias=180`.
- `.exe` usa SQLCipher. En APK la base queda en almacenamiento privado. En navegador suelto se usa `_dev/aha_citas.db` solo para pruebas.
- **Limpiar Datos** (Configuración → Datos): borra `pagos`, `caja_participacion`, `caja_dias`, `citas`, `clientes`, `servicios`, `profesionales`, `notificaciones`, `historial` y `configuracion`; conserva `empleados` y `auditoria`. Fija `seed_done=false` y registra `datos.limpiar` con la lista de tablas. Los pagos con `citaId=null` (anticipos) también se eliminan; antes quedaban y el dashboard seguía mostrando “Cobrado hoy”.

### Acceso de empleados (`core/auth.js`)
- `window.AHA_AUTH` inicia overlay de login al arrancar; `AHA_LISTO` se resuelve cuando hay sesión activa.
- **Primer arranque**: sin empleados, exige crear 2 administradores y frase de recuperación (20+ caracteres); muestra la frase una vez y luego permite entrar.
- **PIN**: 4 dígitos, `PBKDF2-SHA256` con 10 000 iteraciones y salt de 16 bytes. `resetPin()` y `desbloquear()` recalculan/limpian estado.
- **Bloqueo**: al alcanzar `seguridad.intentosMax` se guarda `bloqueadoHasta = ahora + bloqueoMinutos` y se registra `auth.bloqueo`. `iniciarSesion()` rechaza durante el bloqueo.
- **Sesión**: `window.AHA_SESION = { id, nombre, rol }`, actividad rastreada con `pointerdown`, `keydown`, `touchstart` y `wheel`; `_revisarInactividad()` bloquea al cumplir `sesionMinutos` y registra `auth.expiro`.
- **Recuperación**: frase de recuperación (hash guardado) permite restablecer el PIN de una cuenta administradora; los fallos se auditan como `auth.recuperacion_fallida`.
- **CRUD de empleados**: Configuración → Seguridad y usuarios (solo admin). Crear/editar activa/rol, resetear PIN y desbloquear. Se registran `empleados.guardar`, `empleado.actualizar`, `empleado.reset_pin`, `empleado.desbloquear`.
- **Demo** (solo con seed): Ana García/`1234` (admin), Luis Pérez/`5678` (admin), Sofía Ramírez/`2468` (empleado). Frase demo: `AHA Citas demo recuperacion 2026`.

### Auditoría (`core/auditoria.js`, `modules/auditoria.js`)
- **Automática**: hook en `core/data/db.js` sobre `put/update/del/clear`. Registra acción derivada (`tabla.guardar/actualizar/eliminar/limpiar`), entidad, id y resumen de campos. Excluye la tabla `auditoria`.
- **Semántica**: `AHA_AUDIT.registrar({ accion, entidad, entidadId, detalle })`. Eventos clave: `auth.login`, `auth.logout`, `auth.expiro`, `auth.fallo`, `auth.bloqueo`, `auth.setup_inicial`, `auth.recuperar`, `caja.abrir/cerrar/reabrir`, `citas.completar`, `pagos.reembolso`, `backup.exportar/importar`, `datos.limpiar`, `datos.recargar_demo`.
- **Sanitización**: se eliminan claves `pin`, `pinHash`, `pinSalt`, `password`, `token`, `frase`, `secreto` en cualquier profundidad del detalle.
- **Control**: `AHA_AUDIT.sinAuto(async () => { ... })` para seeds e importaciones; `AHA_AUDIT.conEvento()` para agrupar operación + evento; `purgarAntiguos()` aplica retención de `auditoria.retenerDias` y se ejecuta al arrancar.
- **Módulo**: solo admin. KPIs (eventos hoy, fallos de PIN hoy, eventos del período, último evento), filtros por rango/empleado/entidad/acción/texto, paginación de 25, export CSV/JSON. `appRouter.navegar()` redirige a dashboard si un no-admin pide `auditoria`.

### Navegación contextual y UX
- `navegarA(modulo, params)` → evento `navegar-a` → `app.navegar()` guarda `window.AHA_NAV`. El módulo destino llama `consumirNavParams()` al inicio de `render()` y consume los parámetros una sola vez.
- **Dashboard clickeable**: KPI “Cobrado hoy” → Reportes de hoy; “Por cobrar” → Agenda de hoy con filtro `por_cobrar`; “Citas hoy” → Agenda de hoy; “Ticket prom.” → Reportes; alertas → Agenda con filtro (`pendientes`, `qr_vencido`, `sin_cobrar`); fila de cola → Agenda con `citaId` (resalta `.is-target` y hace scroll); “Ver movimientos” → Reportes del día; barra del Chart.js → Reportes de esa fecha; celdas del mini calendario → Agenda de esa fecha.
- **Badges**: base `.badge-ds` + variantes de color; helpers `_badgeEstado()`, `_badgeHtml()`, `_etiquetaEstado()`, `_badgeClase()` en `core/ui.js`. Aplicados en dashboard, citas, reportes, profesionales, configuración y auditoría.
- **Reembolsos**: modal `danger` con campo motivo opcional (`confirmarPersonalizado`) y auditoría `pagos.reembolso`. Sin diálogos nativos `confirm()`/`alert()`/`prompt()`.
- **Command palette**: incluye Auditoría (solo admin) y acciones Nueva cita, Reporte de hoy y Ver auditoría.
- **Backup**: incluye todas las tablas, registra `backup.exportar`/`backup.importar`, importa dentro de `sinAuto` y tolera backups antiguos sin las tablas nuevas.

## 🔧 Actualización v1.0.1: driver Capacitor SQLite y marca

### Bug 31: `Error al cargar <mod>` en todos los módulos del APK
- **Causa**: `core/data/drivers.js` (driver `capacitor`) llamaba a `plugin.isConnection()` sobre `window.Capacitor.registerPlugin('SQLite')`, método que solo existe en la clase `SQLiteConnection` del SDK JS, **no en el plugin nativo** `@capacitor-community/sqlite` v7. `dbSql.abrir()` lanzaba `TypeError: plugin.isConnection is not a function`, `appRouter.init()` fallaba antes del login y `app.cargarModulo()` pintaba `Error al cargar <mod>` en cada módulo.
- **Segundo defecto**: `execMultiple()` pasaba `statements` como array a `execute()`, pero el `@PluginMethod execute` nativo lee `call.getString("statements")` (un único string con sentencias separadas por `;`). La inicialización y migraciones habrían fallado aun corrigiendo `isConnection()`.
- **Solución**: `createConnection()` con captura de `"already exists"` (reabertura), `isDBOpen()` + `open()` cuando corresponda, `execute({ statements: 'PRAGMA foreign_keys = ON;' })`, y `execMultiple()` ejecutando cada sentencia como string terminado en `;`.
- **Regresión**: sección `[14]` de `scripts/test-data.mjs` simula el contrato estricto del plugin nativo (`createConnection`, `open`, `isDBOpen`, `execute` con string, `run`, `query`) y ejecuta `dbSql.abrir()`, migración v3, inserción/lectura, reabertura y `appRouter.init()` completo (seed, login, purga).

### Versión y marca
- `PROJECT_CONFIG.version = 1.0.1`, sincronizada en `mobile/package.json`, `desktop/package.json`, `tauri.conf.json`, `Cargo.toml`, defaults de `build.gradle` y workflows.
- Configuración → “Acerca de” muestra `AHA Citas v${PROJECT_CONFIG.version}` (dinámico, sin texto hardcodeado).
- Footer de la app (`index.html`: `.sidebar-footer` y `.app-footer` móvil) y pie de reportes exportados: `© Copyright GDAIS Santiago de Cuba`.
- `landing/index.html`: HTML monolítico comercial sin dependencias externas (capturas base64, SVG inline), bloques `<!-- EDITAR -->` para precio/WhatsApp/correo, galería ampliable y 3 QRs a GitHub Releases: `app-release.apk`, `aha-citas.exe` y `AHA.Citas_1.0.1_x64-setup.exe`. Verificado en Playwright: 1 petición (propio archivo), 0 errores de consola, sin desbordamiento a 390 px.
- `build-apk.yml` publica en Releases al pushear tag `v*`; `v1.0.1` publica el APK corregido conservando `applicationId com.ahacitas.app` y la ruta de la base, por lo que actualizar no borra datos.

### Verificación vigente
- `node scripts/test-data.mjs` → cubre esquema v3, dinero, PK, QR, auditoría (auto/sanitización/sinAuto/purga), empleados (PBKDF2, bloqueo, sesión, recuperación), actualización sin pérdida ([13]) y contrato nativo Capacitor v7 ([14]); espera `TODO OK`.
- `node --check` sobre los JS afectados.
- `node scripts/build-web.mjs` → `mobile/www`; `node scripts/build-desktop.mjs` → `desktop/ui`.
- Playwright sobre `http://localhost:8899`: login PIN, onboarding, menú de usuario, módulos admin/no-admin, navegación contextual, modal de reembolso, badges a 390 px y consola sin errores.

### Checklist actualizado
- [x] SQLite reemplaza Dexie (APK Capacitor y `.exe` Tauri SQLCipher)
- [x] Citas, pagos, caja del día y reembolso auditado
- [x] Login con PIN, bloqueo por intentos, sesión inactiva, recuperación y onboarding
- [x] CRUD de empleados y sección Seguridad en Configuración
- [x] Auditoría automática + eventos semánticos + módulo con filtros y export
- [x] Dashboard clickeable con navegación contextual a Agenda y Reportes
- [x] Badges `.badge-ds` y modal de reembolso con motivo (sin alertas nativas)
- [x] Backup con tablas nuevas y auditoría
- [x] `test-data.mjs` ampliado, builds web/desktop y Playwright verificados
- [x] Driver Capacitor SQLite v7 corregido (`isConnection`/`execute`) y verificado contra contrato nativo
- [x] Versión dinámica `PROJECT_CONFIG.version` y copyright `© Copyright GDAIS Santiago de Cuba`
- [x] Landing monolítica `landing/index.html` con QR a GitHub Releases
- [ ] APK/`.exe` reales: impresión térmica, lector USB y descarga PNG en Tauri WebView2 sin verificar en dispositivo

## v1.0.2: diagnóstico de error en módulos
- `core/app.js` muestra el mensaje real, pila y entorno (versión, driver, esquema, nativo) cuando falla `cargarModulo()`.
- Versión 1.0.2 sincronizada; landing apunta al instalador `AHA.Citas_1.0.2_x64-setup.exe`.

## v1.0.3: plugins nativos Capacitor sin registerPlugin
- El bridge nativo de Capacitor 7 inyecta `window.Capacitor.Plugins` (`CapacitorSQLite`, `App`, `StatusBar`, `Haptics`, `LocalNotifications`) y no expone `registerPlugin`. `core/data/drivers.js` y `core/native.js` buscan primero en `Plugins` y usan `registerPlugin` solo como respaldo.
- `scripts/test-data.mjs` [14] simula la forma real del bridge (solo `Plugins`), sin `registerPlugin`.

## v1.0.4: fix guardado de citas (centavos) y adecuaciones UI
- Incluye el fix de `core/data/db.js` (`*Centavos` al escribir/leer), alta de cliente desde Nueva Cita con `#modal-cliente` global, Caja del día arriba en dashboard, mini-guía inicial, rango del calendario sin solape, marca única `#aha-mark`, margen del sidebar y modales ajustados al teclado.
- Versión 1.0.4 sincronizada en `project.config.js`, mobile/desktop/Tauri/Cargo/Gradle, workflows y landing (`AHA.Citas_1.0.4_x64-setup.exe`).
- Tag `v1.0.4` dispara Build APK y Build Desktop .exe con los cambios posteriores a v1.0.3.

## v1.0.5: caja obligatoria, QR reprogramable y pase compartible
- Versión 1.0.5 sincronizada en `project.config.js`, mobile/desktop/Tauri/Cargo/Gradle, workflows y landing (`AHA.Citas_1.0.5_x64-setup.exe`).
- Tag `v1.0.5` dispara Build APK (`app-release.apk`) y Build Desktop `.exe` (`aha-citas.exe` + instalador NSIS).
- **Caja obligatoria**: `window.AHA_CAJA.exigir()` bloquea acciones operativas de citas sin caja abierta y lleva al dashboard; `Caja del día` es el primer bloque del dashboard.
- **Reprogramar cita**: `AHA_QR.reprogramar(citaId, fecha, hora)` cambia fecha/hora y emite QR nuevo (token/código y vencimiento desde la nueva fecha/hora) para citas pendientes o confirmadas. Deshacer restaura cita y QR anteriores.
- **Pase compartible**: `AHA_QR.paseDataUrl` genera PNG con QR, cliente, servicio, fecha/hora, código y vencimiento; `AHA_QR.compartirPase` lo comparte junto con `mensajePase`. Android usa `AhaNativeBridge.compartir` (`ACTION_SEND` + `FileProvider`); navegador usa Web Share y, como respaldo, descarga PNG + portapapeles.
- **Verificación**: `scripts/test-data.mjs` [16] cubre `AHA_CAJA`, `AHA_QR.reprogramar`/deshacer, mensaje del pase y contrato del bridge; Playwright/Chrome verificó bloqueo, reprogramación con deshacer y descarga/respaldo del pase.
