window.iaJutia = {
  indexClientes: null,
  indexProfesionales: null,
  indexServicios: null,
  indexCitas: null,
  _cacheado: false,
  listo: false,

  async init() {
    if (typeof FlexSearch === 'undefined') {
      console.warn('FlexSearch no disponible');
      return;
    }
    this.indexClientes = new FlexSearch({
      doc: { id: 'id', field: ['nombre', 'telefono', 'email'] },
      tokenize: 'forward',
      cache: true
    });
    this.indexProfesionales = new FlexSearch({
      doc: { id: 'id', field: ['nombre', 'especialidad'] },
      tokenize: 'forward',
      cache: true
    });
    this.indexServicios = new FlexSearch({
      doc: { id: 'id', field: ['nombre', 'descripcion', 'categoria'] },
      tokenize: 'forward',
      cache: true
    });
    this.indexCitas = new FlexSearch({
      doc: { id: 'id', field: ['clienteNombre', 'servicioNombre', 'profesionalNombre', 'fecha', 'hora', 'notas'] },
      tokenize: 'forward',
      cache: true
    });
    this.listo = true;
  },

  async indexarTodo(forzar) {
    if (!this.listo) return;
    if (this._cacheado && !forzar) return;
    const [clientes, profesionales, servicios, citas] = await Promise.all([
      dbLocal.getAll('clientes'),
      dbLocal.getAll('profesionales'),
      dbLocal.getAll('servicios'),
      dbLocal.getAll('citas')
    ]);
    if (this.indexClientes) { for (const c of clientes) this.indexClientes.add(c); }
    if (this.indexProfesionales) { for (const p of profesionales) this.indexProfesionales.add(p); }
    if (this.indexServicios) { for (const s of servicios) this.indexServicios.add({...s, descripcion: s.descripcion || ''}); }
    if (this.indexCitas) { for (const c of citas) this.indexCitas.add(c); }
    this._cacheado = true;
  },

  async indexarClientes() {
    if (!this.listo || !this.indexClientes) return;
    const clientes = await dbLocal.getAll('clientes');
    for (const c of clientes) this.indexClientes.add(c);
  },

  async indexarCitas() {
    if (!this.listo || !this.indexCitas) return;
    const citas = await dbLocal.getAll('citas');
    for (const c of citas) this.indexCitas.add(c);
  },

  buscar(query, limit = 10) {
    if (!this.listo || !query) return [];
    const porTipo = 4;
    const clientes = (this.indexClientes?.search(query, porTipo) || []).map(r => ({ ...r, _tipo: 'cliente' }));
    const profesionales = (this.indexProfesionales?.search(query, porTipo) || []).map(r => ({ ...r, _tipo: 'profesional' }));
    const servicios = (this.indexServicios?.search(query, porTipo) || []).map(r => ({ ...r, _tipo: 'servicio' }));
    const citas = (this.indexCitas?.search(query, porTipo) || []).map(r => ({ ...r, _tipo: 'cita' }));
    const todos = [...clientes, ...profesionales, ...servicios, ...citas];
    const vistos = new Set();
    return todos.filter(r => {
      const k = r._tipo + '-' + r.id;
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    }).slice(0, limit);
  },

  async estadisticas() {
    const clientes = await dbLocal.getAll('clientes');
    const citas = await dbLocal.getAll('citas');
    const servicios = await dbLocal.getAll('servicios');
    return {
      totalClientes: clientes.length,
      totalCitas: citas.length,
      totalServicios: servicios.length,
      citasHoy: citas.filter(c => c.fecha === hoy()).length,
      citasPendientes: citas.filter(c => c.estado === 'pendiente').length,
      ingresosHoy: citas.filter(c => c.fecha === hoy() && c.estado === 'completada').reduce((s, c) => s + (c.monto || 0), 0)
    };
  },

  async predecirOcupacion(historial) {
    try {
      const todas = historial || await dbLocal.getAll('citas');
      const hace30 = new Date(Date.now() - 30 * 864e5).toISOString().split('T')[0];
      const citas = todas.filter(c => c.fecha && c.fecha >= hace30);
      const porDia = agruparPor(citas, 'fecha');
      const dias = Object.keys(porDia).sort();
      if (dias.length < 2) return { confianza: 'baja', promedio: 0, porDiaSemana: {}, diaPico: '', diaValle: '' };
      const numDias = dias.length;
      const totalCitas = citas.length;
      const promedio = Math.round(totalCitas / numDias);
      const nombreDias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
      const acumPorDia = { 0:0, 1:0, 2:0, 3:0, 4:0, 5:0, 6:0 };
      const contPorDia = { 0:0, 1:0, 2:0, 3:0, 4:0, 5:0, 6:0 };
      for (const d of dias) {
        const dow = new Date(d).getDay();
        acumPorDia[dow] += porDia[d].length;
        contPorDia[dow]++;
      }
      const porDiaSemana = {};
      let maxP = 0, minP = Infinity, diaPico = '', diaValle = '';
      for (let i = 0; i < 7; i++) {
        const p = contPorDia[i] > 0 ? Math.round(acumPorDia[i] / contPorDia[i]) : 0;
        porDiaSemana[nombreDias[i]] = p;
        if (p > maxP) { maxP = p; diaPico = nombreDias[i]; }
        if (p > 0 && p < minP) { minP = p; diaValle = nombreDias[i]; }
      }
      const confianza = numDias > 15 ? 'alta' : numDias > 5 ? 'media' : 'baja';
      return { confianza, promedio, porDiaSemana, diaPico, diaValle, totalCitas, numDias };
    } catch (e) {
      console.warn('Error en predecirOcupacion:', e);
      return { confianza: 'baja', promedio: 0, porDiaSemana: {}, diaPico: '', diaValle: '' };
    }
  }
};
