#!/usr/bin/env node
// scripts/test-data.mjs — Prueba de humo de la capa SQLite sin emulador.
// Usa el SQLite nativo de Node 24 (node:sqlite) como driver de reemplazo.
// Verifica: esquema, migraciones, dinero en centavos, PK natural de
// configuración, ganchos de citas y consumo de QR de un solo uso.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const sqlite = new DatabaseSync(':memory:');

/* ---------- Driver de prueba ---------- */
const driver = {
  async abrir() {},
  async exec(sql, params = []) {
    const r = sqlite.prepare(sql).run(...params);
    return { changes: Number(r.changes) };
  },
  async execMultiple(lista = []) {
    for (const s of lista) sqlite.exec(s);
  },
  async query(sql, params = []) {
    return sqlite.prepare(sql).all(...params);
  },
  async cerrar() {}
};

/* ---------- Cargar la capa en un contexto simulado ---------- */
const sandbox = {
  console,
  pako: { deflate: (x) => x, inflate: (x) => x },
  setTimeout,
  clearTimeout
};
sandbox.crypto = {
  getRandomValues(arr) {
    const b = randomBytes(arr.length);
    for (let i = 0; i < arr.length; i++) arr[i] = b[i];
    return arr;
  }
};
sandbox.msCrypto = sandbox.crypto;
const _wa = (hex) => ({ __hex: hex, toString: () => hex });
/* Stub mínimo de CryptoJS con PBKDF2 real (node:crypto) para probar auth.js */
sandbox.CryptoJS = {
  lib: { WordArray: { random: (n) => _wa(randomBytes(n).toString('hex')) } },
  enc: { Hex: { parse: (hex) => _wa(String(hex)) } },
  PBKDF2: (pin, salt, opts) => _wa(pbkdf2Sync(
    String(pin),
    Buffer.from(salt.__hex || '00', 'hex'),
    opts.iterations,
    (opts.keySize || 4) * 4,
    'sha256'
  ).toString('hex')),
  algo: { SHA256: {} }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
sandbox.__driverPrueba = driver;

const archivos = [
  'core/data/schema.js',
  'core/data/drivers.js',
  'core/data/db.js',
  'core/data/periodo.js',
  'core/db.js',
  'core/auditoria.js',
  'project.config.js',
  'core/qr.js',
  'core/auth.js'
];
const codigo = archivos
  .map((f) => `\n// ==== ${f} ====\n` + fs.readFileSync(path.join(ROOT, f), 'utf8'))
  .join('\n');
vm.runInContext(codigo, sandbox);

/* Forzar el driver de prueba antes de abrir */
vm.runInContext('window.AHA_DRIVERS.detectar = () => window.__driverPrueba;', sandbox);
const dbSql = sandbox.window.dbSql;

/* ---------- Utilidades de aserción ---------- */
let fallos = 0;
function ok(cond, mensaje) {
  if (cond) {
    console.log('  ok  ' + mensaje);
  } else {
    fallos++;
    console.error('  FALLA  ' + mensaje);
  }
}
function igual(a, b, mensaje) {
  ok(JSON.stringify(a) === JSON.stringify(b), `${mensaje} (${JSON.stringify(a)} === ${JSON.stringify(b)})`);
}

/* ---------- Pruebas ---------- */
console.log('\n[1] Apertura y migración');
await dbSql.abrir();
igual(sqlite.prepare('PRAGMA user_version').get().user_version, 3, 'user_version = 3');
const tablas = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(r => r.name);
for (const t of ['clientes', 'servicios', 'profesionales', 'citas', 'pagos', 'empleados', 'caja_dias', 'configuracion', 'auditoria']) {
  ok(tablas.includes(t), 'tabla ' + t);
}
igual(sqlite.prepare('SELECT COUNT(*) AS n FROM configuracion').get().n,
  Object.keys(sandbox.window.AHA_SCHEMA.configDefault).length, 'configuración por defecto insertada');

console.log('\n[2] Clientes: dinero en centavos');
const idCliente = await dbSql.put('clientes', {
  nombre: 'Ana Pérez', telefono: '5551234567', totalVisitas: 2, totalGastado: 450.75, creadoEn: Date.now()
});
ok(Number.isInteger(idCliente), 'id generado: ' + idCliente);
igual(sqlite.prepare('SELECT totalGastadoCentavos FROM clientes WHERE id=?').get(idCliente).totalGastadoCentavos, 45075, 'centavos en disco');
igual((await dbSql.get('clientes', idCliente)).totalGastado, 450.75, 'pesos en JS');

console.log('\n[3] Alias db[tabla] y where/equals');
const viaProxy = await sandbox.window.db.clientes.where('nombre').equals('Ana Pérez').toArray();
igual(viaProxy.length, 1, 'where por nombre');
await sandbox.window.db.clientes.update(idCliente, { totalVisitas: 3 });
igual((await dbSql.get('clientes', idCliente)).totalVisitas, 3, 'update parcial');

console.log('\n[4] Configuración con clave natural');
await dbSql.put('configuracion', { clave: 'nombre_negocio', valor: 'AHA Spa' });
await dbSql.put('configuracion', { clave: 'nombre_negocio', valor: 'AHA Spa 2' });
igual(sqlite.prepare("SELECT COUNT(*) AS n FROM configuracion WHERE clave='nombre_negocio'").get().n, 1, 'sin duplicados');
igual((await dbSql.first('configuracion', 'clave', 'nombre_negocio')).valor, 'AHA Spa 2', 'último valor gana');

console.log('\n[5] Citas: ganchos de fecha y QR de un solo uso');
const idCita = await dbSql.put('citas', {
  clienteId: idCliente, clienteNombre: 'Ana Pérez',
  fecha: '2026-12-20', hora: '10:30', duracion: 45,
  estado: 'pendiente', monto: 300, qrToken: 'ABC123', qrExpira: Date.now() + 3600000,
  creadoEn: Date.now()
});
const cita = await dbSql.get('citas', idCita);
igual(new Date(cita.inicio).getHours(), 10, 'inicio calculado');
igual(new Date(cita.fin).getMinutes(), 15, 'fin = inicio + 45 min');
igual(sqlite.prepare('SELECT montoCentavos FROM citas WHERE id=?').get(idCita).montoCentavos, 30000, 'monto en centavos');

const consumo = await dbSql.exec(
  "UPDATE citas SET qrUsadoEn=?, qrUsadoPor=?, estado='confirmada' WHERE id=? AND qrUsadoEn IS NULL AND qrExpira>?",
  [Date.now(), 'ana', idCita, Date.now()]
);
igual(consumo.changes, 1, 'primer escaneo consume el QR');
const segundo = await dbSql.exec(
  "UPDATE citas SET qrUsadoEn=? WHERE id=? AND qrUsadoEn IS NULL AND qrExpira>?",
  [Date.now(), idCita, Date.now()]
);
igual(segundo.changes, 0, 'segundo escaneo rechazado');

console.log('\n[6] QR duplicado e integridad');
let choca = false;
try {
  await dbSql.put('citas', { fecha: '2026-12-21', hora: '11:00', estado: 'pendiente', monto: 0, qrToken: 'ABC123', creadoEn: Date.now() });
} catch (e) {
  choca = true;
}
ok(choca, 'índice único de qrToken activo');
igual(await dbSql.integridad(), 'ok', 'integrity_check');

console.log('\n[7] Borrado y clear');
await dbSql.del('clientes', idCliente);
igual(await dbSql.count('clientes'), 0, 'delete por id');
await dbSql.clear('citas');
igual(await dbSql.count('citas'), 0, 'clear de tabla');

console.log('\n[8] Fechas: ISO heredado se guarda como epoch ms');
const iso = '2026-12-20T15:30:00.000Z';
const idIso = await dbSql.put('notificaciones', { tipo: 'sistema', titulo: 'Prueba', mensaje: 'x', leida: false, creadoEn: iso });
const filaNotif = sqlite.prepare('SELECT creadoEn, typeof(creadoEn) AS tipo FROM notificaciones WHERE id=?').get(idIso);
igual(filaNotif.tipo, 'integer', 'columna INTEGER en disco');
igual(filaNotif.creadoEn, Date.parse(iso), 'ms guardados');
igual((await dbSql.get('notificaciones', idIso)).creadoEn, Date.parse(iso), 'ms devueltos');
await dbSql.put('empleados', { nombre: 'Ana', rol: 'admin', activo: true, bloqueadoHasta: '2026-12-20T15:30:00.000Z' });
igual((await dbSql.first('empleados', 'nombre', 'Ana')).bloqueadoHasta, Date.parse(iso), 'bloqueadoHasta normalizado');

console.log('\n[9] Caja: PK natural fechaOperativa y dinero');
await dbSql.put('caja_dias', { fechaOperativa: '2026-12-20', abiertaEn: Date.now(), abiertaPor: 1, abiertaPorNombre: 'Ana', fondo: 500, contado: 0, diferencia: 0 });
const caja = await dbSql.first('caja_dias', 'fechaOperativa', '2026-12-20');
ok(!!caja, 'caja insertada por fechaOperativa');
igual(sqlite.prepare("SELECT fondoCentavos FROM caja_dias WHERE fechaOperativa='2026-12-20'").get().fondoCentavos, 50000, 'fondo en centavos');
igual(caja.fondo, 500, 'fondo en pesos JS');
await dbSql.update('caja_dias', '2026-12-20', { cerradaEn: Date.now(), contado: 1250.5, diferencia: 1250.5 });
const cerrada = await dbSql.first('caja_dias', 'fechaOperativa', '2026-12-20');
ok(!!cerrada.cerradaEn, 'cierre por fechaOperativa');
igual(cerrada.contado, 1250.5, 'contado convertido a pesos');
igual((await dbSql.getAll('caja_dias')).length, 1, 'sin duplicar la fila del día');
await dbSql.update('caja_dias', '2026-12-20', {
  abiertaEn: Date.now(), cerradaEn: null, cerradaPor: null, cerradaPorNombre: null,
  contado: 0, diferencia: 0
});
const reabierta = await dbSql.first('caja_dias', 'fechaOperativa', '2026-12-20');
ok(reabierta.cerradaEn === null || reabierta.cerradaEn === undefined, 'reabrir limpia cerradaEn');
igual(reabierta.contado, 0, 'reabrir reinicia contado');
igual(reabierta.fondo, 500, 'reabrir conserva fondo');

console.log('\n[10] Auditoría automática, sanitización y sinAuto');
const AUDIT = sandbox.window.AHA_AUDIT;
const CONFIG = vm.runInContext('PROJECT_CONFIG', sandbox);
ok(!!AUDIT && typeof AUDIT.registrar === 'function', 'AHA_AUDIT cargado');
for (const t of ['pagos', 'empleados', 'caja_dias', 'caja_participacion', 'auditoria']) {
  ok(CONFIG.db.tables.includes(t), 'tabla en backup: ' + t);
  const filas = await sandbox.window.db[t].toArray();
  ok(Array.isArray(filas), 'db.' + t + '.toArray para backup');
}
const auditAntes = await dbSql.count('auditoria');
await dbSql.put('servicios', { nombre: 'Corte', precio: 150, activo: true });
const auditAuto = await dbSql.query("SELECT * FROM auditoria WHERE accion='servicios.guardar' ORDER BY id DESC LIMIT 1", []);
igual(auditAuto.length, 1, 'escritura automática auditada');
ok(String(auditAuto[0].detalle || '').includes('Corte'), 'detalle automático con datos');
const auditTrasAuto = await dbSql.count('auditoria');
await AUDIT.sinAuto(async () => {
  await dbSql.put('servicios', { nombre: 'Corte 2', precio: 160, activo: true });
});
igual(await dbSql.count('auditoria'), auditTrasAuto, 'sinAuto no genera eventos');
await dbSql.del('servicios', auditAuto[0].entidadId);
const auditDel = await dbSql.query("SELECT * FROM auditoria WHERE accion='servicios.eliminar' ORDER BY id DESC LIMIT 1", []);
igual(auditDel.length, 1, 'eliminación auditada');
await AUDIT.registrar({
  accion: 'prueba.sensible',
  entidad: 'pruebas',
  entidadId: 9,
  detalle: { nombre: 'visible', pin: '9999', pinHash: 'abc', frase: 'secreta', token: 't1', anidado: { pinSalt: 'sal', ok: 1 } }
});
const auditSensible = sqlite.prepare("SELECT detalle FROM auditoria WHERE accion='prueba.sensible' ORDER BY id DESC LIMIT 1").get();
const detSensible = auditSensible.detalle || '';
ok(detSensible.includes('visible') && detSensible.includes('"ok":1'), 'detalle permitido conservado');
for (const prohibido of ['9999', 'abc', 'secreta', 't1', '"sal"', 'pinHash', 'pinSalt']) {
  ok(!detSensible.includes(prohibido), 'detalle sin ' + prohibido);
}
await dbSql.put('auditoria', { empleadoNombre: 'Sistema', accion: 'prueba.antigua', entidad: 'pruebas', detalle: null, creadoEn: Date.now() - 400 * 86400000 });
const purgados = await AUDIT.purgarAntiguos();
ok(purgados >= 1, 'purga por retención elimina eventos antiguos');
ok((await dbSql.count('auditoria')) > auditAntes, 'auditoría acumula eventos');

console.log('\n[11] Empleados: PIN con PBKDF2, bloqueo y sesión');
sandbox.document = {
  getElementById: () => null,
  dispatchEvent: () => {},
  addEventListener: () => {}
};
sandbox.CustomEvent = class { constructor(type, opts) { this.type = type; this.detail = opts && opts.detail; } };
const AUTH = sandbox.window.AHA_AUTH;
const empId = await AUTH.crearEmpleado({ nombre: 'Empleado Prueba', pin: '1234', rol: 'empleado' });
const empRow = sqlite.prepare('SELECT pinHash, pinSalt, nombreNorm FROM empleados WHERE id=?').get(empId);
ok(!!empRow.pinHash && empRow.pinHash !== '1234' && empRow.pinHash.length >= 32, 'PIN guardado como hash');
ok(!!empRow.pinSalt && empRow.pinSalt.length === 32, 'salt por empleado');
igual(empRow.nombreNorm, 'empleado prueba', 'nombre normalizado');
const auditEmp = sqlite.prepare("SELECT detalle FROM auditoria WHERE accion='empleados.guardar' AND entidadId=? ORDER BY id DESC LIMIT 1").get(String(empId));
ok(!!auditEmp && !String(auditEmp.detalle || '').includes(empRow.pinHash), 'auditoría no guarda hash del PIN');
const fallo1 = await AUTH.iniciarSesion(empId, '0000');
igual(fallo1.ok, false, 'PIN incorrecto rechazado');
await AUTH.iniciarSesion(empId, '0000');
const fallo3 = await AUTH.iniciarSesion(empId, '0000');
igual(fallo3.ok, false, 'tercer fallo rechazado');
const bloqueado = await dbSql.get('empleados', empId);
ok(Number(bloqueado.bloqueadoHasta) > Date.now(), 'cuenta bloqueada tras 3 fallos');
const auditBloqueo = await dbSql.query("SELECT * FROM auditoria WHERE accion='auth.bloqueo' AND entidadId=? ORDER BY id DESC LIMIT 1", [String(empId)]);
igual(auditBloqueo.length, 1, 'bloqueo auditado');
ok(!String(auditBloqueo[0].detalle || '').includes('0000'), 'auditoría de bloqueo sin PIN');
const bloqueadoLogin = await AUTH.iniciarSesion(empId, '1234');
igual(bloqueadoLogin.ok, false, 'PIN correcto rechazado mientras está bloqueado');
await AUTH.desbloquear(empId);
const loginOk = await AUTH.iniciarSesion(empId, '1234');
igual(loginOk.ok, true, 'login correcto tras desbloqueo');
ok(sandbox.window.AHA_SESION && sandbox.window.AHA_SESION.id === empId, 'sesión activa con empleado');
ok((await dbSql.query("SELECT * FROM auditoria WHERE accion='auth.login' AND entidadId=? LIMIT 1", [String(empId)])).length === 1, 'login auditado');
await AUTH.bloquear('manual');
ok(sandbox.window.AHA_SESION === null, 'logout limpia sesión');
ok((await dbSql.query("SELECT * FROM auditoria WHERE accion='auth.logout' AND entidadId=? LIMIT 1", [String(empId)])).length === 1, 'logout auditado');

console.log('\n[12] Empleados: recuperación y desbloqueo');
const otro = await AUTH.crearEmpleado({ nombre: 'Admin Dos', pin: '4321', rol: 'admin' });
await AUTH.resetPin(otro, '5555');
const otroLogin = await AUTH.iniciarSesion(otro, '5555');
igual(otroLogin.ok, true, 'PIN restablecido funciona');
await AUTH.bloquear('manual');
ok((await dbSql.query("SELECT * FROM auditoria WHERE accion='empleado.reset_pin' AND entidadId=? LIMIT 1", [String(otro)])).length === 1, 'reset de PIN auditado');

console.log('\n[13] Actualización: datos anteriores sobreviven a migración y cambio de versión');
{
  const os = await import('node:os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aha-citas-update-'));
  const dbPath = path.join(tmp, 'aha_citas.db');

  const crearCapaArchivo = (ruta, versionConfig) => {
    const conn = new DatabaseSync(ruta);
    const drv = {
      async abrir() {},
      async exec(sql, params = []) {
        const r = conn.prepare(sql).run(...params);
        return { changes: Number(r.changes) };
      },
      async execMultiple(lista = []) {
        for (const s of lista) conn.exec(s);
      },
      async query(sql, params = []) {
        return conn.prepare(sql).all(...params);
      },
      async cerrar() { conn.close(); }
    };
    const ctx = { console, setTimeout, clearTimeout, __driver: drv };
    ctx.window = ctx;
    vm.createContext(ctx);
    let proyecto = fs.readFileSync(path.join(ROOT, 'project.config.js'), 'utf8');
    if (versionConfig) {
      proyecto = proyecto.replace(/version:\s*'[^']+'/, `version: '${versionConfig}'`);
    }
    const codigoCapa = [
      fs.readFileSync(path.join(ROOT, 'core/data/schema.js'), 'utf8'),
      fs.readFileSync(path.join(ROOT, 'core/data/drivers.js'), 'utf8'),
      fs.readFileSync(path.join(ROOT, 'core/data/db.js'), 'utf8'),
      proyecto
    ].join('\n');
    vm.runInContext(codigoCapa, ctx);
    vm.runInContext('window.AHA_DRIVERS.detectar = () => window.__driver;', ctx);
    return { conn, ctx, dbSqlCtx: ctx.window.dbSql };
  };

  const versionActual = vm.runInContext('PROJECT_CONFIG.version', sandbox);
  const baseLegacy = new DatabaseSync(dbPath);
  const schema = vm.runInContext('JSON.stringify(window.AHA_SCHEMA)', sandbox);
  const meta = JSON.parse(schema);
  const nuevasV3 = ['empleados', 'caja_dias', 'caja_participacion', 'auditoria'];
  const ddlV1 = meta.ddl
    .filter((s) => !nuevasV3.some((t) => s.includes('CREATE TABLE IF NOT EXISTS ' + t + ' ')))
    .map((s) => s.includes('CREATE TABLE IF NOT EXISTS citas')
      ? s.replace(/\n\s*qrCodigo TEXT,/, '')
      : s);
  for (const stmt of ddlV1) baseLegacy.exec(stmt);
  baseLegacy.prepare("INSERT INTO clientes (id, nombre, nombreNorm, totalGastadoCentavos, creadoEn) VALUES (7, ?, ?, 12345, ?)")
    .run('Cliente Legado', 'cliente legado', Date.now());
  baseLegacy.prepare("INSERT INTO servicios (id, nombre, precioCentavos, creadoEn) VALUES (4, ?, 25000, ?)")
    .run('Servicio Legado', Date.now());
  baseLegacy.prepare("INSERT INTO profesionales (id, nombre, creadoEn) VALUES (2, ?, ?)")
    .run('Profesional Legado', Date.now());
  baseLegacy.prepare("INSERT INTO citas (id, clienteId, servicioId, profesionalId, fecha, hora, estado, montoCentavos, descuentoCentavos, qrToken, creadoEn) VALUES (3, 7, 4, 2, '2026-12-01', '10:00', 'completada', 20000, 500, 'LEGADO-TOKEN-123', ?)")
    .run(Date.now());
  baseLegacy.prepare("INSERT INTO pagos (id, citaId, tipo, montoCentavos, metodo, fechaOperativa, creadoEn) VALUES (9, 3, 'pago', 20000, 'efectivo', '2026-12-01', ?)")
    .run(Date.now());
  baseLegacy.prepare("INSERT INTO configuracion (clave, valor) VALUES ('negocio.nombre', ?)").run('Negocio Legado');
  baseLegacy.prepare("INSERT INTO notificaciones (id, tipo, titulo, mensaje, leida, creadoEn) VALUES (5, 'sistema', ?, ?, 0, ?)").run('Aviso legado', 'Mensaje legado', Date.now());
  baseLegacy.prepare("INSERT INTO historial (id, clienteId, tipo, descripcion, creadoEn) VALUES (6, 7, 'nota', ?, ?)").run('Historial legado', Date.now());
  baseLegacy.exec('PRAGMA user_version = 1');
  baseLegacy.close();

  const capaMigrada = crearCapaArchivo(dbPath, versionActual);
  await capaMigrada.dbSqlCtx.abrir();
  const dbm = capaMigrada.dbSqlCtx;
  igual((await dbm.query('PRAGMA user_version', []))[0].user_version, 3, 'v1 migra a v3');
  const cliente = await dbm.get('clientes', 7);
  igual([cliente.nombre, cliente.totalGastado], ['Cliente Legado', 123.45], 'cliente legado intacto tras migrar');
  const cita = await dbm.get('citas', 3);
  ok(cita && cita.qrToken === 'LEGADO-TOKEN-123' && cita.monto === 200, 'cita legada intacta y qrCodigo agregado');
  igual((await dbm.getAll('pagos')).length, 1, 'pago legado intacto');
  igual((await dbm.getAll('servicios')).length, 1, 'servicio legado intacto');
  igual((await dbm.getAll('notificaciones')).length, 1, 'notificación legada intacta');
  igual((await dbm.getAll('historial')).length, 1, 'historial legado intacto');
  igual((await dbm.first('configuracion', 'clave', 'negocio.nombre')).valor, 'Negocio Legado', 'configuración existente no se pisa');
  ok(Number((await dbm.first('configuracion', 'clave', 'seguridad.sesionMinutos')).valor) === 30, 'defaults nuevos se agregan sin borrar');
  for (const t of nuevasV3) ok((await dbm.count(t)) === 0, 'tabla nueva creada vacía: ' + t);
  await capaMigrada.conn.close();

  // Simular actualización de la app (1.0.1) sobre la misma base ya en v3
  const capaActualizada = crearCapaArchivo(dbPath, '1.0.1');
  await capaActualizada.dbSqlCtx.abrir();
  const dbu = capaActualizada.dbSqlCtx;
  igual(vm.runInContext('PROJECT_CONFIG.version', capaActualizada.ctx), '1.0.1', 'versión de app simulada');
  igual((await dbu.getAll('clientes')).length, 1, 'clientes conservados al actualizar app');
  igual((await dbu.getAll('citas')).length, 1, 'citas conservadas al actualizar app');
  igual((await dbu.getAll('pagos')).length, 1, 'pagos conservados al actualizar app');
  igual((await dbu.query('PRAGMA user_version', []))[0].user_version, 3, 'user_version no cambia sin migración');
  await capaActualizada.conn.close();
  fs.rmSync(tmp, { recursive: true, force: true });

  // Versión visible y empaquetado estable (la actualización no debe cambiar IDs ni ruta de datos)
  const cfgSrc = fs.readFileSync(path.join(ROOT, 'project.config.js'), 'utf8');
  const pkgMobile = JSON.parse(fs.readFileSync(path.join(ROOT, 'mobile', 'package.json'), 'utf8'));
  const pkgDesktop = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package.json'), 'utf8'));
  const tauri = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'src-tauri', 'tauri.conf.json'), 'utf8'));
  const cargo = fs.readFileSync(path.join(ROOT, 'desktop', 'src-tauri', 'Cargo.toml'), 'utf8');
  const gradle = fs.readFileSync(path.join(ROOT, 'mobile', 'android', 'app', 'build.gradle'), 'utf8');
  const dbRs = fs.readFileSync(path.join(ROOT, 'desktop', 'src-tauri', 'src', 'db.rs'), 'utf8');
  const cfgMod = fs.readFileSync(path.join(ROOT, 'modules', 'configuracion.js'), 'utf8');
  const appHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const version = /version:\s*'([^']+)'/.exec(cfgSrc)[1];
  igual(version, '1.0.4', 'versión en project.config.js');
  const wfApk = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'build-apk.yml'), 'utf8');
  const wfExe = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'build-exe.yml'), 'utf8');
  const landing = fs.readFileSync(path.join(ROOT, 'landing', 'index.html'), 'utf8');
  ok(wfApk.includes("default: '" + version + "'"), 'workflow APK con versión sincronizada');
  ok(wfApk.includes("|| '" + version + "'"), 'fallback versionName APK sincronizado');
  ok(wfExe.includes("default: '" + version + "'"), 'workflow desktop con versión sincronizada');
  ok(cfgMod.includes("|| '" + version + "'"), 'fallback de Configuración sincronizado');
  ok(landing.includes('AHA Citas v' + version), 'landing con versión visible sincronizada');
  ok(landing.includes('AHA.Citas_' + version + '_x64-setup.exe'), 'landing apunta al instalador de la versión');
  igual(pkgMobile.version, version, 'versión mobile sincronizada');
  igual(pkgDesktop.version, version, 'versión desktop sincronizada');
  igual(tauri.version, version, 'versión Tauri sincronizada');
  ok(new RegExp('version\\s*=\\s*"' + version.replace(/\./g, '\\.') + '"').test(cargo), 'versión Cargo sincronizada');
  ok(gradle.includes('applicationId "com.ahacitas.app"'), 'applicationId Android estable');
  ok(tauri.identifier === 'com.ahacitas.app', 'identifier Tauri estable');
  igual(gradle.includes('applicationId "com.ahacitas.app"'), tauri.identifier === 'com.ahacitas.app', 'mismo identificador Android y Windows');
  ok(dbRs.includes('join("aha_citas.db")'), 'base Tauri fuera del instalador');
  ok(cfgMod.includes('v${version}') && cfgMod.includes('PROJECT_CONFIG.version'), 'Configuración muestra versión dinámica');
  ok(!cfgMod.includes('AHA Citas v' + version), 'versión no hardcodeada en Configuración');
  ok(appHtml.includes('© Copyright GDAIS Santiago de Cuba'), 'copyright app con ©');
}

console.log('\n[14] Capacitor: contrato real del plugin SQLite nativo');
{
  // Contrato estricto de @capacitor-community/sqlite v7 (Android):
  // - No existe isConnection(); la conexión se crea con createConnection().
  // - execute() recibe `statements` como STRING, no como array.
  // - run()/query() devuelven { changes } / { values }.
  const conn = new DatabaseSync(':memory:');
  const conexiones = new Set();
  const plugin = {
    async createConnection({ database }) {
      if (conexiones.has(database)) throw new Error('Connection ' + database + ' already exists');
      conexiones.add(database);
    },
    async open({ database }) {
      if (!conexiones.has(database)) throw new Error('No available connection for database ' + database);
    },
    async closeConnection({ database }) { conexiones.delete(database); },
    async isDBOpen({ database }) { return { result: conexiones.has(database) }; },
    async execute({ database, statements }) {
      if (typeof statements !== 'string' || !statements.trim()) {
        throw new Error('Execute: Must provide raw SQL statements');
      }
      conn.exec(statements);
      return { changes: { changes: -1 } };
    },
    async run({ database, statement, values }) {
      if (typeof statement !== 'string' || !statement.trim()) throw new Error('Run: Must provide a SQL statement');
      if (!Array.isArray(values)) throw new Error('Run: Must provide an Array of values');
      const r = conn.prepare(statement).run(...values);
      return { changes: { changes: Number(r.changes) } };
    },
    async query({ database, statement, values }) {
      if (typeof statement !== 'string' || !statement.trim()) throw new Error('Query: Must provide a SQL statement');
      if (!Array.isArray(values)) throw new Error('Query: Must provide an Array of values');
      return { values: conn.prepare(statement).all(...values) };
    }
  };
  const stubEl = () => {
    const el = {
      style: {}, className: '', id: '', innerHTML: '', children: [], parentNode: null,
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {}, appendChild(hijo) { this.children.push(hijo); if (hijo) hijo.parentNode = this; },
      remove() {}, addEventListener() {}, removeEventListener() {},
      querySelector: () => null, querySelectorAll: () => [], focus() {}, scrollIntoView() {}
    };
    return el;
  };
  const ctx = {
    console, setTimeout, clearTimeout,
    setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: (fn) => { try { fn(0); } catch (e) { /* stub */ } }, cancelAnimationFrame() {},
    pako: { deflate: (x) => x, inflate: (x) => x },
    CryptoJS: sandbox.CryptoJS,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      body: stubEl(),
      createElement: stubEl,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      dispatchEvent() {}
    },
    mostrarToast() {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  // Forma real del bridge nativo de Capacitor 7: solo `Plugins`, sin registerPlugin.
  ctx.Capacitor = { isNativePlatform: () => true, Plugins: { CapacitorSQLite: plugin } };
  ctx.AHA_NATIVE = { esNativo: () => true, agendarRecordatoriosCitas: async () => {} };
  vm.createContext(ctx);
  vm.runInContext([
    'core/data/schema.js',
    'core/data/drivers.js',
    'core/data/db.js',
    'core/db.js',
    'core/auditoria.js',
    'core/data/periodo.js',
    'project.config.js',
    'core/ui.js',
    'core/auth.js',
    'admin/index.js'
  ].map((f) => `\n// ==== ${f} ====\n` + fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n'), ctx);
  const dbCap = ctx.window.dbSql;
  let errorApertura = null;
  try { await dbCap.abrir(); } catch (e) { errorApertura = e; }
  ok(!errorApertura, 'dbSql.abrir() abre y migra con el plugin nativo' + (errorApertura ? ': ' + errorApertura.message : ''));
  if (!errorApertura) {
    igual((await dbCap.query('PRAGMA user_version', []))[0].user_version, 3, 'user_version = 3 en APK');
    const id = await dbCap.put('clientes', { nombre: 'Cliente APK', nombreNorm: 'cliente apk', creadoEn: Date.now() });
    ok(id > 0, 'inserta cliente vía plugin nativo');
    igual((await dbCap.get('clientes', id)).nombre, 'Cliente APK', 'lee cliente vía plugin nativo');
    igual((await dbCap.getAll('configuracion')).length, 21, 'defaults de configuración migrados');
    // Simular reinicio de la app: la conexión sigue registrada en el plugin
    dbCap.abierto = false;
    dbCap.driver = null;
    await dbCap.abrir();
    igual((await dbCap.get('clientes', id)).nombre, 'Cliente APK', 'reabre sin perder datos tras reiniciar la app');
    // Arranque completo (seed + empleados demo + overlay + purga + citas de hoy)
    let errorBoot = null;
    try {
      const boot = ctx.window.appRouter.init();
      for (let i = 0; i < 100 && !ctx.window.AHA_AUTH._resolver; i++) {
        await new Promise((r) => setTimeout(r, 10));
      }
      ctx.window.AHA_AUTH._resolverListo();
      await boot;
    } catch (e) { errorBoot = e; }
    ok(!errorBoot, 'appRouter.init() completa en APK' + (errorBoot ? ': ' + errorBoot.message : ''));
    igual((await dbCap.getAll('empleados')).length, 3, 'empleados demo creados en APK');
    igual(ctx.window.AHA_AUTH._modo, 'login', 'overlay de login en modo login');
    igual((await dbCap.getAll('citas')).length, 32, 'citas demo sembradas en APK');
  }
  conn.close();
}

console.log('\n[15] Dinero *Centavos sin doble conversión (citas y pagos)');
{
  const api = sandbox.window.dbSql;
  const idCli = await api.put('clientes', { nombre: 'Cliente Centavos', nombreNorm: 'cliente centavos', creadoEn: Date.now() });
  const idServ = await api.put('servicios', { nombre: 'Masaje', nombreNorm: 'masaje', precio: 300, duracion: 60, activo: 1, creadoEn: Date.now() });
  const idCita = await api.put('citas', {
    clienteId: idCli, clienteNombre: 'Cliente Centavos', servicioId: idServ, servicioNombre: 'Masaje',
    fecha: '2026-12-24', hora: '10:00', estado: 'pendiente',
    montoCentavos: 30000, descuentoCentavos: 5000, creadoEn: Date.now()
  });
  igual(sqlite.prepare('SELECT montoCentavos FROM citas WHERE id=?').get(idCita).montoCentavos, 30000, 'cita escribe montoCentavos tal cual');
  igual(sqlite.prepare('SELECT descuentoCentavos FROM citas WHERE id=?').get(idCita).descuentoCentavos, 5000, 'cita escribe descuentoCentavos tal cual');
  const cita = await api.get('citas', idCita);
  igual(cita.montoCentavos, 30000, 'cita lee montoCentavos');
  igual(cita.monto, 300, 'cita lee monto en pesos');
  const idPago = await api.put('pagos', {
    citaId: idCita, tipo: 'anticipo', montoCentavos: 30000, propinaCentavos: 2000,
    metodo: 'efectivo', fechaOperativa: '2026-12-24', creadoEn: Date.now()
  });
  igual(sqlite.prepare('SELECT montoCentavos FROM pagos WHERE id=?').get(idPago).montoCentavos, 30000, 'pago escribe montoCentavos tal cual');
  igual(sqlite.prepare('SELECT propinaCentavos FROM pagos WHERE id=?').get(idPago).propinaCentavos, 2000, 'pago escribe propinaCentavos tal cual');
  igual((await api.get('pagos', idPago)).propinaCentavos, 2000, 'pago lee propinaCentavos');
  // Compatibilidad: escritura en pesos sigue convirtiendo a centavos
  const idPago2 = await api.put('pagos', {
    citaId: idCita, tipo: 'abono', monto: 125.5, metodo: 'efectivo', fechaOperativa: '2026-12-24', creadoEn: Date.now()
  });
  igual(sqlite.prepare('SELECT montoCentavos FROM pagos WHERE id=?').get(idPago2).montoCentavos, 12550, 'pesos siguen convirtiendo a centavos');
}

console.log('\n[16] Caja obligatoria, QR reprogramado y pase compartible');
{
  const api = sandbox.window.dbSql;
  const CAJA = sandbox.window.AHA_CAJA;
  const QR = sandbox.window.AHA_QR;
  ok(!!CAJA && typeof CAJA.exigir === 'function', 'AHA_CAJA cargado');
  ok(!!QR && typeof QR.paseDataUrl === 'function' && typeof QR.compartirPase === 'function', 'AHA_QR con pase compartible');

  const dia = await sandbox.window.AHA_PERIODO.hoy();
  igual((await CAJA.estado(dia)).abierta, false, 'sin fila del día la caja está cerrada');
  let toastTitulo = null;
  let navDestino = null;
  sandbox.mostrarToast = (icono, titulo) => { toastTitulo = titulo; };
  sandbox.navegarA = (modulo) => { navDestino = modulo; };
  igual(await CAJA.exigir(), false, 'exigir bloquea operación sin caja');
  await new Promise((r) => setTimeout(r, 100));
  igual(toastTitulo, 'Abre la caja del día', 'exigir avisa que falta abrir caja');
  igual(navDestino, 'dashboard', 'exigir lleva al dashboard a abrir caja');
  await api.put('caja_dias', { fechaOperativa: dia, abiertaEn: Date.now(), abiertaPor: 1, abiertaPorNombre: 'Ana', fondo: 0, contado: 0, diferencia: 0 });
  igual(await CAJA.abierta(dia), true, 'caja abierta permite operar');
  igual(await CAJA.exigir(), true, 'exigir permite operar con caja abierta');
  await api.update('caja_dias', dia, { cerradaEn: Date.now(), cerradaPor: 1, cerradaPorNombre: 'Ana' });
  igual(await CAJA.abierta(dia), false, 'caja cerrada bloquea operación');
  await api.update('caja_dias', dia, { cerradaEn: null, cerradaPor: null, cerradaPorNombre: null });
  igual(await CAJA.abierta(dia), true, 'reabrir caja reactiva la operación');

  const clienteId = await api.put('clientes', { nombre: 'Cliente QR', nombreNorm: 'cliente qr', creadoEn: Date.now() });
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fecha1 = iso(new Date(Date.now() + 2 * 86400000));
  const fecha2 = iso(new Date(Date.now() + 5 * 86400000));
  const idCita = await api.put('citas', {
    clienteId, clienteNombre: 'Cliente QR', servicioNombre: 'Corte',
    fecha: fecha1, hora: '10:00', duracion: 30, estado: 'pendiente',
    montoCentavos: 30000, creadoEn: Date.now()
  });
  const qr1 = await QR.emitir(idCita);
  const cita1 = await api.get('citas', idCita);
  igual(qr1.token.length, 16, 'token de 16 caracteres');
  igual(qr1.codigo.length, 6, 'código corto de 6 caracteres');
  ok(cita1.qrToken === qr1.token && cita1.qrCodigo === qr1.codigo, 'QR inicial guardado en la cita');
  const inicio1 = new Date(fecha1 + 'T10:00:00').getTime();
  igual(Number(cita1.qrExpira) - inicio1, 24 * 3600000, 'QR vence 24 h después de la cita');

  const reprogramada = await QR.reprogramar(idCita, fecha2, '16:30');
  const cita2 = await api.get('citas', idCita);
  ok(cita2.fecha === fecha2 && cita2.hora === '16:30', 'cita reprogramada con nueva fecha/hora');
  ok(reprogramada.cita && reprogramada.cita.qrToken === cita2.qrToken, 'reprogramar devuelve la cita actualizada');
  ok(cita2.qrToken !== qr1.token && cita2.qrCodigo !== qr1.codigo, 'reprogramar emite token y código nuevos');
  ok(!(await api.first('citas', 'qrToken', qr1.token)), 'token anterior queda invalidado');
  ok(!(await api.first('citas', 'qrCodigo', qr1.codigo)), 'código anterior queda invalidado');
  const inicio2 = new Date(fecha2 + 'T16:30:00').getTime();
  igual(Number(cita2.qrExpira) - inicio2, 24 * 3600000, 'nuevo vencimiento sigue la nueva fecha/hora');

  await api.put('citas', reprogramada.anterior);
  const cita3 = await api.get('citas', idCita);
  ok(cita3.fecha === fecha1 && cita3.hora === '10:00', 'deshacer restaura fecha/hora');
  ok(cita3.qrToken === qr1.token && cita3.qrCodigo === qr1.codigo, 'deshacer restaura token/código anteriores');
  igual(Number(cita3.qrExpira), Number(cita1.qrExpira), 'deshacer restaura vencimiento anterior');

  const mensaje = QR.mensajePase(cita1, 'AHA Spa');
  for (const parte of ['AHA Spa', 'Cliente QR', 'Corte', qr1.codigo, 'Vence:', '10:00']) {
    ok(mensaje.includes(parte), 'mensaje del pase incluye ' + parte);
  }
  igual(await QR._negocio(), 'AHA Spa 2', 'pase usa el nombre del negocio configurado');

  const platformSrc = fs.readFileSync(path.join(ROOT, 'core', 'platform.js'), 'utf8');
  const nativeSrc = fs.readFileSync(path.join(ROOT, 'core', 'native.js'), 'utf8');
  const javaSrc = fs.readFileSync(path.join(ROOT, 'mobile', 'android', 'app', 'src', 'main', 'java', 'com', 'ahacitas', 'app', 'AhaNativeBridge.java'), 'utf8');
  ok(platformSrc.includes('async function compartirPaseArchivo'), 'plataforma expone compartirPaseArchivo');
  ok(nativeSrc.includes('compartirPase'), 'AHA_NATIVE expone compartirPase');
  ok(javaSrc.includes('public void compartir') && javaSrc.includes('Intent.ACTION_SEND') && javaSrc.includes('FileProvider.getUriForFile'), 'bridge Android comparte PNG por ACTION_SEND');
}

console.log(fallos === 0 ? '\nTODO OK\n' : `\n${fallos} FALLAS\n`);
process.exit(fallos === 0 ? 0 : 1);

