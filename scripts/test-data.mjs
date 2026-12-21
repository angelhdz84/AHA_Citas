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
  'core/db.js',
  'core/auditoria.js',
  'project.config.js',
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

console.log(fallos === 0 ? '\nTODO OK\n' : `\n${fallos} FALLAS\n`);
process.exit(fallos === 0 ? 0 : 1);

