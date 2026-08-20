window.iaJutia = {
  indexClientes: null,
  indexProfesionales: null,
  indexServicios: null,
  indexCitas: null,
  _cacheadoClientes: false,
  _cacheadoProfesionales: false,
  _cacheadoServicios: false,
  _cacheadoCitas: false,
  listo: false,

  async init() {
    if (typeof FlexSearch === 'undefined') {
      console.warn('FlexSearch no disponible');
      return;
    }
    this.indexClientes = new FlexSearch({
      doc: { id: 'id', field: ['nombre', 'nombreNorm', 'telefono', 'email'] },
      tokenize: 'forward',
      threshold: 20,
      resolution: 3,
      cache: true
    });
    this.indexProfesionales = new FlexSearch({
      doc: { id: 'id', field: ['nombre', 'nombreNorm', 'especialidad'] },
      tokenize: 'forward',
      threshold: 20,
      resolution: 3,
      cache: true
    });
    this.indexServicios = new FlexSearch({
      doc: { id: 'id', field: ['nombre', 'nombreNorm', 'descripcion', 'categoria'] },
      tokenize: 'forward',
      threshold: 20,
      resolution: 3,
      cache: true
    });
    this.indexCitas = new FlexSearch({
      doc: { id: 'id', field: ['clienteNombre', 'clienteNombreNorm', 'servicioNombre', 'profesionalNombre', 'fecha', 'hora', 'notas'] },
      tokenize: 'forward',
      threshold: 20,
      resolution: 3,
      cache: true
    });
    // Reindexar entidad afectada cuando un módulo guarda/elimina datos
    window.addEventListener('modulo-refresh', (e) => {
      const tabla = e && e.detail;
      if (tabla && this.listo) this.reindexarEntidad(tabla);
    });
    this.listo = true;
  },

  /* Normalización: minúsculas + sin acentos/diacríticos */
  _normalizar(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  },

  _conNorm(entidad, campo) {
    const e = { ...entidad };
    if (e[campo]) e[campo + 'Norm'] = this._normalizar(e[campo]);
    return e;
  },

  async indexarTodo(forzar) {
    if (!this.listo) return;
    await Promise.all([
      this.indexarClientes(forzar),
      this.indexarProfesionales(forzar),
      this.indexarServicios(forzar),
      this.indexarCitas(forzar)
    ]);
  },

  async indexarClientes(forzar) {
    if (!this.listo || !this.indexClientes) return;
    if (this._cacheadoClientes && !forzar) return;
    const clientes = await dbLocal.getAll('clientes');
    for (const c of clientes) this.indexClientes.add(this._conNorm(c, 'nombre'));
    this._cacheadoClientes = true;
  },

  async indexarProfesionales(forzar) {
    if (!this.listo || !this.indexProfesionales) return;
    if (this._cacheadoProfesionales && !forzar) return;
    const profesionales = await dbLocal.getAll('profesionales');
    for (const p of profesionales) this.indexProfesionales.add(this._conNorm(p, 'nombre'));
    this._cacheadoProfesionales = true;
  },

  async indexarServicios(forzar) {
    if (!this.listo || !this.indexServicios) return;
    if (this._cacheadoServicios && !forzar) return;
    const servicios = await dbLocal.getAll('servicios');
    for (const s of servicios) this.indexServicios.add(this._conNorm({ ...s, descripcion: s.descripcion || '' }, 'nombre'));
    this._cacheadoServicios = true;
  },

  async indexarCitas(forzar) {
    if (!this.listo || !this.indexCitas) return;
    if (this._cacheadoCitas && !forzar) return;
    const citas = await dbLocal.getAll('citas');
    for (const c of citas) this.indexCitas.add(this._conNorm(c, 'clienteNombre'));
    this._cacheadoCitas = true;
  },

  /* Reindexar una entidad concreta tras cambios (modulo-refresh) */
  async reindexarEntidad(tabla) {
    if (!this.listo) return;
    if (tabla === 'clientes') {
      this.indexClientes = new FlexSearch({
        doc: { id: 'id', field: ['nombre', 'nombreNorm', 'telefono', 'email'] },
        tokenize: 'forward', threshold: 20, resolution: 3, cache: true
      });
      this._cacheadoClientes = false;
      await this.indexarClientes(true);
    } else if (tabla === 'profesionales') {
      this.indexProfesionales = new FlexSearch({
        doc: { id: 'id', field: ['nombre', 'nombreNorm', 'especialidad'] },
        tokenize: 'forward', threshold: 20, resolution: 3, cache: true
      });
      this._cacheadoProfesionales = false;
      await this.indexarProfesionales(true);
    } else if (tabla === 'servicios') {
      this.indexServicios = new FlexSearch({
        doc: { id: 'id', field: ['nombre', 'nombreNorm', 'descripcion', 'categoria'] },
        tokenize: 'forward', threshold: 20, resolution: 3, cache: true
      });
      this._cacheadoServicios = false;
      await this.indexarServicios(true);
    } else if (tabla === 'citas') {
      this.indexCitas = new FlexSearch({
        doc: { id: 'id', field: ['clienteNombre', 'clienteNombreNorm', 'servicioNombre', 'profesionalNombre', 'fecha', 'hora', 'notas'] },
        tokenize: 'forward', threshold: 20, resolution: 3, cache: true
      });
      this._cacheadoCitas = false;
      await this.indexarCitas(true);
    }
  },

  buscar(query, limit = 10) {
    if (!this.listo || !query) return [];
    const porTipo = 6;
    const q = this._normalizar(query);
    if (!q) return [];
    const clientes = (this.indexClientes?.search(q, porTipo) || []).map(r => ({ ...r, _tipo: 'cliente' }));
    const profesionales = (this.indexProfesionales?.search(q, porTipo) || []).map(r => ({ ...r, _tipo: 'profesional' }));
    const servicios = (this.indexServicios?.search(q, porTipo) || []).map(r => ({ ...r, _tipo: 'servicio' }));
    const citas = (this.indexCitas?.search(q, porTipo) || []).map(r => ({ ...r, _tipo: 'cita' }));

    const hoyISO = hoy();
    const score = (r) => {
      const n = (r.nombreNorm || r.clienteNombreNorm || '').indexOf(q) >= 0;
      const e = (r.email || '').toLowerCase().indexOf(q) >= 0;
      const t = (r.telefono || '').toLowerCase().indexOf(q) >= 0;
      const esp = (r.especialidad || '').toLowerCase().indexOf(q) >= 0;
      const cat = (r.categoria || '').toLowerCase().indexOf(q) >= 0;
      const desc = (r.descripcion || '').toLowerCase().indexOf(q) >= 0;
      const sn = (r.servicioNombre || '').toLowerCase().indexOf(q) >= 0;
      const pn = (r.profesionalNombre || '').toLowerCase().indexOf(q) >= 0;
      const no = (r.notas || '').toLowerCase().indexOf(q) >= 0;
      let s = 0;
      if (r._tipo === 'cliente') {
        if (n) s += 3;
        if (t) s += 2;
        if (e) s += 1;
        if (r.totalVisitas > 0) s += 1;
      } else if (r._tipo === 'profesional') {
        if (n) s += 3;
        if (esp) s += 2;
      } else if (r._tipo === 'servicio') {
        if (n) s += 3;
        if (cat) s += 2;
        if (desc) s += 1;
      } else if (r._tipo === 'cita') {
        if ((r.clienteNombreNorm || '').indexOf(q) >= 0 || pn) s += 3;
        if (sn) s += 2;
        if (r.fecha && r.fecha >= hoyISO) s += 1;
        if (no) s += 1;
      }
      return s;
    };

    const todos = [...clientes, ...profesionales, ...servicios, ...citas]
      .map(r => ({ ...r, _score: score(r) }))
      .filter(r => r._score > 0)
      .sort((a, b) => b._score - a._score);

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