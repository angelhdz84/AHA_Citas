window.iaJutia = {
  index: null,
  listo: false,

  async init() {
    if (typeof FlexSearch === 'undefined') {
      console.warn('FlexSearch no disponible');
      return;
    }
    this.index = new FlexSearch({
      doc: {
        id: 'id',
        field: ['nombre', 'telefono', 'email']
      },
      tokenize: 'forward',
      cache: true
    });
    this.listo = true;
  },

  async indexarClientes() {
    if (!this.listo || !this.index) return;
    const clientes = await dbLocal.getAll('clientes');
    for (const c of clientes) {
      this.index.add(c);
    }
  },

  buscar(query, limit = 10) {
    if (!this.listo || !this.index || !query) return [];
    return this.index.search(query, limit) || [];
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
    const citas = historial || await dbLocal.getAll('citas');
    const porDia = agruparPor(citas, 'fecha');
    const dias = Object.keys(porDia);
    if (dias.length < 2) return { confianza: 'baja', promedio: 0 };
    const promedios = dias.map(d => porDia[d].length);
    const suma = promedios.reduce((a, b) => a + b, 0);
    const promedio = Math.round(suma / promedios.length);
    return { confianza: promedios.length > 5 ? 'alta' : 'media', promedio };
  }
};
