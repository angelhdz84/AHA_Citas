window.mod_dashboard = {
  async render() {
    const stats = await window.iaJutia.estadisticas();
    const citasHoy = await dbLocal.where('citas', 'fecha', hoy());
    return `
      <div class="space-y-6">
        <!-- Row 1: KPI Cards -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Citas Hoy</span>
              <i class="bi bi-calendar-check text-primary" style="font-size:20px"></i>
            </div>
            <span class="kpi-value" style="color:var(--p)">${citasHoy.length}</span>
          </div>
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Clientes</span>
              <i class="bi bi-people" style="font-size:20px;color:#8B5CF6"></i>
            </div>
            <span class="kpi-value" style="color:#8B5CF6">${stats.totalClientes}</span>
          </div>
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Ingresos Hoy</span>
              <i class="bi bi-cash-stack" style="font-size:20px;color:#10B981"></i>
            </div>
            <span class="kpi-value" style="color:#10B981">${formatearMoneda(stats.ingresosHoy)}</span>
          </div>
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Ocupación</span>
              <i class="bi bi-graph-up" style="font-size:20px;color:#F59E0B"></i>
            </div>
            <span class="kpi-value" style="color:#F59E0B">${stats.citasPendientes > 0 ? Math.round((stats.citasHoy / (stats.citasHoy + stats.citasPendientes)) * 100) : 0}%</span>
          </div>
        </div>

        <!-- Row 2: Citas Hoy + Chart -->
        <div class="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div class="card-ds p-5 lg:col-span-2">
            <h3 class="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <i class="bi bi-calendar-day" style="color:#1a6b4c"></i> Citas de Hoy
            </h3>
            <div class="space-y-3" id="citas-hoy-list">
              ${citasHoy.length === 0 ? '<div class="text-center py-6"><i class="bi bi-calendar-check" style="font-size:32px;color:#D1D5DB;display:block;margin-bottom:8px"></i><p class="text-sm" style="color:#9CA3AF">Sin citas para hoy</p><p class="text-xs" style="color:#D1D5DB">Un día libre — ¡aprovéchalo!</p></div>' : citasHoy.slice(0, 5).map((c, i) => `
                <div class="flex items-center justify-between p-3 rounded-lg stagger-item" style="background:#F9FAFB;animation-delay:${i*70}ms">
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold" style="background:rgba(26,107,76,0.12);color:#1a6b4c">${(c.clienteNombre || '?')[0]}</div>
                    <div><p class="text-sm font-medium" style="color:#1F2937">${c.clienteNombre || 'Sin nombre'}</p><p class="text-xs" style="color:#6B7280">${c.hora} · ${c.servicioNombre || ''}</p></div>
                  </div>
                  <span class="text-xs font-medium px-2.5 py-1 rounded-full ${c.estado === 'completada' ? 'bg-success/10 text-success' : c.estado === 'cancelada' ? 'bg-error/10 text-error' : 'bg-warning/10 text-warning'}">${c.estado || 'pendiente'}</span>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="card-ds p-5 lg:col-span-3">
            <h3 class="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <i class="bi bi-graph-up" style="color:#1a6b4c"></i> Próximos 7 Días
            </h3>
            <div id="proximos-dias-chart" class="w-full" style="height:260px"></div>
          </div>
        </div>

        <!-- Row 3: Acciones Rápidas + Próximas Citas -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <i class="bi bi-lightning" style="color:#1a6b4c"></i> Acciones Rápidas
            </h3>
            <div class="grid grid-cols-2 gap-3">
              <button class="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 hover:-translate-y-0.5" style="background:rgba(26,107,76,0.1);color:#1a6b4c" onclick="window.accionPendiente='nuevaCita'; navegarA('citas')">
                <i class="bi bi-plus-circle"></i> Nueva Cita
              </button>
              <button class="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 hover:-translate-y-0.5" style="background:rgba(139,92,246,0.1);color:#8B5CF6" onclick="window.accionPendiente='nuevoCliente'; navegarA('clientes')">
                <i class="bi bi-person-plus"></i> Nuevo Cliente
              </button>
              <button class="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 hover:-translate-y-0.5" style="background:rgba(16,185,129,0.1);color:#10B981" onclick="navegarA('reportes')">
                <i class="bi bi-file-text"></i> Reporte Diario
              </button>
              <button class="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 hover:-translate-y-0.5" style="background:#F3F4F6;color:#4B5563" onclick="navegarA('citas')">
                <i class="bi bi-calendar"></i> Ver Agenda
              </button>
            </div>
          </div>
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <i class="bi bi-clock" style="color:#1a6b4c"></i> Próximas Citas
            </h3>
            <div id="proximas-citas-list">
              <p class="text-sm" style="color:#6B7280">Próximas citas aparecerán aquí</p>
            </div>
          </div>
        </div>
      </div>`;
  },

  async postRender() {
    const citas = await dbLocal.getAll('citas');
    const dias = [];
    const hoyDate = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(hoyDate);
      d.setDate(hoyDate.getDate() + i);
      const fechaStr = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' });
      const count = citas.filter(c => c.fecha === fechaStr).length;
      dias.push({ label, count });
    }
    const el = document.getElementById('proximos-dias-chart');
    if (!el || typeof ApexCharts === 'undefined') return;
    if (this._chart) this._chart.destroy();
    setTimeout(() => {
      if (!el.isConnected) return;
      if (!el.offsetHeight || el.offsetHeight < 50) el.style.minHeight = '260px';
      if (!el.offsetWidth) el.style.minWidth = '300px';
    this._chart = new ApexCharts(el, {
      chart: { type: 'bar', height: 260, toolbar: { show: false } },
      series: [{ name: 'Citas', data: dias.map(d => d.count) }],
      xaxis: { categories: dias.map(d => d.label), labels: { style: { fontSize: '11px' } } },
      colors: ['#1a6b4c'],
      plotOptions: { bar: { borderRadius: 6, columnWidth: '60%' } },
      grid: { borderColor: '#e2e8f0' }
    });
    this._chart.render();
    }, 100);
  }
};
