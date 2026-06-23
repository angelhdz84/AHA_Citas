window.appRouter = {
  async init() {
    await this.seedDemoData();
    await window.iaJutia.init();
    await window.iaJutia.indexarClientes();
    const tablas = PROJECT_CONFIG.db.tables;
    for (const t of tablas) {
      try { await db[t].toArray(); } catch { }
    }
    const citasHoy = await dbLocal.where('citas', 'fecha', hoy());
    if (citasHoy.length > 0) {
      const pendientes = citasHoy.filter(c => c.estado === 'pendiente' || !c.estado).length;
      if (pendientes > 0) {
        mostrarToast('bi-calendar', 'Citas pendientes', `${pendientes} cita(s) hoy por atender`, 'alert-warning', 4000);
      }
    }
  },

  async seedDemoData() {
    const seeded = await dbLocal.first('configuracion', 'clave', 'seed_done');
    if (seeded) return;

    const clientes = [
      { nombre: 'María García', telefono: '555-0101', email: 'maria@email.com', direccion: 'Av. Principal 123', notas: 'Cliente frecuente', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Juan López', telefono: '555-0102', email: 'juan@email.com', direccion: 'Calle Secundaria 456', notas: '', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Ana Martínez', telefono: '555-0103', email: 'ana@email.com', direccion: 'Blvd. Central 789', notas: 'Alérgica a ciertos tintes', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Carlos Rodríguez', telefono: '555-0104', email: 'carlos@email.com', direccion: 'Plaza Mayor 234', notas: '', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() },
      { nombre: 'Laura Sánchez', telefono: '555-0105', email: 'laura@email.com', direccion: 'Jardines del Valle 567', notas: 'Prefiere horario matutino', totalVisitas: 0, totalGastado: 0, creadoEn: new Date().toISOString() }
    ];

    const servicios = [
      { nombre: 'Corte de Cabello', descripcion: 'Corte clásico o moderno', categoria: 'Corte', duracion: 30, precio: 250, activo: true },
      { nombre: 'Corte y Barba', descripcion: 'Corte completo + arreglo de barba', categoria: 'Corte', duracion: 45, precio: 350, activo: true },
      { nombre: 'Tinte Completo', descripcion: 'Coloración completa con productos profesionales', categoria: 'Tinte', duracion: 90, precio: 800, activo: true },
      { nombre: 'Manicure', descripcion: 'Manicure clásico con esmaltado', categoria: 'Uñas', duracion: 45, precio: 350, activo: true },
      { nombre: 'Pedicure', descripcion: 'Pedicure completo con tratamiento', categoria: 'Uñas', duracion: 45, precio: 400, activo: true },
      { nombre: 'Facial Básico', descripcion: 'Limpieza facial profunda', categoria: 'Facial', duracion: 60, precio: 500, activo: true }
    ];

    const profesionales = [
      { nombre: 'Ana Pérez', especialidad: 'Estilista', activo: true },
      { nombre: 'Carlos Gómez', especialidad: 'Barbero', activo: true },
      { nombre: 'Laura Díaz', especialidad: 'Manicurista', activo: true }
    ];

    const idsClientes = await db.clientes.bulkAdd(clientes, { allKeys: true });
    const idsServicios = await db.servicios.bulkAdd(servicios, { allKeys: true });
    const idsProfesionales = await db.profesionales.bulkAdd(profesionales, { allKeys: true });

    const d = (offset) => { const dd = new Date(); dd.setDate(dd.getDate()+offset); return dd.toISOString().split('T')[0]; };

    const citas = [
      { clienteId: idsClientes[2], clienteNombre: 'Ana Martínez', servicioId: idsServicios[2], servicioNombre: 'Tinte Completo', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(-1), hora: '14:00', duracion: 90, monto: 800, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[3], clienteNombre: 'Carlos Rodríguez', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(-1), hora: '16:00', duracion: 30, monto: 250, estado: 'completada', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[0], clienteNombre: 'María García', servicioId: idsServicios[0], servicioNombre: 'Corte de Cabello', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: hoy(), hora: '10:00', duracion: 30, monto: 250, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[1], clienteNombre: 'Juan López', servicioId: idsServicios[1], servicioNombre: 'Corte y Barba', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: hoy(), hora: '11:30', duracion: 45, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[4], clienteNombre: 'Laura Sánchez', servicioId: idsServicios[3], servicioNombre: 'Manicure', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(1), hora: '16:00', duracion: 45, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[0], clienteNombre: 'María García', servicioId: idsServicios[4], servicioNombre: 'Pedicure', profesionalId: idsProfesionales[2], profesionalNombre: 'Laura Díaz', fecha: d(2), hora: '09:00', duracion: 45, monto: 400, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[2], clienteNombre: 'Ana Martínez', servicioId: idsServicios[5], servicioNombre: 'Facial Básico', profesionalId: idsProfesionales[0], profesionalNombre: 'Ana Pérez', fecha: d(3), hora: '15:00', duracion: 60, monto: 500, estado: 'pendiente', creadoEn: new Date().toISOString() },
      { clienteId: idsClientes[1], clienteNombre: 'Juan López', servicioId: idsServicios[1], servicioNombre: 'Corte y Barba', profesionalId: idsProfesionales[1], profesionalNombre: 'Carlos Gómez', fecha: d(4), hora: '12:00', duracion: 45, monto: 350, estado: 'pendiente', creadoEn: new Date().toISOString() }
    ];
    await db.citas.bulkAdd(citas);

    const notificaciones = [
      { tipo: 'sistema', titulo: 'Demo', mensaje: 'Datos demo cargados. Explora la app.', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Cita recordatorio', mensaje: 'María García - Corte de Cabello a las 10:00', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Cita recordatorio', mensaje: 'Juan López - Corte y Barba a las 11:30', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'pago', titulo: 'Ingreso registrado', mensaje: 'Tinte Completo - Ana Martínez - completada', leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Cita recordatorio', mensaje: 'María García - Pedicure el ' + d(2), leida: false, creadoEn: new Date().toISOString() },
      { tipo: 'cita', titulo: 'Cita próxima', mensaje: 'Ana Martínez - Facial Básico el ' + d(3), leida: false, creadoEn: new Date().toISOString() }
    ];
    await db.notificaciones.bulkAdd(notificaciones);

    await db.configuracion.put({ clave: 'seed_done', valor: 'true' });
    await db.configuracion.put({ clave: 'nombre_negocio', valor: 'AHA Citas Demo' });
    await db.configuracion.put({ clave: 'apertura', valor: '09:00' });
    await db.configuracion.put({ clave: 'cierre', valor: '18:00' });
    await db.configuracion.put({ clave: 'duracion', valor: '60' });
    await db.configuracion.put({ clave: 'intervalo', valor: '30' });
  }
};

function navegarA(modulo) {
  const event = new CustomEvent('navegar-a', { detail: modulo });
  document.dispatchEvent(event);
}
