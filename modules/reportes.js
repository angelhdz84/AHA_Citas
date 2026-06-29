window.mod_reportes = {
  filtroDesde: '',
  filtroHasta: '',

  async render() {
    const todas = await dbLocal.getAll('citas');
    const servicios = await dbLocal.getAll('servicios');
    const hoyStr = hoy();
    const hace7dias = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    if (!this.filtroDesde) this.filtroDesde = hace7dias;
    if (!this.filtroHasta) this.filtroHasta = hoyStr;
    const citas = todas.filter(c => {
      if (!c.fecha) return false;
      return c.fecha >= this.filtroDesde && c.fecha <= this.filtroHasta;
    });
    const completadas = citas.filter(c => c.estado === 'completada');
    const totalIngresos = completadas.reduce((s, c) => s + (c.monto || 0), 0);
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between flex-wrap gap-3">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-bar-chart-fill" style="color:#1a6b4c;margin-right:8px"></i> Reportes</h2>
          <div class="flex gap-2">
            <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.exportarPDF()"><i class="bi bi-filetype-pdf"></i> PDF</button>
            <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.exportarCSV()"><i class="bi bi-filetype-csv"></i> CSV</button>
          </div>
        </div>
        <div class="card-ds p-4">
          <div class="flex items-center gap-3 flex-wrap">
            <span class="text-xs font-medium" style="color:#6B7280"><i class="bi bi-funnel" style="margin-right:4px"></i>Filtrar:</span>
            <input type="date" class="input-ds" style="height:36px;font-size:12px;padding:0 10px" value="${this.filtroDesde}" onchange="window.mod_reportes.filtroDesde=this.value;window.dispatchEvent(new CustomEvent('modulo-refresh',{detail:'reportes'}))">
            <span class="text-xs" style="color:#9CA3AF">a</span>
            <input type="date" class="input-ds" style="height:36px;font-size:12px;padding:0 10px" value="${this.filtroHasta}" onchange="window.mod_reportes.filtroHasta=this.value;window.dispatchEvent(new CustomEvent('modulo-refresh',{detail:'reportes'}))">
            <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.setFiltroRango(7)">Últimos 7 días</button>
            <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.setFiltroRango(30)">Últimos 30 días</button>
            <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.setFiltroRango(0)">Hoy</button>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div class="card-ds p-5"><p class="kpi-label">Total Citas</p><p class="kpi-value">${citas.length}</p></div>
          <div class="card-ds p-5"><p class="kpi-label">Completadas</p><p class="kpi-value" style="color:#10B981">${completadas.length}</p></div>
          <div class="card-ds p-5"><p class="kpi-label">Ingresos Totales</p><p class="kpi-value" style="color:#10B981">${formatearMoneda(totalIngresos)}</p></div>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#374151">Citas por Estado</h3>
            <div id="chart-estados" style="height:260px"><canvas></canvas></div>
          </div>
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#374151">Ingresos por Servicio</h3>
            <div id="chart-servicios" style="height:260px"><canvas></canvas></div>
          </div>
        </div>
        <div class="card-ds p-5">
          <h3 class="text-sm font-semibold mb-4" style="color:#374151">Últimas Citas</h3>
          <div class="overflow-x-auto" style="margin:0 -4px">
            <table style="width:100%;border-collapse:collapse;font-size:13px">
              <thead>
                <tr style="border-bottom:1px solid #E5E7EB">
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Cliente</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Servicio</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Fecha</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Monto</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Estado</th>
                </tr>
              </thead>
              <tbody>
                ${citas.sort((a, b) => (b.creadoEn || '').localeCompare(a.creadoEn || '')).slice(0, 20).map(c => `
                  <tr style="border-bottom:1px solid #F3F4F6">
                    <td style="padding:10px 12px;color:#1F2937">
                      <div class="flex items-center gap-2">
                        ${avatarHtml(c.clienteNombre, c.clienteAvatar, 28)}
                        <span>${c.clienteNombre || '—'}</span>
                      </div>
                    </td>
                    <td style="padding:10px 12px;color:#374151">${c.servicioNombre || '—'}</td>
                    <td style="padding:10px 12px;color:#6B7280">${c.fecha || '—'}</td>
                    <td style="padding:10px 12px;font-weight:500">${c.monto ? formatearMoneda(c.monto) : '—'}</td>
                    <td style="padding:10px 12px"><span class="text-xs font-medium px-2 py-0.5 rounded-full ${c.estado === 'completada' ? 'bg-success/10 text-success' : c.estado === 'cancelada' ? 'bg-error/10 text-error' : 'bg-warning/10 text-warning'}">${c.estado || 'pendiente'}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  },

  exportarPDF() {
    const content = document.getElementById('app');
    if (!content) { mostrarToast('bi-exclamation', 'Error', 'No se pudo generar PDF', 'alert-error'); return; }
    const original = content.innerHTML;
    content.innerHTML = '<div style="padding:2rem;font-family:sans-serif"><h1 style="font-size:1.5rem;margin-bottom:1rem">Reporte AHA Citas</h1><p style="color:#666;margin-bottom:2rem">Generado: ' + new Date().toLocaleString() + '</p>' + (document.querySelector('main')?.innerHTML.replace(/<button[\s\S]*?<\/button>/g, '').replace(/<div id="chart-[^"]*"[^>]*>[\s\S]*?<\/div>/g, '<div style="padding:2rem;text-align:center;color:#999">Gráfico</div>') || '') + '</div>';
    setTimeout(() => { window.print(); setTimeout(() => { content.innerHTML = original; }, 100); }, 300);
    mostrarToast('bi-filetype-pdf', 'Exportar PDF', 'Se abrirá el diálogo de impresión', 'alert-info');
  },

  async postRender() {
    const todas = await dbLocal.getAll('citas');
    const citas = todas.filter(c => {
      if (!c.fecha) return false;
      return c.fecha >= this.filtroDesde && c.fecha <= this.filtroHasta;
    });
    if (typeof Chart === 'undefined') return;
    const elEstados = document.getElementById('chart-estados');
    const elServicios = document.getElementById('chart-servicios');
    const canvasEstados = elEstados?.querySelector('canvas');
    const canvasServicios = elServicios?.querySelector('canvas');

    if (this._chartEstados) { this._chartEstados.destroy(); this._chartEstados = null; }
    if (this._chartServicios) { this._chartServicios.destroy(); this._chartServicios = null; }

    const pendientes = citas.filter(c => c.estado === 'pendiente' || !c.estado).length;
    const completadas = citas.filter(c => c.estado === 'completada').length;
    const canceladas = citas.filter(c => c.estado === 'cancelada').length;

    if (canvasEstados && elEstados?.isConnected && elEstados.offsetWidth > 0) {
      try {
        this._chartEstados = new Chart(canvasEstados, {
          type: 'doughnut',
          data: {
            labels: ['Pendientes', 'Completadas', 'Canceladas'],
            datasets: [{ data: [pendientes || 0, completadas || 0, canceladas || 0], backgroundColor: ['#f59e0b', '#10b981', '#ef4444'], borderWidth: 0, hoverOffset: 4 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '60%',
            plugins: { legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true, pointStyle: 'circle', font: { size: 11 } } }, tooltip: { backgroundColor: '#1F2937', padding: 8, cornerRadius: 8, titleFont: { size: 12 }, bodyFont: { size: 11 } } }
          }
        });
      } catch(e) { console.warn('Chart estados error:', e); }
    }

    const completadasList = citas.filter(c => c.estado === 'completada' && c.servicioNombre);
    const porServicio = {};
    completadasList.forEach(c => { porServicio[c.servicioNombre] = (porServicio[c.servicioNombre] || 0) + (c.monto || 0); });
    const names = Object.keys(porServicio);
    const values = Object.values(porServicio);

    if (canvasServicios && elServicios?.isConnected && elServicios.offsetWidth > 0 && names.length > 0) {
      const noDataMsg = elServicios.querySelector('.sin-datos');
      if (noDataMsg) noDataMsg.remove();
      if (canvasServicios) canvasServicios.style.display = '';
      try {
        this._chartServicios = new Chart(canvasServicios, {
          type: 'bar',
          data: {
            labels: names,
            datasets: [{ label: 'Ingresos', data: values, backgroundColor: '#14b8a6', borderRadius: 4, barPercentage: 0.6 }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1F2937', padding: 8, cornerRadius: 8, titleFont: { size: 12 }, bodyFont: { size: 11 }, callbacks: { label: function(ctx) { return formatearMoneda(ctx.raw); } } } },
            scales: {
              x: { beginAtZero: true, ticks: { font: { size: 11 }, color: '#6B7280', callback: function(v) { return formatearMoneda(v); } }, grid: { color: '#F3F4F6' } },
              y: { ticks: { font: { size: 11 }, color: '#374151' }, grid: { display: false } }
            }
          }
        });
      } catch(e) { console.warn('Chart servicios error:', e); }
    } else if (elServicios && elServicios.isConnected) {
      if (canvasServicios) canvasServicios.style.display = 'none';
      if (!elServicios.querySelector('.sin-datos')) {
        const msg = document.createElement('div');
        msg.className = 'sin-datos';
        msg.style.cssText = 'display:flex;align-items:center;justify-content:center;height:100%;color:#9CA3AF;font-size:13px';
        msg.textContent = 'Sin datos';
        elServicios.appendChild(msg);
      }
    }
  },

  async exportarCSV() {
    const todas = await dbLocal.getAll('citas');
    if (todas.length === 0) { mostrarToast('bi-exclamation-circle', 'Sin datos', 'No hay citas para exportar', 'alert-warning'); return; }
    const headers = ['Cliente', 'Servicio', 'Profesional', 'Fecha', 'Hora', 'Estado', 'Monto'];
    const rows = todas.map(c => [c.clienteNombre || '', c.servicioNombre || '', c.profesionalNombre || '', c.fecha || '', c.hora || '', c.estado || '', c.monto || 0]);
    const csv = [headers.join(','), ...rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'reporte-citas-' + hoy() + '.csv'; a.click();
    URL.revokeObjectURL(url);
    mostrarToast('bi-filetype-csv', 'CSV exportado', 'reporte-citas-' + hoy() + '.csv', 'alert-success');
  },

  setFiltroRango(dias) {
    const hoyStr = hoy();
    if (dias === 0) {
      this.filtroDesde = hoyStr;
      this.filtroHasta = hoyStr;
    } else {
      this.filtroDesde = new Date(Date.now() - dias * 864e5).toISOString().split('T')[0];
      this.filtroHasta = hoyStr;
    }
    window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'reportes' }));
  }
};
