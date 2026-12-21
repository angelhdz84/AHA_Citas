/* ============================================================
 * AHA Citas — Esquema SQLite (fuente única de verdad)
 * ------------------------------------------------------------
 * - Sin ES modules: se expone como window.AHA_SCHEMA.
 * - Dinero SIEMPRE en centavos (INTEGER). La capa de datos
 *   convierte a pesos en el borde (`monto` <-> `montoCentavos`).
 * - Fechas: TEXT 'YYYY-MM-DD' (fecha) y 'HH:MM' (hora) para
 *   compatibilidad con los módulos; además `inicio`/`fin` en
 *   epoch ms para ordenar y calcular expiración de QR.
 * - Migraciones por PRAGMA user_version.
 * ============================================================ */
window.AHA_SCHEMA = {
  version: 3,
  nombreBase: 'aha_citas',

  /* Campos JS por tabla. `id` se maneja aparte (INTEGER PK). */
  tablas: {
    clientes: {
      campos: ['nombre', 'nombreNorm', 'telefono', 'email', 'direccion', 'notas', 'avatar',
        'totalVisitas', 'totalGastado', 'creadoEn', 'actualizadoEn'],
      dinero: { totalGastado: 'totalGastadoCentavos' }
    },
    servicios: {
      campos: ['nombre', 'nombreNorm', 'categoria', 'categoriaIcono', 'descripcion', 'duracion',
        'precio', 'activo', 'creadoEn', 'actualizadoEn'],
      dinero: { precio: 'precioCentavos' }
    },
    profesionales: {
      campos: ['nombre', 'nombreNorm', 'especialidad', 'avatar', 'activo', 'creadoEn', 'actualizadoEn'],
      dinero: {}
    },
    citas: {
      campos: ['clienteId', 'clienteNombre', 'clienteAvatar', 'profesionalId', 'profesionalNombre',
        'servicioId', 'servicioNombre', 'fecha', 'hora', 'duracion', 'estado',
        'monto', 'descuento', 'descuentoMotivo', 'notas', 'origen',
        'qrToken', 'qrCodigo', 'qrEmitidoEn', 'qrExpira', 'qrUsadoEn', 'qrUsadoPor', 'confirmadaPor',
        'inicio', 'fin', 'creadoEn', 'actualizadoEn'],
      dinero: { monto: 'montoCentavos', descuento: 'descuentoCentavos' }
    },
    pagos: {
      campos: ['citaId', 'tipo', 'monto', 'propina', 'metodo', 'empleadoId', 'empleadoNombre',
        'referencia', 'nota', 'fechaOperativa', 'cajaId', 'creadoEn',
        'anuladoEn', 'anuladoPor', 'anulaA'],
      dinero: { monto: 'montoCentavos', propina: 'propinaCentavos' }
    },
    empleados: {
      campos: ['nombre', 'nombreNorm', 'pinHash', 'pinSalt', 'rol', 'activo',
        'intentosFallidos', 'bloqueadoHasta', 'ultimoAcceso', 'creadoEn', 'actualizadoEn'],
      dinero: {}
    },
    caja_dias: {
      pk: 'fechaOperativa',
      campos: ['abiertaEn', 'abiertaPor', 'abiertaPorNombre',
        'cerradaEn', 'cerradaPor', 'cerradaPorNombre',
        'fondo', 'contado', 'diferencia', 'notas'],
      dinero: { fondo: 'fondoCentavos', contado: 'contadoCentavos', diferencia: 'diferenciaCentavos' }
    },
    caja_participacion: {
      campos: ['fechaOperativa', 'empleadoId', 'primeroEn', 'ultimoEn'],
      dinero: {}
    },
    configuracion: {
      /* Clave natural: una fila por ajuste, sin duplicados */
      pk: 'clave',
      campos: ['valor'],
      dinero: {}
    },
    notificaciones: {
      campos: ['tipo', 'titulo', 'mensaje', 'leida', 'creadoEn'],
      dinero: {}
    },
    historial: {
      campos: ['clienteId', 'tipo', 'descripcion', 'creadoEn'],
      dinero: {}
    },
    auditoria: {
      campos: ['empleadoId', 'empleadoNombre', 'accion', 'entidad', 'entidadId', 'detalle', 'creadoEn'],
      dinero: {}
    }
  },

  /* Índices: se crean junto con la tabla. */
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_clientes_nombre ON clientes(nombre)',
    'CREATE INDEX IF NOT EXISTS idx_citas_fecha ON citas(fecha)',
    'CREATE INDEX IF NOT EXISTS idx_citas_estado ON citas(estado)',
    'CREATE INDEX IF NOT EXISTS idx_citas_cliente ON citas(clienteId)',
    'CREATE INDEX IF NOT EXISTS idx_citas_profesional ON citas(profesionalId)',
    'CREATE INDEX IF NOT EXISTS idx_citas_inicio ON citas(inicio)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_citas_qr ON citas(qrToken) WHERE qrToken IS NOT NULL',
    'CREATE INDEX IF NOT EXISTS idx_citas_qrcodigo ON citas(qrCodigo)',
    'CREATE INDEX IF NOT EXISTS idx_pagos_cita ON pagos(citaId)',
    'CREATE INDEX IF NOT EXISTS idx_pagos_dia ON pagos(fechaOperativa)',
    'CREATE INDEX IF NOT EXISTS idx_pagos_caja ON pagos(cajaId)',
    'CREATE INDEX IF NOT EXISTS idx_pagos_creado ON pagos(creadoEn)',
    'CREATE INDEX IF NOT EXISTS idx_notif_leida ON notificaciones(leida)',
    'CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria(creadoEn)',
    'CREATE INDEX IF NOT EXISTS idx_auditoria_accion ON auditoria(accion)',
    'CREATE INDEX IF NOT EXISTS idx_auditoria_entidad ON auditoria(entidad)'
  ],

  /* Pasos para bases ya creadas en una versión anterior. */
  migraciones: {
    2: [
      'ALTER TABLE citas ADD COLUMN qrCodigo TEXT'
    ],
    3: []
  },

  /* DDL de la versión 1. Orden importa por las claves foráneas. */
  ddl: [
    `CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      nombreNorm TEXT,
      telefono TEXT,
      email TEXT,
      direccion TEXT,
      notas TEXT,
      avatar TEXT,
      totalVisitas INTEGER DEFAULT 0,
      totalGastadoCentavos INTEGER DEFAULT 0,
      creadoEn INTEGER NOT NULL,
      actualizadoEn INTEGER
    )`,

    `CREATE TABLE IF NOT EXISTS servicios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      nombreNorm TEXT,
      categoria TEXT,
      categoriaIcono TEXT,
      descripcion TEXT,
      duracion INTEGER DEFAULT 30,
      precioCentavos INTEGER DEFAULT 0,
      activo INTEGER DEFAULT 1,
      creadoEn INTEGER NOT NULL,
      actualizadoEn INTEGER
    )`,

    `CREATE TABLE IF NOT EXISTS profesionales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      nombreNorm TEXT,
      especialidad TEXT,
      avatar TEXT,
      activo INTEGER DEFAULT 1,
      creadoEn INTEGER NOT NULL,
      actualizadoEn INTEGER
    )`,

    `CREATE TABLE IF NOT EXISTS empleados (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      nombreNorm TEXT,
      pinHash TEXT,
      pinSalt TEXT,
      rol TEXT NOT NULL DEFAULT 'empleado',
      activo INTEGER DEFAULT 1,
      intentosFallidos INTEGER DEFAULT 0,
      bloqueadoHasta INTEGER,
      ultimoAcceso INTEGER,
      creadoEn INTEGER NOT NULL,
      actualizadoEn INTEGER
    )`,

    `CREATE TABLE IF NOT EXISTS citas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      clienteId INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
      clienteNombre TEXT,
      clienteAvatar TEXT,
      profesionalId INTEGER REFERENCES profesionales(id) ON DELETE SET NULL,
      profesionalNombre TEXT,
      servicioId INTEGER REFERENCES servicios(id) ON DELETE SET NULL,
      servicioNombre TEXT,
      fecha TEXT NOT NULL,
      hora TEXT NOT NULL,
      duracion INTEGER DEFAULT 30,
      estado TEXT NOT NULL DEFAULT 'pendiente',
      montoCentavos INTEGER DEFAULT 0,
      descuentoCentavos INTEGER DEFAULT 0,
      descuentoMotivo TEXT,
      notas TEXT,
      origen TEXT DEFAULT 'manual',
      qrToken TEXT,
      qrCodigo TEXT,
      qrEmitidoEn INTEGER,
      qrExpira INTEGER,
      qrUsadoEn INTEGER,
      qrUsadoPor TEXT,
      confirmadaPor TEXT,
      inicio INTEGER,
      fin INTEGER,
      creadoEn INTEGER NOT NULL,
      actualizadoEn INTEGER
    )`,

    `CREATE TABLE IF NOT EXISTS caja_dias (
      fechaOperativa TEXT PRIMARY KEY,
      abiertaEn INTEGER NOT NULL,
      abiertaPor INTEGER,
      abiertaPorNombre TEXT,
      cerradaEn INTEGER,
      cerradaPor INTEGER,
      cerradaPorNombre TEXT,
      fondoCentavos INTEGER DEFAULT 0,
      contadoCentavos INTEGER,
      diferenciaCentavos INTEGER,
      notas TEXT
    )`,

    `CREATE TABLE IF NOT EXISTS pagos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      citaId INTEGER REFERENCES citas(id) ON DELETE CASCADE,
      tipo TEXT NOT NULL CHECK (tipo IN ('anticipo', 'pago', 'abono', 'reembolso')),
      montoCentavos INTEGER NOT NULL,
      propinaCentavos INTEGER DEFAULT 0,
      metodo TEXT NOT NULL CHECK (metodo IN ('efectivo', 'terminal', 'transferencia')),
      empleadoId INTEGER,
      empleadoNombre TEXT,
      referencia TEXT,
      nota TEXT,
      fechaOperativa TEXT NOT NULL,
      cajaId TEXT,
      creadoEn INTEGER NOT NULL,
      anuladoEn INTEGER,
      anuladoPor TEXT,
      anulaA INTEGER REFERENCES pagos(id)
    )`,

    `CREATE TABLE IF NOT EXISTS caja_participacion (
      fechaOperativa TEXT NOT NULL,
      empleadoId INTEGER NOT NULL,
      primeroEn INTEGER,
      ultimoEn INTEGER,
      PRIMARY KEY (fechaOperativa, empleadoId)
    )`,

    `CREATE TABLE IF NOT EXISTS configuracion (
      clave TEXT PRIMARY KEY,
      valor TEXT
    )`,

    `CREATE TABLE IF NOT EXISTS notificaciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT,
      titulo TEXT,
      mensaje TEXT,
      leida INTEGER DEFAULT 0,
      creadoEn INTEGER NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS historial (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      clienteId INTEGER,
      tipo TEXT,
      descripcion TEXT,
      creadoEn INTEGER NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS auditoria (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleadoId INTEGER,
      empleadoNombre TEXT,
      accion TEXT NOT NULL,
      entidad TEXT,
      entidadId TEXT,
      detalle TEXT,
      creadoEn INTEGER NOT NULL
    )`
  ],

  /*
   * Configuración por defecto. `valor` es TEXT; los tipos se
   * interpretan en core/config.js (numero, texto, booleano, hora).
   */
  configDefault: {
    'negocio.nombre': 'AHA Citas',
    'negocio.moneda': 'MXN',
    'negocio.horaCorte': '16:00',
    'qr.expiracionHoras': '24',
    'qr.codigoCorto': '1',
    'qr.reenvioInvalida': '1',
    'cobro.descuentos': '1',
    'cobro.propina': '1',
    'cobro.anticipo': '1',
    'cobro.metodos': 'efectivo,terminal,transferencia',
    'reembolso.soloAdmin': '1',
    'reembolso.ventanaDias': '30',
    'seguridad.sesionMinutos': '30',
    'seguridad.intentosMax': '3',
    'seguridad.bloqueoMinutos': '5',
    'auditoria.retenerDias': '180',
    'impresion.anchoMm': '80',
    'impresion.imprimirAlCobrar': '0',
    'respaldo.recordatorioDias': '7',
    'respaldo.autoAlCerrarCaja': '1',
    'datos.demoActivo': '1'
  }
};
