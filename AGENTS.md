# AHA Citas — AGENTS.md

App de agenda **offline-first** para spas/clínicas/barberías. Targets: **APK Android** (Capacitor) y **`.exe` Windows** (Tauri 2 + SQLCipher). Sin backend, sin nube y sin versión web publicada. Stack: Alpine 3.14 + DaisyUI 3.9 + SQLite + CryptoJS (PBKDF2 para PIN) + Chart.js 4.

## Reglas críticas (no negociables)
- **Sin ES modules / `type="module"`**: todo son scripts globales planos. Los módulos se exponen como `window.mod_*` (NO `const mod_*`); los handlers inline usan `window.prefix` (`window.mod_clientes.guardar()`).
- **Orden de scripts estricto** (fuente de verdad = `index.html`, nunca reordenes ni uses `defer`/`async`): libs (CryptoJS → Pako → Chart.js → QRCode → JSZip) → `project.config.js` → `core/data/schema.js` → `core/data/drivers.js` → `core/data/driver-dev.js` → `core/data/db.js` → `core/data/periodo.js` → `core/db.js` → `core/auditoria.js` → `core/auth.js` → `core/app.js` → `core/ui.js` → `core/platform.js` → `core/qr.js` → `core/ticket.js` → `core/command-palette.js` → `core/backup.js` → `core/native.js` → `alpine.js` → `modules/*` → `admin/index.js`.
- **Fuente única de datos: SQLite**. Lecturas vía `dbLocal` (`getAll/get/where/first`), escrituras vía `db[tabla]` (`put/add/update/delete/clear/bulkAdd`). No agregues Dexie ni otra base.
- **`db[tabla].bulkAdd(rows, { allKeys: true })` SIEMPRE** que necesites los ids generados; sin `{allKeys:true}` devuelve el número de filas.
- **DaisyUI v3 (NO v4/v5)** — v4+ no incluye utilidades Tailwind. CSS precompilado: **sin arbitrary values** (`bg-[hsl(...)]`, `min-w-[4rem]` no funcionan); usa clases estándar. **Sin opacity modifiers** (`bg-success/10`, `text-error/80` no existen) — usa las clases del sistema (`.badge-ds`, `.badge-ok`, `.badge-err`, `.badge-warn`, `.badge-info`, `.badge-muted`).
- **Alpine**: shell con `window.appShell = () => ({...})` (NO `Alpine.data`). Las directivas Alpine (`x-text`, `@click`, `x-model`) NO funcionan en contenido inyectado vía `x-html` → usa `onclick`/`oninput`/`onchange` estándar.
- **Chart.js v4**: container con `style="height:260px"` + `maintainAspectRatio:false`; destruir la instancia anterior (`this._chart.destroy()`) antes de recrear; `<canvas>` explícito en el template.
- **Auth**: PIN de 4 dígitos con PBKDF2-SHA256 + salt por empleado. Nunca guardes el PIN en claro ni lo escribas en auditoría, logs o backups. La sesión vive en memoria (`window.AHA_SESION`) y expira por inactividad.
- **Auditoría**: toda escritura pasa por `AHA_AUDIT`; usa `sinAuto()` para seeds/importaciones y `registrar()` para eventos semánticos. Nunca audites `pinHash`, `pinSalt`, contraseñas, tokens ni frases de recuperación.
- **Driver Capacitor SQLite v7**: en el APK, `window.Capacitor` lo inyecta el bridge nativo con `window.Capacitor.Plugins.CapacitorSQLite` (nombre real `@CapacitorPlugin(name = "CapacitorSQLite")`); **no** existe `window.Capacitor.registerPlugin` salvo que se cargue `@capacitor/core` como módulo (esta app no usa bundler). Usa `_capacitorPlugin(nombre)`: `Plugins[nombre]` primero y `registerPlugin` como respaldo. El plugin es `@capacitor-community/sqlite` v7, **NO** la clase `SQLiteConnection`. No llames `isConnection()` (no existe). La conexión se registra con `createConnection()` (capturar `"already exists"` al reabrir) y se comprueba con `isDBOpen()`/`open()`. `execute()` exige `statements` como **string** con `;`, nunca un array; `run()`/`query()` devuelven `{ changes }` / `{ values }`. Romper este contrato hace fallar `dbSql.abrir()` y cada módulo muestra `Error al cargar <mod>`.
- **APK**: JDK **21** (no 17). En CI/Linux `chmod +x ./gradlew` (el wrapper de Windows pierde el bit). Firma desde secrets (`ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`). `build-apk.yml` publica en Releases **solo al pushear un tag `v*`** desde el commit deseado; `workflow_dispatch` solo genera artefacto.
- **Commits**: solo con petición explícita. **NO commitear binarios grandes** (gitignored: `assets/models/`, `ort-wasm-simd-threaded.*`); se reproducen con `scripts/descargar-libs.ps1`.

## Estructura
- `index.html` — entry point; el orden de `<script>` es la fuente de verdad. El bloque `<style>` contiene todas las clases del sistema (badges, KPI, dashboard, calendario, auth, header, modales, empty states, skeletons, reduced-motion).
- `core/data/` — `schema.js` (DDL, índices, migraciones, defaults), `drivers.js` (Capacitor/Tauri), `driver-dev.js` (HTTP local para pruebas), `db.js` (`window.dbSql`), `periodo.js` (día operativo).
- `core/db.js` — shim compatible con la API anterior: `dbLocal` (lecturas) y `db[tabla]` (escrituras) sobre SQLite.
- `core/auth.js` — `window.AHA_AUTH`: login por empleado + PIN, onboarding, recuperación, bloqueo, sesión y menú de usuario.
- `core/auditoria.js` — `window.AHA_AUDIT`: `registrar()`, `_registrarSeguro()`, `sinAuto()`, `purgarAntiguos()`; hook automático en `core/data/db.js`.
- `core/app.js` — shell Alpine, routing, `postRender()`, `generarSkeleton()`, navegación con parámetros (`navegar(mod, params)`), sesión y badges.
- `core/ui.js` — toasts, modales, `confirmarPersonalizado(...)`, formateadores, `avatarHtml()`, helpers de badges y `consumirNavParams()`.
- `core/qr.js` / `core/ticket.js` — QR de un solo uso y ticket térmico 58/80 mm.
- `core/command-palette.js` — Ctrl+K: módulos, acciones rápidas y búsqueda; Auditoría solo para admin.
- `core/backup.js` — export/import `.ahabackup` (ZIP con `data.json`, metadata y avatares).
- `core/native.js` — bridge Android (`AHA_NATIVE`).
- `modules/*.js` — uno por módulo; exportan `render()` async que retorna HTML; `cargarModulo()` espera `window[modName].render`. Plantilla: `modules/_template/module.js`.
- `admin/index.js` — arranque: abre/migra la base, seed demo, auth, purga de auditoría, `appRouter.init()` y `navegarA(modulo, params)`.
- `project.config.js` — tema, tablas y módulos activos.
- `mobile/` — wrapper Capacitor; `mobile/www/` es staging de `scripts/build-web.mjs` (no se commitea).
- `desktop/` — proyecto Tauri 2; `desktop/src-tauri/src/db.rs` expone `sql_open`, `sql_exec`, `sql_query`, `sql_close` y `sql_ruta` sobre `rusqlite` con SQLCipher. La UI se prepara con `scripts/build-desktop.mjs` → `desktop/ui`.
- `scripts/descargar-libs.ps1` — descarga vendor libs. `scripts/build-web.mjs` — copia la app a `mobile/www` (`AHA_PROD=1` inyecta `aha-prod.js` → arranque vacío). `scripts/build-desktop.mjs` — prepara `desktop/ui`. `scripts/dev-server.mjs` — servidor HTTP de desarrollo en 8899 con `/dev-sql` sobre SQLite real (`node:sqlite`) y `_dev/aha_citas.db`; inyecta `AHA_DEV_SQL` solo en desarrollo.

## Datos: SQLite (2026-12)
- **Esquema** `window.AHA_SCHEMA.version = 3`. Tablas: `clientes`, `citas`, `servicios`, `profesionales`, `pagos`, `empleados`, `caja_dias`, `caja_participacion`, `configuracion`, `notificaciones`, `historial`, `auditoria`.
- **Dinero**: centavos INTEGER en SQLite; pesos en los objetos JS. El mapeo vive en `AHA_SCHEMA.tablas[t].dinero`. Nunca escribas `montoCentavos` a mano.
- **Fechas**: `fecha`/`hora` TEXT; los instantes (`creadoEn`, `inicio`, `fin`, `qrExpira`, `bloqueadoHasta`, `abiertaEn`, `cerradaEn`, `ultimoAcceso`, etc.) son epoch ms INTEGER. `dbSql` normaliza ISO a ms al escribir y al leer. No uses `.localeCompare()` con ellos: ordena con resta numérica.
- **`onConflict`**: `put` usa `INSERT ... ON CONFLICT(pk) DO UPDATE`, nunca `INSERT OR REPLACE` (con un índice único como `qrToken`, REPLACE borraría otra fila en silencio).
- **PK natural**: `configuracion` usa `clave`; `caja_dias` usa `fechaOperativa`. El resto usa `id` autoincremental.
- **Día operativo**: `window.AHA_PERIODO` resuelve `fechaOperativa` con la hora de corte configurable (`negocio.horaCorte`, por defecto 16:00). Se graba al cobrar y no se recalcula.
- **Dinero ≠ estado**: `estado='completada'` no implica ingreso. Los ingresos salen de `pagos` (pagos + anticipos + abonos − reembolsos).
- **Arranque**: `window.AHA_LISTO = appRouter.init()` abre y migra la base. `cargarModulo()` espera esa promesa; no leas la base desde código de arranque propio.
- **Plataformas**: solo APK (driver Capacitor) y `.exe` (driver Tauri con SQLCipher). En un navegador suelto `dbSql` usa el driver de desarrollo (`_dev/aha_citas.db`) solo con `node scripts/dev-server.mjs`.
- **Limpiar Datos** (`modules/configuracion.js`, Configuración → Datos): borra `pagos`, `caja_participacion`, `caja_dias`, `citas`, `clientes`, `servicios`, `profesionales`, `notificaciones`, `historial` y `configuracion`; conserva `empleados` y `auditoria`. Debe incluir `pagos` aunque `citaId` sea `null` (anticipos): si no, “Cobrado hoy” del dashboard conserva el importe. Fija `seed_done=false`, agrupa el borrado con `AHA_AUDIT.sinAuto()` y registra `datos.limpiar` con `{ tablas }`.

## Auth y seguridad (2026-12)
- `core/auth.js` expone `window.AHA_AUTH`. Login con **nombre + PIN de 4 dígitos**; PIN hasheado con **PBKDF2-SHA256** (10 000 iteraciones) y salt de 16 bytes por empleado.
- **Primer arranque**: exige crear **2 administradores** y una **frase de recuperación de 20+ caracteres**. Solo se guarda el hash de la frase (`seguridad.recuperacionHash` / `seguridad.recuperacionSalt`).
- **Bloqueo**: 3 intentos fallidos (configurable) bloquean la cuenta 5 min (configurable); la sesión expira a los 30 min de inactividad (configurable). Los valores viven en `configuracion`: `seguridad.sesionMinutos`, `seguridad.intentosMax`, `seguridad.bloqueoMinutos`.
- **Sesión**: `window.AHA_SESION = { id, nombre, rol }` en memoria. `AHA_AUTH.bloquear(motivo)` limpia la sesión y vuelve al overlay; `AHA_AUTH.cerrarSesion()` es el logout manual. El header muestra el usuario y permite “Cambiar usuario” / “Cerrar sesión”.
- **Roles**: `admin` y `empleado`. Auditoría y Configuración → Seguridad y usuarios solo para admin. `appRouter.navegar()` redirige a dashboard si un no-admin intenta abrir auditoría.
- **Demo** (solo con seed, no en `AHA_PROD`): Ana García / `1234` (admin), Luis Pérez / `5678` (admin), Sofía Ramírez / `2468` (empleado). Frase demo: `AHA Citas demo recuperacion 2026`.
- **CRUD de empleados** en Configuración → Seguridad y usuarios (crear, editar, resetear PIN, desbloquear, activar/desactivar). El modal vive en `index.html` (`#modal-empleado`).
- **Nunca** auditar ni exportar `pinHash`, `pinSalt`, PINs, frases de recuperación ni tokens.

## Auditoría (2026-12)
- Tabla `auditoria` (append-only): `empleadoId`, `empleadoNombre`, `accion`, `entidad`, `entidadId`, `detalle`, `creadoEn`. Índices por fecha, acción y entidad.
- **Automática**: `core/data/db.js` llama a `AHA_AUDIT._autoAuditar()` en `put/update/del/clear` y deriva acciones como `clientes.guardar`, `citas.actualizar`, `pagos.eliminar`, `caja_dias.actualizar`. La tabla `auditoria` queda excluida.
- **Semántica**: `AHA_AUDIT.registrar({ accion, entidad, entidadId, detalle })` para eventos de negocio (`auth.login`, `auth.logout`, `auth.bloqueo`, `caja.abrir`, `caja.cerrar`, `caja.reabrir`, `citas.completar`, `pagos.reembolso`, `backup.exportar`, `backup.importar`, `auth.setup_inicial`, `datos.limpiar`, `datos.recargar_demo`, etc.).
- **Sanitización**: `_limpiar()` / `_resumenAuto()` eliminan claves sensibles (`pin`, `pinHash`, `pinSalt`, `password`, `token`, `frase`, `secreto`) en cualquier nivel del detalle.
- **Sin auto-auditoría** en seeds, importaciones y operaciones masivas: `AHA_AUDIT.sinAuto(async () => { ... })`. `conEvento()` agrupa una escritura con su evento semántico.
- **Retención**: `auditoria.retenerDias` (default 180). `purgarAntiguos()` corre al arrancar y registra `auditoria.purgar`.
- **Módulo** `modules/auditoria.js`: KPIs (eventos hoy, fallos de PIN, período, último evento), filtros SQL por fecha/empleado/entidad/acción/texto, paginación y export CSV/JSON. Solo admin.
- La auditoría se incluye en el backup y se tolera su ausencia al importar backups antiguos.

## Navegación contextual y dashboard
- `navegarA(modulo, params)` (o `document.dispatchEvent(new CustomEvent('navegar-a', { detail: { modulo, params } }))`) guarda los params en `window.AHA_NAV`; `app.navegar(mod, params)` los conserva hasta que el módulo destino los consume.
- Los módulos llaman `consumirNavParams()` una vez al inicio de `render()` y limpian `AHA_NAV`. Params usados: `{ fecha, desde, hasta, estado, filtro, citaId, filtroProfesional, filtroServicio, filtroCliente }`.
- `modules/citas.js` acepta `fecha` (día seleccionado), `filtro` (`por_cobrar`, `sin_cobrar`, `pendientes`, `qr_vencido`, `completadas`) y `citaId` (resalta y hace scroll a la cita).
- `modules/reportes.js` acepta `fecha`/`desde`/`hasta` y filtros de estado/profesional/servicio/cliente.
- El dashboard es **clickeable**: KPIs → Reportes/Agenda; alertas → Agenda con filtro; fila de cola → Agenda con `citaId`; caja → Reportes del día; barra del gráfico → Reportes de esa fecha; celda del mini calendario → Agenda de esa fecha. Usa `<button>`/`role="button"` con teclado (`Enter`/`Espacio`).

## CSS y UI del sistema
- **Badges**: `.badge-ds` (base pill 24 px, borde suave, punto, 11 px/600) + `.badge-ok`, `.badge-err`, `.badge-warn`, `.badge-info`, `.badge-muted`. Helpers globales en `core/ui.js`: `_badgeEstado(estado, etiqueta)`, `_badgeHtml(texto, tono)`, `_etiquetaEstado`, `_badgeClase`.
- **KPI**: `.kpi-hero`, `.kpi-hero-icon`, `.kpi-mini`, `.kpi-mini-value`, `.kpi-mini-label`.
- **Dashboard**: `.qa-card` + `.qa-card-purple/amber/blue`, `.cite-row`, `.cite-row-btn`, `.dash-click`, `.dash-alert-btn`, `.is-target`.
- **Calendario**: `.cal-prof-card`, `.cal-prof-header`, `.cal-days-row`, `.cal-day-cell`, `.cal-day-empty`.
- **Header**: `.app-header`, `.app-header-menu`, `.app-header-brand`, `.app-header-logo`, `.app-header-title`, `.app-header-dot`; usuario: `.app-user-btn`, `.app-user-menu`, `.app-user-item`.
- **Auth**: `.auth-overlay`, `.auth-card`, `.auth-emp`, `.auth-key`, `.auth-dot`, `.auth-phrase-box`.
- **Paleta Ciruela & Cobre**: ciruela primaria (`#6A2C55`, hover `#592449`), cobre secundario (`#A65528`, hover `#8B4420`), oro viejo acento (`#A06A1A`), azul pizarra info/reportes (`#2F6C9E`), tinta (`#2B2228`), cuerpo (`#574A53`), muted (`#6E6470`), borde (`#E4DADF`), fondo (`#F8F5F7`), sidebar (`#241A22`). Semánticos intactos: success `#10B981`, warning `#F59E0B`, error `#EF4444`.
- Colores por módulo: dashboard/reportes `#6A2C55`; citas `#4E82A8`; clientes `#A65528`; servicios `#A06A1A`; profesionales `#B46A3C`; notificaciones `#A06A1A`; configuración `#6E6470`; auditoría `#7A4E66`.
- **Icono**: "Calendario + destello" (ciruela `#6A2C55 → #481C3B`, cuerpo `#FFF7FA`, banda `#F1DFEA`, check `#A65528`, destello `#E9B65B`). SVG canónico en `assets/img/icono-calendario.svg`; `node scripts/generar-icono.mjs` regenera `mobile/assets/`, mipmaps/splash Android e `icon.ico` de escritorio.
- **Motion**: curva `--ease-out`, press con `:active`, hover solo en puntero fino y `prefers-reduced-motion` desactiva desplazamientos. Los modales usan `<dialog>` con `mostrarModal()`/`cerrarModal()`.
- **Modales**: `confirmarPersonalizado(titulo, mensaje, tipo, onConfirm, textoBoton, opciones)`. Para reembolsos usa `tipo='danger'` y `{ motivo: true, placeholder }`; el callback recibe el motivo. No uses `confirm()`/`alert()`/`prompt()` nativos.

## Citas, QR y ticket
- `core/qr.js` expone `window.AHA_QR`. Cada cita tiene `qrToken` (16 chars) y `qrCodigo` (6 chars, para dictar). El QR contiene `AHACITA:<token>`.
- El consumo es de un solo uso y atómico: `UPDATE citas ... WHERE id = ? AND qrUsadoEn IS NULL AND qrExpira IS NOT NULL AND qrExpira > ?`. Reemitir genera token/código nuevos e invalida el anterior.
- La confirmación manual por nombre es el respaldo (`confirmarManual`). El modal "Llegadas" de `modules/citas.js` captura el lector USB tipo teclado en `#scan-input` y reenfoca el campo tras cada lectura.
- `core/ticket.js` expone `window.AHA_TICKET` y genera el ticket térmico (58/80 mm según `impresion.anchoMm`) en un iframe con `@page`. `nombre_negocio` es la fuente del nombre del negocio en el ticket.
- `AHA_QR.reprogramar(citaId, fecha, hora)` actualiza la cita y, si está `pendiente`/`confirmada`, emite token/código nuevos con vencimiento desde la nueva fecha/hora; devuelve `{ anterior, cita, qr }` para deshacer. `guardarPosponer()` lo usa y deshacer restaura el estado completo anterior (fecha/hora y QR).
- Compartir QR usa un pase PNG (`paseDataUrl`: QR, cliente, servicio, fecha/hora, código y vencimiento) y texto (`mensajePase`). `compartirPase` intenta `AHA_NATIVE.compartirPase` (Android `ACTION_SEND` con FileProvider), luego Web Share con archivos, luego descarga PNG + texto al portapapeles. El nombre del negocio se lee de `nombre_negocio` con respaldo `negocio.nombre`.
- `AHA_SCHEMA.version = 3`: migración 2 agrega `qrCodigo`; migración 3 crea las tablas de auth/auditoría/caja. Los índices `idx_citas_qr` (único parcial) e `idx_citas_qrcodigo` cubren las búsquedas.

## Caja del día
- `caja_dias` usa `fechaOperativa` como PK (una fila por día operativo según `AHA_PERIODO.hoy()`, corte configurable).
- `Abrir Caja` crea o reabre la fila del día. `Cerrar Caja` sella `cerradaEn/cerradaPor/cerradaPorNombre` y totales. `Reabrir caja` (mismo día operativo) limpia los campos de cierre y reinicia `contado/diferencia`.
- Las acciones de caja se auditan como `caja.abrir`, `caja.cerrar` y `caja.reabrir`.
- `dashboard.js` muestra `Reabrir caja` solo cuando la caja del día actual está cerrada; al cambiar el día operativo aparece una fila nueva por abrir. `Caja del día` es el primer bloque del dashboard.
- `window.AHA_CAJA` (`core/data/periodo.js`) es la puerta operativa: `estado()`, `abierta()` y `exigir()`. Sin caja abierta, `exigir()` muestra aviso y navega al dashboard. `modules/citas.js` lo llama antes de agendar/guardar, abrir Llegadas, confirmar, completar, reprogramar, cancelar, reembolsar y consumir/confirmar QR. Consultar clientes, reportes, configuración u otras vistas sigue permitido.

## Verificación
- **Datos**: `node scripts/test-data.mjs` (SQLite nativo de Node 24). Cubre esquema/migración v3, dinero en centavos, PK de configuración, ganchos de citas, QR de un solo uso, auditoría automática/sanitización/`sinAuto`/purga, PIN PBKDF2, bloqueo tras 3 fallos, sesión, recuperación y reset de PIN; actualización sin pérdida (v1→v3 + cambio de versión, [13]) y contrato real del plugin nativo Capacitor v7 ([14]).
- **Sintaxis**: `node --check <archivo.js>` en cada archivo tocado. No hay `package.json`, lint ni tests unitarios aparte de `test-data.mjs`.
- **UI**: sirve con `node scripts/dev-server.mjs` (`http://localhost:8899`) y verifica con Playwright: onboarding/login, 3 fallos/bloqueo, auditoría solo admin, modal de reembolso con motivo, navegación desde dashboard, Limpiar Datos deja dashboard en $0.00, badges a 390 px y consola sin errores.
- **Builds**: `node scripts/build-web.mjs` y `node scripts/build-desktop.mjs`. No hay build de navegador para publicar.
- **APK**: CI `build-apk.yml` (workflow_dispatch + tags) hace build-web → `cap sync android` → `gradlew assembleRelease` con JDK 21 y firma. `generate-keystore.yml` bootstrap del keystore. Local: `node scripts/build-web.mjs` → `npx cap sync android` → `./gradlew assembleRelease` (en `mobile/android`).
- **`.exe`**: compilar requiere Rust (`cargo`). CI usa `windows-latest`.

## Referencias
- Design tokens y componentes: `docs/DESIGN.md`.
- Spec funcional: `specs/aha-citas.md`.
- Reverse engineering visual del dashboard: `docs/DashBoard.md`.

## Skills (Superpowers)

Las skills de Superpowers viven en `.opencode/skills/superpowers/`. Antes de responder o actuar, invoca con la herramienta `skill` la que aplique: `using-superpowers`, `brainstorming`, `systematic-debugging`, `test-driven-development`, `verification-before-completion`, `writing-plans`/`executing-plans`, `requesting-code-review`/`receiving-code-review`, entre otras.
