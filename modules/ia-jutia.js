window.mod_ia_jutia = {
  async render() {
    const stats = await window.iaJutia.estadisticas();
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-robot" style="color:#8B5CF6;margin-right:8px"></i> IA Jutia</h2>
          <span class="text-xs font-medium px-2.5 py-1 rounded-full" style="background:rgba(139,92,246,0.12);color:#8B5CF6">Lite</span>
        </div>

        <div class="card-ds p-5">
          <h3 class="text-sm font-semibold mb-4" style="color:#374151">Búsqueda Inteligente</h3>
          <div style="position:relative">
            <i class="bi bi-search" style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#9CA3AF;font-size:14px"></i>
            <input type="text" id="jutia-busqueda" class="w-full pl-10 pr-12 py-2.5 rounded-lg text-sm" style="background:#fff;border:1px solid #E5E7EB;color:#1F2937;outline:none" placeholder="Buscar clientes, teléfonos, emails..." oninput="window.mod_ia_jutia.buscar(this.value)">
            <button class="text-sm font-medium px-3 py-1.5 rounded-lg transition-all" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:#1a6b4c;color:#fff" onclick="window.mod_ia_jutia.buscar(document.getElementById('jutia-busqueda')?.value)"><i class="bi bi-search"></i></button>
          </div>
          <div id="resultados-busqueda" class="mt-4 space-y-2"></div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-graph-up" style="color:#8B5CF6;margin-right:6px"></i> Estadísticas</h3>
            <div class="space-y-3">
              <div class="flex justify-between"><span style="color:#6B7280;font-size:13px">Total Clientes</span><span style="font-weight:600;color:#1F2937;font-size:14px">${stats.totalClientes}</span></div>
              <div class="flex justify-between"><span style="color:#6B7280;font-size:13px">Total Citas</span><span style="font-weight:600;color:#1F2937;font-size:14px">${stats.totalCitas}</span></div>
              <div class="flex justify-between"><span style="color:#6B7280;font-size:13px">Citas Hoy</span><span style="font-weight:600;color:#1F2937;font-size:14px">${stats.citasHoy}</span></div>
              <div class="flex justify-between"><span style="color:#6B7280;font-size:13px">Ingresos Hoy</span><span style="font-weight:600;color:#10B981;font-size:14px">${formatearMoneda(stats.ingresosHoy)}</span></div>
              <div class="flex justify-between"><span style="color:#6B7280;font-size:13px">Servicios</span><span style="font-weight:600;color:#1F2937;font-size:14px">${stats.totalServicios}</span></div>
            </div>
          </div>

          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-bar-chart" style="color:#8B5CF6;margin-right:6px"></i> Predicciones</h3>
            <div id="predicciones">
              <div class="flex justify-between items-center mb-3">
                <span style="color:#6B7280;font-size:13px">Ocupación promedio</span>
                <span class="font-semibold" style="color:#1F2937;font-size:14px" id="ocupacion-promedio">—</span>
              </div>
              <div style="width:100%;background:#E5E7EB;border-radius:9999px;height:10px">
                <div style="background:#1a6b4c;height:10px;border-radius:9999px;transition:all 0.5s" id="barra-ocupacion" style="width:0%"></div>
              </div>
              <div class="flex justify-between items-center mt-3">
                <span style="color:#6B7280;font-size:13px">Confianza</span>
                <span class="text-xs font-medium px-2.5 py-1 rounded-full" style="background:#F3F4F6;color:#6B7280" id="confianza-prediccion">—</span>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  },

  async buscar(query) {
    if (!query || query.length < 2) {
      const c = document.getElementById('resultados-busqueda');
      if (c) c.innerHTML = '';
      return;
    }
    const resultados = window.iaJutia.buscar(query);
    const container = document.getElementById('resultados-busqueda');
    if (!container) return;
    if (resultados.length === 0) {
      container.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">Sin resultados</p>';
      return;
    }
    container.innerHTML = resultados.map((r, i) => `
      <div class="flex items-center gap-3 p-3 bg-base-200 rounded-xl stagger-item" style="animation-delay:${i*50}ms">
        <div class="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">${(r.nombre || '?')[0]}</div>
        <div><p class="font-medium text-sm">${r.nombre || ''}</p><p class="text-xs text-gray-500">${r.telefono || ''}${r.email ? ' · ' + r.email : ''}</p></div>
      </div>
    `).join('');
  },

  async postRender() {
    await window.iaJutia.init();
    await window.iaJutia.indexarClientes();
    const pred = await window.iaJutia.predecirOcupacion();
    const elPromedio = document.getElementById('ocupacion-promedio');
    const elBarra = document.getElementById('barra-ocupacion');
    const elConfianza = document.getElementById('confianza-prediccion');
    if (elPromedio) elPromedio.textContent = pred.promedio + ' citas/día';
    if (elBarra) elBarra.style.width = Math.min(pred.promedio * 10, 100) + '%';
    if (elConfianza) {
      elConfianza.textContent = pred.confianza;
      elConfianza.className = 'badge ' + (pred.confianza === 'alta' ? 'badge-success' : pred.confianza === 'media' ? 'badge-warning' : 'badge-ghost');
    }
  }
};
