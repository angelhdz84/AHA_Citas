#!/usr/bin/env node
// scripts/test-data.mjs — Prueba de humo de la capa SQLite sin emulador.
// Usa el SQLite nativo de Node 24 (node:sqlite) como driver de reemplazo.
// Verifica: esquema, migraciones, dinero en centavos, PK natural de
// configuración, ganchos de citas y consumo de QR de un solo uso.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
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
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
sandbox.__driverPrueba = driver;

const archivos = [
  'core/data/schema.js',
  'core/data/drivers.js',
  'core/data/db.js',
  'core/db.js'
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
igual(sqlite.prepare('PRAGMA user_version').get().user_version, 2, 'user_version = 2');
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

console.log(fallos === 0 ? '\nTODO OK\n' : `\n${fallos} FALLAS\n`);
process.exit(fallos === 0 ? 0 : 1);

