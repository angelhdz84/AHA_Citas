window.appRouter = {
  async init() {
    await dbSql.abrir();
    await AHA_AUDIT.sinAuto(() => this.seedDemoData());
    if (!window.AHA_DISABLE_DEMO_SEED && window.AHA_AUTH) {
      await AHA_AUDIT.sinAuto(() => window.AHA_AUTH.sembrarDemo());
    }
    if (window.AHA_AUTH) await window.AHA_AUTH.iniciar();
    if (window.AHA_AUDIT) await window.AHA_AUDIT.purgarAntiguos();

    const citasHoy = await dbLocal.where('citas', 'fecha', await window.AHA_PERIODO.hoy());
    if (citasHoy.length > 0) {
      const pendientes = citasHoy.filter(c => c.estado === 'pendiente' || !c.estado).length;
      if (pendientes > 0) {
        mostrarToast('bi-calendar', 'Citas pendientes', `${pendientes} cita(s) hoy por atender`, 'alert-warning', 4000);
      }
    }

    // APK: recordatorios locales de citas (hoy/mañana) en background — no bloquea el arranque.
    // En web (file://) AHA_NATIVE es no-op.
    if (window.AHA_NATIVE && window.AHA_NATIVE.esNativo()) {
      window.AHA_NATIVE.agendarRecordatoriosCitas().catch(() => {});
    }
  },

  async seedDemoData() {
    // APK producción: arranque vacío (build-web inyecta aha-prod.js con esta bandera)
    if (window.AHA_DISABLE_DEMO_SEED) return;
    const seedRows = await dbLocal.getAll('configuracion');
    const hasSeedDone = seedRows.some(c => c.clave === 'seed_done');
    if (hasSeedDone && seedRows.some(c => c.clave === 'seed_done' && c.valor === 'true')) {
      // seed_done=true: ya sembrado; pero si las tablas de datos están vacías es un estado
      // corrupto (p.ej. "Recargar Datos Demo" a medias o import fallido) → re-sembrar
      const [clientes, citas] = await Promise.all([dbLocal.getAll('clientes'), dbLocal.getAll('citas')]);
      if (clientes.length > 0 || citas.length > 0) return;
      await db.configuracion.where('clave').equals('seed_done').delete();
    } else if (hasSeedDone) {
      // seed_done=false explícito (botón "Limpiar Datos"): no re-sembrar
      return;
    }

    const clientes = [
      { nombre: 'María García', telefono: '555-0101', email: 'maria@email.com', direccion: 'Av. Principal 123', notas: 'Cliente frecuente · prefiere los cortes clásicos', avatar: 'assets/avatars/maria.jpg', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Juan López', telefono: '555-0102', email: 'juan@email.com', direccion: 'Calle Secundaria 456', notas: 'Suele venir cada 3 semanas para corte y barba', avatar: 'assets/avatars/juan.jpg', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Ana Martínez', telefono: '555-0103', email: 'ana@email.com', direccion: 'Blvd. Central 789', notas: 'Alérgica a ciertos tintes · traer productos hipoalergénicos', avatar: 'assets/avatars/ana.jpg', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Carlos Rodríguez', telefono: '555-0104', email: 'carlos@email.com', direccion: 'Plaza Mayor 234', notas: '', avatar: 'assets/avatars/carlos.jpg', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Laura Sánchez', telefono: '555-0105', email: 'laura@email.com', direccion: 'Jardines del Valle 567', notas: 'Prefiere horario matutino · cliente referida', avatar: 'assets/avatars/laura.jpg', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Pedro Hernández', telefono: '555-0106', email: 'pedro@email.com', direccion: 'Calle Real 890', notas: 'Cliente nuevo · llegó por recomendación', avatar: 'assets/avatars/pedro.jpg', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Sofía Torres', telefono: '555-0107', email: 'sofia@email.com', direccion: 'Privada Robles 123', notas: '', avatar: '', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Miguel Ángel Ruiz', telefono: '555-0108', email: 'miguel@email.com', direccion: 'Av. Reforma 456', notas: 'Cliente corporativo · factura', avatar: '', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Diana Flores', telefono: '555-0109', email: 'diana@email.com', direccion: 'Callejón del Beso 789', notas: '', avatar: '', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Roberto Castillo', telefono: '555-0110', email: 'roberto@email.com', direccion: 'Paseo de la Loma 234', notas: 'Cliente desde la apertura', avatar: 'assets/avatars/roberto.jpg', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() }
    ];

    const servicios = [
      { nombre: 'Corte de Cabello', descripcion: 'Corte clásico o moderno', categoria: 'Corte', duracion: 30, precio: 250, activo: true },
      { nombre: 'Corte y Barba', descripcion: 'Corte completo + arreglo de barba', categoria: 'Corte', duracion: 45, precio: 350, activo: true },
      { nombre: 'Tinte Completo', descripcion: 'Coloración completa con productos profesionales', categoria: 'Tinte', duracion: 90, precio: 800, activo: true },
      { nombre: 'Manicure', descripcion: 'Manicure clásico con esmaltado', categoria: 'Uñas', duracion: 45, precio: 350, activo: true },
      { nombre: 'Pedicure', descripcion: 'Pedicure completo con tratamiento', categoria: 'Uñas', duracion: 45, precio: 400, activo: true },
      { nombre: 'Facial Básico', descripcion: 'Limpieza facial profunda con mascarilla', categoria: 'Facial', duracion: 60, precio: 500, activo: true },
      { nombre: 'Corte Infantil', descripcion: 'Corte para niños hasta 12 años', categoria: 'Corte', duracion: 20, precio: 180, activo: true },
      { nombre: 'Depilación Cejas', descripcion: 'Diseño y depilación profesional de cejas', categoria: 'Depilación', duracion: 15, precio: 150, activo: true },
      { nombre: 'Masaje Capilar', descripcion: 'Masaje revitalizante con aceites esenciales', categoria: 'Tratamiento', duracion: 30, precio: 350, activo: true },
      { nombre: 'Uñas Acrílicas', descripcion: 'Uñas esculpidas con gel y decoración', categoria: 'Uñas', duracion: 90, precio: 650, activo: true },
      { nombre: 'Depilación Facial', descripcion: 'Depilación con hilo de cejas y rostro', categoria: 'Depilación', duracion: 20, precio: 200, activo: true },
      { nombre: 'Maquillaje Social', descripcion: 'Maquillaje profesional para eventos', categoria: 'Maquillaje', duracion: 60, precio: 600, activo: true },
      { nombre: 'Spa de Manos', descripcion: 'Tratamiento spa de manos con parafina', categoria: 'Spa', duracion: 45, precio: 400, activo: true },
      { nombre: 'Aromaterapia', descripcion: 'Sesión de aromaterapia con aceites esenciales', categoria: 'Wellness', duracion: 45, precio: 450, activo: true }
    ];

    const profesionales = [
      { nombre: 'Ana Pérez', especialidad: 'Estilista', avatar: 'assets/avatars/ana-perez.jpg', activo: true },
      { nombre: 'Carlos Gómez', especialidad: 'Barbero', avatar: 'assets/avatars/carlos-gomez.jpg', activo: true },
      { nombre: 'Laura Díaz', especialidad: 'Manicurista', avatar: 'assets/avatars/laura-diaz.jpg', activo: true },
      { nombre: 'Martha Ríos', especialidad: 'Esteticista Facial', avatar: '', activo: true },
      { nombre: 'Roberto Vega', especialidad: 'Barbero Clásico', avatar: '', activo: true },
      { nombre: 'Lucía Méndez', especialidad: 'Colorista Senior', avatar: '', activo: true }
    ];

    const idsClientes = await db.clientes.bulkAdd(clientes, { allKeys: true });
    const idsServicios = await db.servicios.bulkAdd(servicios, { allKeys: true });
    const idsProfesionales = await db.profesionales.bulkAdd(profesionales, { allKeys: true });

    const d = (offset) => { const dd = new Date(); dd.setDate(dd.getDate()+offset); return dd.toISOString().split('T')[0]; };

    const citas = [
      // ── d-7 ──
      { clienteId: idsClientes[0], clienteNombre: 'María García', clienteAvatar: 'assets/avatars/maria.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(-7), hora: '10:00', duracion: 30, monto: 250, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[6], clienteNombre: 'Sofía Torres', clienteAvatar: '', servicioId: idsServicios[3], servicioNombre: 'Manicure', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(-7), hora: '11:30', duracion: 45, monto: 350, estado: 'completada', creadoEn: new Date().toISOString() },
      // ── d-6 ──
      { clienteId: idsClientes[3], clienteNombre: 'Carlos Rodríguez', clienteAvatar: 'assets/avatars/carlos.jpg', servicioId: idsServicios[1], servicioNombre: 'Corte y Barba', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(-6), hora: '09:00', duracion: 45, monto: 350, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[5], clienteNombre: 'Pedro Hernández', clienteAvatar: 'assets/avatars/pedro.jpg', servicioId: idsServicios[2], servicioNombre: 'Tinte Completo', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(-6), hora: '14:00', duracion: 90, monto: 800, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[1], clienteNombre: 'Juan López', clienteAvatar: 'assets/avatars/juan.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(-6), hora: '16:00', duracion: 30, monto: 250, estado: 'cancelada', creadoEn: new Date().toISOString() },
      // ── d-5 ──
      { clienteId: idsClientes[2], clienteNombre: 'Ana Martínez', clienteAvatar: 'assets/avatars/ana.jpg', servicioId: idsServicios[5], servicioNombre: 'Facial Básico', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(-5), hora: '10:00', duracion: 60, monto: 500, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[8], clienteNombre: 'Diana Flores', clienteAvatar: '', servicioId: idsServicios[9], servicioNombre: 'Uñas Acrílicas', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(-5), hora: '15:00', duracion: 90, monto: 650, estado: 'completada', creadoEn: new Date().toISOString() },
      // ── d-4 ──
      { clienteId: idsClientes[4], clienteNombre: 'Laura Sánchez', clienteAvatar: 'assets/avatars/laura.jpg', servicioId: idsServicios[3], servicioNombre: 'Manicure', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(-4), hora: '09:30', duracion: 45, monto: 350, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[9], clienteNombre: 'Roberto Castillo', clienteAvatar: 'assets/avatars/roberto.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(-4), hora: '11:00', duracion: 30, monto: 250, estado: 'completada', creadoEn: new Date().toISOString() },
      // ── d-3 ──
      { clienteId: idsClientes[7], clienteNombre: 'Miguel Ángel Ruiz', clienteAvatar: '', servicioId: idsServicios[1], servicioNombre: 'Corte y Barba', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(-3), hora: '12:00', duracion: 45, monto: 350, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[0], clienteNombre: 'María García', clienteAvatar: 'assets/avatars/maria.jpg', servicioId: idsServicios[4], servicioNombre: 'Pedicure', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(-3), hora: '14:30', duracion: 45, monto: 400, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[6], clienteNombre: 'Sofía Torres', clienteAvatar: '', servicioId: idsServicios[7], servicioNombre: 'Depilación Cejas', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(-3), hora: '16:00', duracion: 15, monto: 150, estado: 'cancelada', creadoEn: new Date().toISOString() },
      // ── d-2 ──
      { clienteId: idsClientes[5], clienteNombre: 'Pedro Hernández', clienteAvatar: 'assets/avatars/pedro.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(-2), hora: '10:00', duracion: 30, monto: 250, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[9], clienteNombre: 'Roberto Castillo', clienteAvatar: 'assets/avatars/roberto.jpg', servicioId: idsServicios[1], servicioNombre: 'Corte y Barba', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(-2), hora: '11:30', duracion: 45, monto: 350, estado: 'completada', creadoEn: new Date().toISOString() },
      // ── d-1 ──
      { clienteId: idsClientes[2], clienteNombre: 'Ana Martínez', clienteAvatar: 'assets/avatars/ana.jpg', servicioId: idsServicios[2], servicioNombre: 'Tinte Completo', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(-1), hora: '14:00', duracion: 90, monto: 800, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[3], clienteNombre: 'Carlos Rodríguez', clienteAvatar: 'assets/avatars/carlos.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(-1), hora: '16:00', duracion: 30, monto: 250, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[4], clienteNombre: 'Laura Sánchez', clienteAvatar: 'assets/avatars/laura.jpg', servicioId: idsServicios[5], servicioNombre: 'Facial Básico', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(-1), hora: '10:00', duracion: 60, monto: 500, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[1], clienteNombre: 'Juan López', clienteAvatar: 'assets/avatars/juan.jpg', servicioId: idsServicios[6], servicioNombre: 'Corte Infantil', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(-1), hora: '17:00', duracion: 20, monto: 180, estado: 'completada', creadoEn: new Date().toISOString() },
      // ── d+0 HOY ──
      { clienteId: idsClientes[2], clienteNombre: 'Ana Martínez', clienteAvatar: 'assets/avatars/ana.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(0), hora: '09:00', duracion: 30, monto: 250, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[0], clienteNombre: 'María García', clienteAvatar: 'assets/avatars/maria.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(0), hora: '10:00', duracion: 30, monto: 250, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[1], clienteNombre: 'Juan López', clienteAvatar: 'assets/avatars/juan.jpg', servicioId: idsServicios[1], servicioNombre: 'Corte y Barba', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(0), hora: '11:30', duracion: 45, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[6], clienteNombre: 'Sofía Torres', clienteAvatar: '', servicioId: idsServicios[3], servicioNombre: 'Manicure', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(0), hora: '13:00', duracion: 45, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[5], clienteNombre: 'Pedro Hernández', clienteAvatar: 'assets/avatars/pedro.jpg', servicioId: idsServicios[8], servicioNombre: 'Masaje Capilar', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(0), hora: '14:30', duracion: 30, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() },
      // ── d+1 ──
      { clienteId: idsClientes[4], clienteNombre: 'Laura Sánchez', clienteAvatar: 'assets/avatars/laura.jpg', servicioId: idsServicios[3], servicioNombre: 'Manicure', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(1), hora: '16:00', duracion: 45, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[9], clienteNombre: 'Roberto Castillo', clienteAvatar: 'assets/avatars/roberto.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(1), hora: '10:00', duracion: 30, monto: 250, estado: 'pendiente', creadoEn: new Date().toISOString() },
      // ── d+2 ──
      { clienteId: idsClientes[0], clienteNombre: 'María García', clienteAvatar: 'assets/avatars/maria.jpg', servicioId: idsServicios[4], servicioNombre: 'Pedicure', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(2), hora: '09:00', duracion: 45, monto: 400, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[7], clienteNombre: 'Miguel Ángel Ruiz', clienteAvatar: '', servicioId: idsServicios[1], servicioNombre: 'Corte y Barba', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(2), hora: '11:00', duracion: 45, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() },
      // ── d+3 ──
      { clienteId: idsClientes[2], clienteNombre: 'Ana Martínez', clienteAvatar: 'assets/avatars/ana.jpg', servicioId: idsServicios[5], servicioNombre: 'Facial Básico', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(3), hora: '15:00', duracion: 60, monto: 500, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[8], clienteNombre: 'Diana Flores', clienteAvatar: '', servicioId: idsServicios[9], servicioNombre: 'Uñas Acrílicas', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(3), hora: '10:00', duracion: 90, monto: 650, estado: 'pendiente', creadoEn: new Date().toISOString() },
      // ── d+4 ──
      { clienteId: idsClientes[1], clienteNombre: 'Juan López', clienteAvatar: 'assets/avatars/juan.jpg', servicioId: idsServicios[1], servicioNombre: 'Corte y Barba', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(4), hora: '12:00', duracion: 45, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[6], clienteNombre: 'Sofía Torres', clienteAvatar: '', servicioId: idsServicios[2], servicioNombre: 'Tinte Completo', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(4), hora: '09:00', duracion: 90, monto: 800, estado: 'pendiente', creadoEn: new Date().toISOString() },
      // ── d+6 ──
      { clienteId: idsClientes[5], clienteNombre: 'Pedro Hernández', clienteAvatar: 'assets/avatars/pedro.jpg', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(6), hora: '14:00', duracion: 30, monto: 250, estado: 'pendiente', creadoEn: new Date().toISOString() }
    ];
    const idsCitas = await db.citas.bulkAdd(citas, { allKeys: true });

    /* Cobros demo: cada cita completada genera su pago para que la caja,
       el dashboard y los reportes tengan datos reales desde el inicio. */
    const metodos = ['efectivo', 'terminal', 'transferencia'];
    const pagosDemo = [];
    let nPago = 0;
    for (let i = 0; i < citas.length; i++) {
      const c = citas[i];
      if (c.estado !== 'completada') continue;
      const cuando = new Date(c.fecha + 'T' + c.hora + ':00').getTime();
      pagosDemo.push({
        citaId: idsCitas[i],
        tipo: 'pago',
        monto: c.monto,
        propina: 0,
        metodo: metodos[nPago % metodos.length],
        empleadoId: null,
        empleadoNombre: 'Demo',
        referencia: '',
        nota: 'Cobro demo',
        fechaOperativa: await window.AHA_PERIODO.fechaOperativa(cuando),
        creadoEn: cuando
      });
      nPago++;
    }
    if (pagosDemo.length) await db.pagos.bulkAdd(pagosDemo);

    const completadas = citas.filter(c => c.estado === 'completada');
    const stats = {};
    completadas.forEach(c => {
      if (!stats[c.clienteId]) stats[c.clienteId] = { visitas: 0, gastado: 0 };
      stats[c.clienteId].visitas++;
      stats[c.clienteId].gastado += c.monto || 0;
    });
    for (const [id, s] of Object.entries(stats)) {
      await db.clientes.update(Number(id), { totalVisitas: s.visitas, totalGastado: s.gastado });
    }

    const notificaciones = [
      { tipo: 'sistema', titulo: 'Bienvenido a AHA Citas', mensaje: 'Datos demo cargados con 30+ citas de ejemplo. Explora todas las funciones.', leida: true, creadoEn: new Date(Date.now() - 86400000).toISOString() },
      { tipo: 'pago', titulo: 'Ingreso registrado', mensaje: 'Tinte Completo - Ana Martínez - $800 completado', leida: true, creadoEn: new Date(Date.now() - 86400000).toISOString() },
      { tipo: 'pago', titulo: 'Ingreso registrado', mensaje: 'Facial Básico - Laura Sánchez - $500 completado', leida: true, creadoEn: new Date(Date.now() - 86400000).toISOString() },
      { tipo: 'cita', titulo: 'Recordatorio automático', mensaje: 'María García - Corte de Cabello a las 10:00 hoy', leida: true, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Recordatorio automático', mensaje: 'Juan López - Corte y Barba a las 11:30 hoy', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Recordatorio automático', mensaje: 'Sofía Torres - Manicure a las 13:00 hoy', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Recordatorio', mensaje: 'Pedro Hernández - Masaje Capilar a las 14:30 hoy', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'pago', titulo: 'Resumen semanal', mensaje: 'Esta semana: 12 servicios completados, $4,650 en ingresos', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'sistema', titulo: 'Meta de clientes', mensaje: '¡Felicidades! Alcanzaste 10 clientes registrados esta semana.', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Cita próxima', mensaje: 'Laura Sánchez - Manicure mañana a las 16:00', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Cita próxima', mensaje: 'Ana Martínez - Facial Básico en 3 días', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'sistema', titulo: 'Consejo del día', mensaje: 'Recuerda confirmar las citas del día siguiente antes de cerrar.', leida: false, creadoEn: new Date().toISOString() }
    ];
    await db.notificaciones.bulkAdd(notificaciones);

    await db.configuracion.put({ clave: 'seed_done', valor: 'true' });
    await db.configuracion.put({ clave: 'nombre_negocio', valor: 'AHA Citas Demo' });
    await db.configuracion.put({ clave: 'apertura', valor: '09:00' });
    await db.configuracion.put({ clave: 'cierre', valor: '18:00' });
    await db.configuracion.put({ clave: 'duracion', valor: '60' });
    await db.configuracion.put({ clave: 'intervalo', valor: '30' });
    await db.configuracion.put({ clave: 'categoria_iconos', valor: {
      'Corte': 'bi-scissors',
      'Tinte': 'bi-palette',
      'Uñas': 'bi-hand-index-thumb',
      'Facial': 'bi-emoji-smile',
      'Depilación': 'bi-droplet',
      'Tratamiento': 'bi-heart-pulse',
      'Maquillaje': 'bi-paint-bucket',
      'Spa': 'bi-flower1',
      'Wellness': 'bi-heart-pulse'
    } });
  }
};

function navegarA(modulo, params) {
  const detail = params ? { modulo, params } : modulo;
  document.dispatchEvent(new CustomEvent('navegar-a', { detail }));
}
