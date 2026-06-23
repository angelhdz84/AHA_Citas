window.mod_reportes = {
  async render() {
    const citas = await dbLocal.getAll('citas');
    const servicios = await dbLocal.getAll('servicios');
    const completadas = citas.filter(c => c.estado === 'completada');
    const totalIngresos = completadas.reduce((s, c) => s + (c.monto || 0), 0);
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-bar-chart-fill" style="color:#1a6b4c;margin-right:8px"></i> Reportes</h2>
          <div class="flex gap-2">
            <button class="btn-ds btn-ds-ghost" onclick="window.mod_reportes.exportarPDF()"><i class="bi bi-filetype-pdf"></i> PDF</button>
            <button class="btn-ds btn-ds-ghost" onclick="window.mod_reportes.exportarCSV()"><i class="bi bi-filetype-csv"></i> CSV</button>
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
            <div id="chart-estados" style="height:260px"></div>
          </div>
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#374151">Ingresos por Servicio</h3>
            <div id="chart-servicios" style="height:260px"></div>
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
                    <td style="padding:10px 12px;color:#1F2937">${c.clienteNombre || '\u2014'}</td>
                    <td style="padding:10px 12px;color:#374151">${c.servicioNombre || '\u2014'}</td>
                    <td style="padding:10px 12px;color:#6B7280">${c.fecha || '\u2014'}</td>
                    <td style="padding:10px 12px;font-weight:500">${c.monto ? formatearMoneda(c.monto) : '\u2014'}</td>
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
    const citas = await dbLocal.getAll('citas');
    if (typeof ApexCharts === 'undefined') return;
    const elEstados = document.getElementById('chart-estados');
    const elServicios = document.getElementById('chart-servicios');

    const renderEstados = () => {
      if (!elEstados || !elEstados.isConnected) return;
      elEstados.style.minHeight = '260px';
      elEstados.style.minWidth = '300px';
      if (elEstados.offsetHeight < 50 || elEstados.offsetWidth < 50) {
        setTimeout(renderEstados, 100);
        return;
      }
      if (this._chartEstados) this._chartEstados.destroy();
      const pendientes = citas.filter(c => c.estado === 'pendiente' || !c.estado).length;
      const completadas = citas.filter(c => c.estado === 'completada').length;
      const canceladas = citas.filter(c => c.estado === 'cancelada').length;
      this._chartEstados = new ApexCharts(elEstados, {
        chart: { type: 'pie', height: 260, width: '100%', toolbar: { show: false } },
        series: [pendientes, completadas, canceladas],
        labels: ['Pendientes', 'Completadas', 'Canceladas'],
        colors: ['#f59e0b', '#10b981', '#ef4444'],
        responsive: [{ breakpoint: 480, options: { chart: { height: 200 } } }]
      });
      this._chartEstados.render();
    };

    const renderServicios = () => {
      if (!elServicios || !elServicios.isConnected) return;
      elServicios.style.minHeight = '260px';
      elServicios.style.minWidth = '300px';
      if (elServicios.offsetHeight < 50 || elServicios.offsetWidth < 50) {
        setTimeout(renderServicios, 100);
        return;
      }
      if (this._chartServicios) this._chartServicios.destroy();
      const completadasList = citas.filter(c => c.estado === 'completada' && c.servicioNombre);
      const porServicio = {};
      completadasList.forEach(c => { porServicio[c.servicioNombre] = (porServicio[c.servicioNombre] || 0) + (c.monto || 0); });
      const names = Object.keys(porServicio);
      const values = Object.values(porServicio);
      if (names.length > 0) {
        this._chartServicios = new ApexCharts(elServicios, {
          chart: { type: 'bar', height: 260, width: '100%', toolbar: { show: false } },
          series: [{ name: 'Ingresos', data: values }],
          xaxis: { categories: names, labels: { style: { fontSize: '11px' } } },
          colors: ['#14b8a6'],
          plotOptions: { bar: { columnWidth: '60%', horizontal: true } },
          grid: { borderColor: '#e2e8f0' }
        });
        this._chartServicios.render();
      } else {
        elServicios.innerHTML = '<div class="flex items-center justify-center h-full text-gray-400 text-sm">Sin datos</div>';
      }
    };

    renderEstados();
    renderServicios();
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
  }
};
