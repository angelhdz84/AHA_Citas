window.mod_dashboard = {
  async render() {
    const citasHoy = await dbLocal.where('citas', 'fecha', hoy());
    return `
      <div class="space-y-6">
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
            <span class="kpi-value" style="color:#8B5CF6" id="kpi-clientes">...</span>
          </div>
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Ingresos Hoy</span>
              <i class="bi bi-cash-stack" style="font-size:20px;color:#10B981"></i>
            </div>
            <span class="kpi-value" style="color:#10B981" id="kpi-ingresos">...</span>
          </div>
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Ocupación</span>
              <i class="bi bi-graph-up" style="font-size:20px;color:#F59E0B"></i>
            </div>
            <span class="kpi-value" style="color:#F59E0B" id="kpi-ocupacion">...</span>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div class="card-ds p-5 lg:col-span-2">
            <h3 class="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <i class="bi bi-calendar-day" style="color:#1a6b4c"></i> Citas de Hoy
            </h3>
            <div class="space-y-3" id="citas-hoy-list">
              ${citasHoy.length === 0 ? '<div class="text-center py-6"><i class="bi bi-calendar-check" style="font-size:32px;color:#D1D5DB;display:block;margin-bottom:8px"></i><p class="text-sm" style="color:#9CA3AF">Sin citas para hoy</p><p class="text-xs" style="color:#D1D5DB">Un día libre — ¡aprovéchalo!</p></div>' : citasHoy.slice(0, 5).map((c, i) => `
                <div class="flex items-center justify-between p-3 rounded-lg stagger-item" style="background:#F9FAFB;animation-delay:${i*70}ms">
                  <div class="flex items-center gap-3">
                    ${avatarHtml(c.clienteNombre, c.clienteAvatar, 36)}
                    <div><p class="text-sm font-medium" style="color:#1F2937">${c.clienteNombre || 'Sin nombre'}</p><p class="text-xs" style="color:#6B7280">${c.hora} — ${c.servicioNombre || ''}</p></div>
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
            <div id="proximos-dias-chart" class="w-full" style="height:260px"><canvas></canvas></div>
          </div>
        </div>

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
    const [citas, stats] = await Promise.all([
      dbLocal.getAll('citas'),
      window.iaJutia.estadisticas()
    ]);
    const elClientes = document.getElementById('kpi-clientes');
    const elIngresos = document.getElementById('kpi-ingresos');
    const elOcupacion = document.getElementById('kpi-ocupacion');
    if (elClientes) elClientes.textContent = stats.totalClientes;
    if (elIngresos) elIngresos.textContent = formatearMoneda(stats.ingresosHoy);
    if (elOcupacion) elOcupacion.textContent = (stats.citasPendientes > 0 ? Math.round((stats.citasHoy / (stats.citasHoy + stats.citasPendientes)) * 100) : 0) + '%';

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
    const canvas = el?.querySelector('canvas');
    if (!canvas || !el?.isConnected || el.offsetWidth < 50 || typeof Chart === 'undefined') return;
    if (this._chart) { this._chart.destroy(); this._chart = null; }
    try {
      this._chart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: dias.map(d => d.label),
          datasets: [{
            label: 'Citas',
            data: dias.map(d => d.count || 0),
            backgroundColor: '#1a6b4c',
            borderRadius: 6,
            barPercentage: 0.6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1F2937', titleFont: { size: 12 }, bodyFont: { size: 11 }, padding: 8, cornerRadius: 8 } },
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 11 }, color: '#6B7280' }, grid: { color: '#F3F4F6' } },
            x: { ticks: { font: { size: 11 }, color: '#6B7280' }, grid: { display: false } }
          }
        }
      });
    } catch(e) { console.warn('Chart render error:', e); }

    const elProximas = document.getElementById('proximas-citas-list');
    if (elProximas) {
      const hoyStr = hoy();
      const proximas = citas.filter(c => c.fecha >= hoyStr && c.estado !== 'cancelada').sort((a, b) => a.fecha !== b.fecha ? a.fecha.localeCompare(b.fecha) : (a.hora || '').localeCompare(b.hora || '')).slice(0, 5);
      if (proximas.length === 0) {
        elProximas.innerHTML = '<div class="text-center py-6"><i class="bi bi-calendar-check" style="font-size:28px;color:#D1D5DB;display:block;margin-bottom:6px"></i><p class="text-sm" style="color:#9CA3AF">No hay próximas citas</p></div>';
      } else {
        elProximas.innerHTML = proximas.map((c, i) => `
          <div class="flex items-center gap-3 p-2.5 rounded-lg stagger-item" style="background:#F9FAFB;animation-delay:${i*70}ms;margin-bottom:6px">
            ${avatarHtml(c.clienteNombre, c.clienteAvatar, 30)}
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium truncate" style="color:#1F2937">${c.clienteNombre || '—'}</p>
              <p class="text-xs" style="color:#6B7280">${c.fecha ? formatearFecha(c.fecha) : '—'} · ${(c.hora || '').slice(0, 5)}</p>
            </div>
          </div>
        `).join('');
      }
    }
  }
};
