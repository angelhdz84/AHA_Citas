window.mod_reportes = {
  filtroDesde: '',
  filtroHasta: '',
  filtroProfesional: '',
  filtroEstado: 'todos',
  filtroServicio: '',
  filtroCliente: '',
  filtroOrden: 'fecha_desc',
  _pagina: 0,
  _porPagina: 10,

  _getFiltradas(todas) {
    return todas.filter(c => {
      if (!c.fecha) return false;
      if (c.fecha < this.filtroDesde || c.fecha > this.filtroHasta) return false;
      if (this.filtroProfesional && (c.profesionalNombre || '') !== this.filtroProfesional) return false;
      if (this.filtroEstado !== 'todos' && (c.estado || 'pendiente') !== this.filtroEstado) return false;
      if (this.filtroServicio && (c.servicioNombre || '') !== this.filtroServicio) return false;
      if (this.filtroCliente && (c.clienteNombre || '') !== this.filtroCliente) return false;
      return true;
    });
  },

  _ordenar(arr) {
    const sorted = [...arr];
    switch (this.filtroOrden) {
      case 'fecha_asc': sorted.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')); break;
      case 'monto_desc': sorted.sort((a, b) => (b.monto || 0) - (a.monto || 0)); break;
      case 'cliente_asc': sorted.sort((a, b) => (a.clienteNombre || '').localeCompare(b.clienteNombre || '')); break;
      default: sorted.sort((a, b) => (b.creadoEn || 0) - (a.creadoEn || 0));
    }
    return sorted;
  },

  _getMetricas(filtradas) {
    const completadas = filtradas.filter(c => c.estado === 'completada');
    const canceladas = filtradas.filter(c => c.estado === 'cancelada');
    const totalIngresos = completadas.reduce((s, c) => s + (c.monto || 0), 0);
    const ticketPromedio = completadas.length > 0 ? totalIngresos / completadas.length : 0;
    const tasaCancelacion = filtradas.length > 0 ? Math.round((canceladas.length / filtradas.length) * 100) : 0;
    const clientesUnicos = new Set(filtradas.map(c => c.clienteNombre).filter(Boolean)).size;

    const porServicio = {};
    completadas.forEach(c => {
      const key = c.servicioNombre || 'Sin servicio';
      if (!porServicio[key]) porServicio[key] = { count: 0, ingresos: 0 };
      porServicio[key].count++;
      porServicio[key].ingresos += c.monto || 0;
    });
    const sortedServ = Object.entries(porServicio).sort((a, b) => b[1].count - a[1].count);
    const topServicio = sortedServ.length > 0 ? { nombre: sortedServ[0][0], ...sortedServ[0][1] } : { nombre: '—', count: 0, ingresos: 0 };

    const porProf = {};
    completadas.forEach(c => {
      const key = c.profesionalNombre || 'Sin asignar';
      porProf[key] = (porProf[key] || 0) + 1;
    });
    const sortedProf = Object.entries(porProf).sort((a, b) => b[1] - a[1]);
    const topProfesional = sortedProf.length > 0 ? { nombre: sortedProf[0][0], citas: sortedProf[0][1] } : { nombre: '—', citas: 0 };

    const totalDias = Math.max(1, Math.ceil((new Date(this.filtroHasta) - new Date(this.filtroDesde)) / 864e5) + 1);
    const citasPorDia = Math.round(filtradas.length / totalDias * 10) / 10;
    const ingresoPorCliente = clientesUnicos > 0 ? totalIngresos / clientesUnicos : 0;

    return { completadas, canceladas, totalIngresos, ticketPromedio, tasaCancelacion, clientesUnicos, topServicio, topProfesional, citasPorDia, ingresoPorCliente };
  },

  _fsClick(el) {
    const field = el.dataset.f;
    const value = el.dataset.v;
    this['filtro' + field] = value;
    this._pagina = 0;
    document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'reportes' }));
  },

  _fsOpt(field, value, html, selected) {
    const cls = 'fs-o' + (selected ? ' fs-sel' : '');
    return `<div class="${cls}" data-f="${field}" data-v="${value}" onclick="window.mod_reportes._fsClick(this)">${html}</div>`;
  },

  _renderFs(field, label, options, selectedValue) {
    const self = this;
    const currentOpt = options.find(o => o.value === selectedValue);
    const labelHtml = currentOpt ? currentOpt.html : label;
    return `
      <div class="fs-w" tabindex="0">
        <div class="fs-t">
          <span class="fs-lbl">${labelHtml}</span>
          <i class="bi bi-chevron-down fs-ico"></i>
        </div>
        <div class="fs-d">
          ${this._fsOpt(field, '', '<span style="color:#6E6470">' + label + '</span>', selectedValue === '')}
          ${options.map(o => this._fsOpt(field, o.value, o.html, o.value === selectedValue)).join('')}
        </div>
      </div>`;
  },

  async render() {
    if (this._pagina === undefined) this._pagina = 0;
    const nav = consumirNavParams();
    if (nav) {
      const esFecha = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
      if (esFecha(nav.fecha)) { this.filtroDesde = nav.fecha; this.filtroHasta = nav.fecha; }
      if (esFecha(nav.desde)) this.filtroDesde = nav.desde;
      if (esFecha(nav.hasta)) this.filtroHasta = nav.hasta;
      if (nav.estado !== undefined) this.filtroEstado = nav.estado || 'todos';
      if (nav.filtroProfesional !== undefined) this.filtroProfesional = nav.filtroProfesional || '';
      if (nav.filtroServicio !== undefined) this.filtroServicio = nav.filtroServicio || '';
      if (nav.filtroCliente !== undefined) this.filtroCliente = nav.filtroCliente || '';
      if (nav.fecha || nav.desde || nav.hasta) this._pagina = 0;
    }
    const todas = await dbLocal.getAll('citas');
    const servicios = await dbLocal.getAll('servicios');
    const profesionales = await dbLocal.getAll('profesionales');
    const clientes = await dbLocal.getAll('clientes');
    const hoyStr = hoy();
    const hace7dias = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    if (!this.filtroDesde) this.filtroDesde = hace7dias;
    if (!this.filtroHasta) this.filtroHasta = hoyStr;

    const citas = this._getFiltradas(todas);
    const ordenadas = this._ordenar(citas);
    const m = this._getMetricas(citas);

    // Preparar opciones para selects visuales
    const profOpts = profesionales.filter(p => p.activo !== false).map(p => ({
      value: p.nombre,
      html: avatarHtml(p.nombre, p.avatar, 22) + '<span>' + p.nombre + '</span>'
    }));
    const servMap = {};
    servicios.forEach(s => { if (s.categoria) servMap[s.nombre] = s.categoria; });
    const servOpts = [...new Set(servicios.map(s => s.nombre).filter(Boolean))].sort().map(n => {
      const cat = servMap[n] || '';
      const ic = 'mod_servicios' in window ? window.mod_servicios.getCatIcon(cat) : 'bi-folder';
      return { value: n, html: '<i class="bi ' + ic + '" style="color:#6A2C55;font-size:14px"></i><span>' + n + '</span>' };
    });
    const cliOpts = [...new Set(clientes.map(c => c.nombre).filter(Boolean))].sort().map(n => ({
      value: n,
      html: avatarHtml(n, null, 22) + '<span>' + n + '</span>'
    }));

    return `<style>
.fs-w{position:relative;outline:none;display:inline-block}
.fs-t{display:flex;align-items:center;gap:6px;height:36px;padding:0 10px;font-size:12px;background:#fff;border:1px solid #E4DADF;border-radius:24px;cursor:pointer;transition:border .15s,box-shadow .15s;min-width:140px}
.fs-w:focus-within .fs-t{border-color:#6A2C55;box-shadow:0 0 0 3px rgba(106,44,85,0.1)}
.fs-ico{font-size:10px;color:#9A8F97;margin-left:auto}
.fs-lbl{display:flex;align-items:center;gap:6px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fs-d{display:none;position:absolute;top:calc(100% + 4px);left:0;z-index:50;min-width:100%;background:#fff;border:1px solid #E4DADF;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.08);max-height:220px;overflow-y:auto}
.fs-w:focus-within .fs-d{display:block}
.fs-o{display:flex;align-items:center;gap:8px;padding:7px 10px;font-size:12px;cursor:pointer;transition:background .1s;white-space:nowrap}
.fs-o:hover{background:#F3EDF0}
.fs-sel{background:rgba(106,44,85,0.06);color:#6A2C55;font-weight:500}
.mc{display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:12px;background:#fff;border:1px solid #E4DADF;border-radius:24px;cursor:pointer;transition:border .15s;height:36px}
.mc:focus-within{border-color:#6A2C55;box-shadow:0 0 0 3px rgba(106,44,85,0.1)}
</style>
      <div class="space-y-6">
        <header class="page-head">
          <div class="page-head-main">
            <h2 class="page-head-title"><i class="bi bi-bar-chart-fill" style="color:#6A2C55"></i> Reportes</h2>
            <p class="page-head-sub">Métricas del período y exportables</p>
          </div>
          <div class="page-head-actions">
            <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.exportarPDF()"><i class="bi bi-filetype-pdf"></i> PDF</button>
            <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.exportarExcel()"><i class="bi bi-file-earmark-excel"></i> Excel</button>
          </div>
        </header>

        <!-- Filtros -->
        <div class="card-ds p-4">
          <div class="flex items-center gap-3 flex-wrap">
            <span class="text-xs font-medium" style="color:#574A53"><i class="bi bi-funnel" style="margin-right:4px"></i>Filtrar:</span>
            <label for="filtro-desde" class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Desde</label>
            <input type="date" id="filtro-desde" class="input-ds" style="height:36px;font-size:12px;padding:0 10px" value="${this.filtroDesde}" onchange="window.mod_reportes.filtroDesde=this.value;window.mod_reportes._pagina=0;document.dispatchEvent(new CustomEvent('modulo-refresh',{detail:'reportes'}))">
            <label for="filtro-hasta" class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Hasta</label>
            <span class="text-xs" style="color:#9A8F97">a</span>
            <input type="date" id="filtro-hasta" class="input-ds" style="height:36px;font-size:12px;padding:0 10px" value="${this.filtroHasta}" onchange="window.mod_reportes.filtroHasta=this.value;window.mod_reportes._pagina=0;document.dispatchEvent(new CustomEvent('modulo-refresh',{detail:'reportes'}))">
            <div class="flex items-center gap-1 ml-1">
              <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.setFiltroRango(7)">7d</button>
              <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.setFiltroRango(30)">30d</button>
              <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.setFiltroRango(90)">90d</button>
              <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.setFiltroRango(0)">Hoy</button>
            </div>
          </div>
          <div class="flex items-center gap-3 flex-wrap mt-3">
            ${this._renderFs('Profesional', 'Todos los profesionales', profOpts, this.filtroProfesional)}
            ${this._renderFs('Servicio', 'Todos los servicios', servOpts, this.filtroServicio)}
            ${this._renderFs('Cliente', 'Todos los clientes', cliOpts, this.filtroCliente)}
          </div>
          <div class="flex items-center gap-3 flex-wrap mt-3">
            <label for="filtro-estado" class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Estado</label>
            <select id="filtro-estado" class="input-ds" style="height:36px;font-size:12px;padding:0 10px" onchange="window.mod_reportes.filtroEstado=this.value;window.mod_reportes._pagina=0;document.dispatchEvent(new CustomEvent('modulo-refresh',{detail:'reportes'}))">
              <option value="todos"${this.filtroEstado === 'todos' ? ' selected' : ''}>Todos los estados</option>
              <option value="completada"${this.filtroEstado === 'completada' ? ' selected' : ''}>Completadas</option>
              <option value="pendiente"${this.filtroEstado === 'pendiente' ? ' selected' : ''}>Pendientes</option>
              <option value="cancelada"${this.filtroEstado === 'cancelada' ? ' selected' : ''}>Canceladas</option>
            </select>
            <label for="filtro-orden" class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Orden</label>
            <select id="filtro-orden" class="input-ds" style="height:36px;font-size:12px;padding:0 10px" onchange="window.mod_reportes.filtroOrden=this.value;window.mod_reportes._pagina=0;document.dispatchEvent(new CustomEvent('modulo-refresh',{detail:'reportes'}))">
              <option value="fecha_desc"${this.filtroOrden === 'fecha_desc' ? ' selected' : ''}>Más recientes</option>
              <option value="fecha_asc"${this.filtroOrden === 'fecha_asc' ? ' selected' : ''}>Más antiguos</option>
              <option value="monto_desc"${this.filtroOrden === 'monto_desc' ? ' selected' : ''}>Mayor monto</option>
              <option value="cliente_asc"${this.filtroOrden === 'cliente_asc' ? ' selected' : ''}>Cliente A-Z</option>
            </select>
          </div>
        </div>

        <!-- Métricas: grid responsive — 2 col en móvil (3 col era apretado), 3 col en desktop -->
        <div class="grid grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-4">
          <!-- Fila 1: conteo de citas -->
          <div class="card-ds p-5 flex flex-col items-center text-center">
            <i class="bi bi-calendar-check" style="font-size:24px;color:#6A2C55;margin-bottom:8px"></i>
            <p class="kpi-label">Total Citas</p>
            <p class="kpi-value" style="font-size:28px">${citas.length}</p>
            <p class="text-xs mt-1" style="color:#9A8F97">${m.citasPorDia}/día</p>
          </div>
          <div class="card-ds p-5 flex flex-col items-center text-center">
            <i class="bi bi-check-circle" style="font-size:24px;color:#10B981;margin-bottom:8px"></i>
            <p class="kpi-label">Completadas</p>
            <p class="kpi-value" style="font-size:28px;color:#10B981">${m.completadas.length}</p>
            <p class="text-xs mt-1" style="color:#9A8F97">${citas.length > 0 ? Math.round(m.completadas.length / citas.length * 100) : 0}% del total</p>
          </div>
          <div class="card-ds p-5 flex flex-col items-center text-center">
            <i class="bi bi-x-circle" style="font-size:24px;color:#EF4444;margin-bottom:8px"></i>
            <p class="kpi-label">Canceladas</p>
            <p class="kpi-value" style="font-size:28px;color:#EF4444">${m.canceladas.length}</p>
            <p class="text-xs mt-1" style="color:#9A8F97">${m.tasaCancelacion}% cancelación</p>
          </div>

          <!-- Fila 2: dinero -->
          <div class="card-ds p-5 flex flex-col items-center text-center">
            <i class="bi bi-cash-stack" style="font-size:24px;color:#059669;margin-bottom:8px"></i>
            <p class="kpi-label">Ingresos Totales</p>
            <p class="kpi-value" style="font-size:22px;color:#059669">${formatearMoneda(m.totalIngresos)}</p>
            <p class="text-xs mt-1" style="color:#9A8F97">en el período</p>
          </div>
          <div class="card-ds p-5 flex flex-col items-center text-center">
            <i class="bi bi-receipt" style="font-size:24px;color:#A65528;margin-bottom:8px"></i>
            <p class="kpi-label">Ticket Promedio</p>
            <p class="kpi-value" style="font-size:22px;color:#A65528">${formatearMoneda(m.ticketPromedio)}</p>
            <p class="text-xs mt-1" style="color:#9A8F97">por cita completada</p>
          </div>
          <div class="card-ds p-5 flex flex-col items-center text-center">
            <i class="bi bi-people" style="font-size:24px;color:#A06A1A;margin-bottom:8px"></i>
            <p class="kpi-label">Clientes Atendidos</p>
            <p class="kpi-value" style="font-size:22px;color:#A06A1A">${m.clientesUnicos}</p>
            <p class="text-xs mt-1" style="color:#9A8F97">${formatearMoneda(m.ingresoPorCliente)}/cliente</p>
          </div>

          <!-- Fila 3: inteligencia de negocio -->
          <div class="card-ds p-5 flex flex-col items-center text-center" style="background:linear-gradient(135deg,#F8F1F6 0%,#fff 100%)">
            <i class="bi bi-trophy-fill" style="font-size:24px;color:#A06A1A;margin-bottom:8px"></i>
            <p class="kpi-label">Servicio Más Popular</p>
            <p class="text-sm font-bold mt-1" style="color:#2B2228">${m.topServicio.nombre}</p>
            <p class="text-xs mt-1" style="color:#6E6470">${m.topServicio.count} reservas · ${formatearMoneda(m.topServicio.ingresos)}</p>
          </div>
          <div class="card-ds p-5 flex flex-col items-center text-center" style="background:linear-gradient(135deg,#F8EFE9 0%,#fff 100%)">
            <i class="bi bi-person-badge-fill" style="font-size:24px;color:#B46A3C;margin-bottom:8px"></i>
            <p class="kpi-label">Profesional Top</p>
            <p class="text-sm font-bold mt-1" style="color:#2B2228">${m.topProfesional.nombre}</p>
            <p class="text-xs mt-1" style="color:#6E6470">${m.topProfesional.citas} citas completadas</p>
          </div>
          <div class="card-ds p-5 flex flex-col items-center text-center" style="background:linear-gradient(135deg,#FAF4E8 0%,#fff 100%)">
            <i class="bi bi-graph-up-arrow" style="font-size:24px;color:#059669;margin-bottom:8px"></i>
            <p class="kpi-label">Ingreso por Cliente</p>
            <p class="text-sm font-bold mt-1" style="color:#2B2228">${formatearMoneda(m.ingresoPorCliente)}</p>
            <p class="text-xs mt-1" style="color:#6E6470">promedio en el período</p>
          </div>
        </div>

        <!-- Gráficos -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-pie-chart-fill" style="color:#6A2C55;margin-right:6px"></i> Citas por Estado</h3>
            <div id="chart-estados" style="height:260px"><canvas></canvas></div>
          </div>
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-bar-chart-fill" style="color:#6A2C55;margin-right:6px"></i> Ingresos por Servicio</h3>
            <div id="chart-servicios" style="height:260px"><canvas></canvas></div>
          </div>
        </div>

        <!-- Tabla -->
        <div class="card-ds p-5">
          <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-table" style="color:#6A2C55;margin-right:6px"></i> Últimas Citas</h3>
          <div class="overflow-x-auto" style="margin:0 -4px">
            <table style="width:100%;border-collapse:collapse;font-size:13px">
              <thead>
                <tr style="border-bottom:1px solid #E4DADF">
                  <th style="padding:8px 12px;text-align:center;font-weight:500;color:#574A53;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;width:40px">No.</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#574A53;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Cliente</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#574A53;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Servicio</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#574A53;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Profesional</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#574A53;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Fecha</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#574A53;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Hora</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#574A53;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Monto</th>
                  <th style="padding:8px 12px;text-align:left;font-weight:500;color:#574A53;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">Estado</th>
                </tr>
              </thead>
              <tbody>
                ${(() => {
                  const totalPag = Math.ceil(ordenadas.length / this._porPagina) || 1;
                  if (this._pagina >= totalPag) this._pagina = totalPag - 1;
                  const desde = this._pagina * this._porPagina;
                  return ordenadas.slice(desde, desde + this._porPagina).map((c, i) => `
                    <tr style="border-bottom:1px solid #F3EDF0">
                      <td style="padding:10px 12px;text-align:center;color:#9A8F97;font-size:12px;font-weight:500">${desde + i + 1}</td>
                      <td style="padding:10px 12px;color:#2B2228">
                        <div class="flex items-center gap-2">
                          ${avatarHtml(c.clienteNombre, c.clienteAvatar, 28)}
                          <span>${c.clienteNombre || '—'}</span>
                        </div>
                      </td>
                      <td style="padding:10px 12px;color:#463A42">${c.servicioNombre || '—'}</td>
                      <td style="padding:10px 12px;color:#463A42">${c.profesionalNombre || '—'}</td>
                      <td style="padding:10px 12px;color:#574A53">${c.fecha || '—'}</td>
                      <td style="padding:10px 12px;color:#574A53">${c.hora ? c.hora.slice(0,5) : '—'}</td>
                      <td style="padding:10px 12px;font-weight:500">${c.monto ? formatearMoneda(c.monto) : '—'}</td>
                      <td style="padding:10px 12px">${_badgeEstado(c.estado)}</td>
                    </tr>
                  `).join('');
                })()}
              </tbody>
            </table>
          </div>
          ${(() => {
            const totalPag = Math.ceil(ordenadas.length / this._porPagina) || 1;
            if (totalPag <= 1) return '';
            return '<div class="flex items-center justify-between pt-3 px-1">' +
              '<span style="color:#6E6470;font-size:12px">Página ' + (this._pagina + 1) + ' de ' + totalPag + ' (' + ordenadas.length + ' citas)</span>' +
              '<div class="flex gap-1">' +
              (this._pagina > 0 ? '<button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.irPagina(-1)"><i class="bi bi-chevron-left"></i> Anterior</button>' : '') +
              (this._pagina < totalPag - 1 ? '<button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_reportes.irPagina(1)">Siguiente <i class="bi bi-chevron-right"></i></button>' : '') +
              '</div></div>';
          })()}
        </div>
      </div>`;
  },

  async _getExportData() {
    const todas = await dbLocal.getAll('citas');
    if (todas.length === 0) return null;
    const filtradas = this._getFiltradas(todas);
    if (filtradas.length === 0) return null;
    return { todas: filtradas, ordenadas: this._ordenar(filtradas), metricas: this._getMetricas(filtradas) };
  },

  _renderPdfHtml(rows, m) {
    return `<html><head><meta charset="UTF-8"><title>Reporte de Citas</title>
      <style>
        body{font-family:Arial,sans-serif;padding:20px;color:#2B2228;font-size:12px}
        h1{font-size:20px;margin:0 0 2px;color:#6A2C55}
        .sub{color:#574A53;font-size:11px;margin-bottom:16px}
        .kpis{display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap}
        .kpi{border:1px solid #E4DADF;border-radius:6px;padding:8px 12px;min-width:100px;flex:1}
        .kpi .num{font-size:16px;font-weight:700;color:#6A2C55;margin-top:2px}
        .kpi .lab{font-size:9px;color:#6E6470;text-transform:uppercase}
        .metas{display:flex;gap:12px;margin-bottom:14px;flex-wrap:wrap}
        .meta{border:1px solid #E9E1E6;border-radius:5px;padding:8px 12px;flex:1;background:#FAF7F8}
        .meta .val{font-size:13px;font-weight:600;color:#2B2228;margin-top:1px}
        .meta .lab{font-size:9px;color:#6E6470;text-transform:uppercase}
        table{width:100%;border-collapse:collapse}
        th{background:#F3EDF0;text-align:left;padding:5px 7px;font-size:9px;text-transform:uppercase;color:#574A53;border:1px solid #E4DADF}
        td{padding:4px 7px;border:1px solid #E9E1E6;font-size:10px}
        .estado{display:inline-block;padding:1px 5px;border-radius:3px;font-size:9px}
        .completada{background:#ECFDF5;color:#047857}
        .cancelada{background:#FEF2F2;color:#DC2626}
        .pendiente{background:#FFFBEB;color:#B45309}
        .footer{color:#9A8F97;font-size:9px;margin-top:12px;text-align:center;border-top:1px solid #E9E1E6;padding-top:8px}
      </style></head><body>
      <h1>Reporte de Citas</h1>
      <p class="sub">Generado: ${new Date().toLocaleString()} · Período: ${this.filtroDesde || '—'} a ${this.filtroHasta || '—'}</p>
      <div class="kpis">
        <div class="kpi"><div class="lab">Total Citas</div><div class="num">${rows.length}</div></div>
        <div class="kpi"><div class="lab">Completadas</div><div class="num">${m.completadas.length}</div></div>
        <div class="kpi"><div class="lab">Canceladas</div><div class="num">${m.canceladas.length}</div></div>
        <div class="kpi"><div class="lab">Ingresos</div><div class="num">${formatearMoneda(m.totalIngresos)}</div></div>
        <div class="kpi"><div class="lab">Ticket Prom.</div><div class="num">${formatearMoneda(m.ticketPromedio)}</div></div>
      </div>
      <div class="metas">
        <div class="meta"><div class="lab">Servicio Más Popular</div><div class="val">${m.topServicio.nombre} (${m.topServicio.count})</div></div>
        <div class="meta"><div class="lab">Profesional Top</div><div class="val">${m.topProfesional.nombre} (${m.topProfesional.citas})</div></div>
        <div class="meta"><div class="lab">Clientes Únicos</div><div class="val">${m.clientesUnicos}</div></div>
        <div class="meta"><div class="lab">Tasa Cancelación</div><div class="val">${m.tasaCancelacion}%</div></div>
      </div>
      <table><thead><tr><th style="width:28px;text-align:center">No.</th><th style="width:32px"></th><th>Cliente</th><th>Servicio</th><th>Profesional</th><th>Fecha</th><th>Hora</th><th>Estado</th><th>Monto</th></tr></thead><tbody>
        ${rows.map((c, i) => `<tr>
          <td style="text-align:center;color:#9A8F97">${i + 1}</td>
          <td style="padding:4px 7px">
            <div style="display:flex;align-items:center;gap:6px">
              ${avatarHtml(c.clienteNombre, c.clienteAvatar, 24)}
              <span>${c.clienteNombre || '—'}</span>
            </div>
          </td>
          <td>${c.servicioNombre || '—'}</td>
          <td>${c.profesionalNombre || '—'}</td>
          <td>${c.fecha || '—'}</td>
          <td>${c.hora ? c.hora.slice(0,5) : '—'}</td>
          <td><span class="estado ${c.estado || 'pendiente'}">${c.estado || 'pendiente'}</span></td>
          <td>${c.monto ? '$' + c.monto.toFixed(2) : '—'}</td>
        </tr>`).join('')}
      </tbody></table>
      <div class="footer">AHA Citas · © Copyright GDAIS Santiago de Cuba</div>
      </body></html>`;
  },

  async exportarPDF() {
    const data = await this._getExportData();
    if (!data) { mostrarToast('bi-exclamation-circle', 'Sin datos', 'No hay citas que coincidan con los filtros', 'alert-warning'); return; }
    const { ordenadas: rows, metricas: m } = data;
    if (esNativo()) {
      const html = this._renderPdfHtml(rows, m);
      if (window.AhaNative && window.AhaNative.imprimirHtml) {
        try {
          window.AhaNative.imprimirHtml(html);
        } catch (e) {
          console.error('Bridge imprimirHtml falló:', e);
          const ok = await exportarArchivo(new Blob([html], { type: 'text/html' }), 'reporte-citas-' + hoy() + '.html', 'text/html');
          if (!ok) { mostrarToast('bi-exclamation-triangle', 'No se pudo compartir', 'Share no disponible en este dispositivo', 'alert-warning'); return; }
          return;
        }
        mostrarToast('bi-filetype-pdf', 'Exportar PDF', 'Abriendo diálogo de impresión', 'alert-info');
      } else {
        const ok = await exportarArchivo(new Blob([html], { type: 'text/html' }), 'reporte-citas-' + hoy() + '.html', 'text/html');
        if (!ok) { mostrarToast('bi-exclamation-triangle', 'No se pudo compartir', 'Share no disponible en este dispositivo', 'alert-warning'); return; }
        mostrarToast('bi-filetype-pdf', 'Exportar PDF', 'Compartiendo reporte', 'alert-info');
      }
      return;
    }
    const printWin = window.open('', '_blank', 'width=800,height=600');
    if (!printWin) { mostrarToast('bi-exclamation-triangle', 'Error', 'Permite ventanas emergentes para imprimir', 'alert-error'); return; }
    printWin.document.write(this._renderPdfHtml(rows, m));
    printWin.document.close();
    printWin.focus();
    setTimeout(() => { try { printWin.print(); } catch {}; }, 500);
    mostrarToast('bi-filetype-pdf', 'Exportar PDF', 'Se abrirá la ventana de impresión', 'alert-info');
  },

  /**
   * Convierte una ruta de avatar a base64 Data URI para embeber en Excel
   */
  async _avatarToDataUri(ruta) {
    if (!ruta) return null;
    try {
      const resp = await fetch(ruta);
      if (!resp.ok) return null;
      const blob = await resp.blob();
      return new Promise(resolve => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
    } catch { return null; }
  },

  async exportarExcel() {
    const data = await this._getExportData();
    if (!data) { mostrarToast('bi-exclamation-circle', 'Sin datos', 'No hay citas que coincidan con los filtros', 'alert-warning'); return; }
    const { ordenadas: rows, metricas: m } = data;
    // Procesar avatares a base64 para embeber en Excel (Blob download no resuelve rutas relativas)
    for (const row of rows) {
      row._avatarDataUri = await this._avatarToDataUri(row.clienteAvatar);
    }
    const headers = ['No.', 'Cliente', 'Servicio', 'Profesional', 'Fecha', 'Hora', 'Estado', 'Monto'];
    const bodyRows = rows.map((c, i) => {
      let avatarHtml2 = '';
      if (c._avatarDataUri) {
        avatarHtml2 = `<img src="${c._avatarDataUri}" style="width:24px;height:24px;border-radius:50%;vertical-align:middle;margin-right:6px">`;
      } else {
        const inicial = (c.clienteNombre || '?')[0];
        avatarHtml2 = `<span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:rgba(106,44,85,0.12);font-size:10px;font-weight:700;color:#6A2C55;margin-right:6px;vertical-align:middle">${inicial}</span>`;
      }
      return [i + 1, avatarHtml2 + (c.clienteNombre || ''), c.servicioNombre || '', c.profesionalNombre || '', c.fecha || '', c.hora ? c.hora.slice(0,5) : '', c.estado || 'pendiente', c.monto ? '$' + c.monto.toFixed(2) : ''];
    });
    const resumenRows = [
      ['RESUMEN EJECUTIVO', '', '', ''],
      ['Período', this.filtroDesde + ' a ' + this.filtroHasta, '', ''],
      ['Total Citas', rows.length, 'Completadas', m.completadas.length],
      ['Canceladas', m.canceladas.length, 'Tasa Cancelación', m.tasaCancelacion + '%'],
      ['Ingresos Totales', '$' + m.totalIngresos.toFixed(2), 'Ticket Promedio', '$' + m.ticketPromedio.toFixed(2)],
      ['Clientes Atendidos', m.clientesUnicos, 'Citas/día', m.citasPorDia],
      ['Servicio Top', m.topServicio.nombre, 'Reservas', m.topServicio.count],
      ['Profesional Top', m.topProfesional.nombre, 'Citas', m.topProfesional.citas],
      ['', '', '', ''],
      ['DETALLE DE CITAS', '', '', '']
    ];
    const tablaHtml = '<table>' +
      resumenRows.map(r => '<tr>' + r.map(v => '<td style="' + (v === 'RESUMEN EJECUTIVO' || v === 'DETALLE DE CITAS' ? 'font-weight:700;font-size:13px;padding:6px 8px' : 'padding:4px 8px') + '">' + String(v || '') + '</td>').join('') + '</tr>').join('') +
      '<tr>' + headers.map(h => '<th style="font-weight:600;padding:5px 8px;background:#F3EDF0">' + h + '</th>').join('') + '</tr>' +
      bodyRows.map(r => '<tr>' + r.map(v => '<td style="padding:4px 8px">' + String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') + '</td>').join('') + '</tr>').join('') +
      '<tr><td colspan="8" style="padding:6px 8px;font-weight:600;border-top:2px solid #E4DADF">Totales</td></tr>' +
      '<tr><td colspan="4" style="padding:4px 8px">Total Citas: ' + rows.length + '</td><td colspan="4" style="padding:4px 8px">Ingresos: $' + m.totalIngresos.toFixed(2) + '</td></tr>' +
      '</table>';
    const html = '<html><head><meta charset="UTF-8"><title>Reporte Citas</title></head><body>' + tablaHtml + '</body></html>';
    const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
    const ok = await exportarArchivo(blob, 'reporte-citas-' + hoy() + '.xls', 'application/vnd.ms-excel');
    if (!ok) { mostrarToast('bi-exclamation-triangle', 'No se pudo compartir', 'Share no disponible en este dispositivo', 'alert-warning'); return; }
    mostrarToast('bi-file-earmark-excel', 'Excel exportado', 'reporte-citas-' + hoy() + '.xls', 'alert-success');
  },

  async postRender() {
    const todas = await dbLocal.getAll('citas');
    const citas = this._getFiltradas(todas);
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
          data: { labels: ['Pendientes', 'Completadas', 'Canceladas'], datasets: [{ data: [pendientes || 0, completadas || 0, canceladas || 0], backgroundColor: ['#f59e0b', '#10b981', '#ef4444'], borderWidth: 0, hoverOffset: 4 }] },
          options: { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true, pointStyle: 'circle', font: { size: 11 } } }, tooltip: { backgroundColor: '#2B2228', padding: 8, cornerRadius: 8, titleFont: { size: 12 }, bodyFont: { size: 11 } } } }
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
          type: 'bar', data: { labels: names, datasets: [{ label: 'Ingresos', data: values, backgroundColor: '#6A2C55', borderRadius: 4, barPercentage: 0.6 }] },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#2B2228', padding: 8, cornerRadius: 8, titleFont: { size: 12 }, bodyFont: { size: 11 }, callbacks: { label: function(ctx) { return formatearMoneda(ctx.raw); } } } }, scales: { x: { beginAtZero: true, ticks: { font: { size: 11 }, color: '#6E6470', callback: function(v) { return formatearMoneda(v); } }, grid: { color: '#F3EDF0' } }, y: { ticks: { font: { size: 11 }, color: '#463A42' }, grid: { display: false } } } }
        });
      } catch(e) { console.warn('Chart servicios error:', e); }
    } else if (elServicios && elServicios.isConnected) {
      if (canvasServicios) canvasServicios.style.display = 'none';
      if (!elServicios.querySelector('.sin-datos')) {
        const msg = document.createElement('div');
        msg.className = 'sin-datos';
        msg.style.cssText = 'display:flex;align-items:center;justify-content:center;height:100%;color:#9A8F97;font-size:13px';
        msg.textContent = 'Sin datos';
        elServicios.appendChild(msg);
      }
    }
  },

  irPagina(dir) {
    this._pagina = Math.max(0, this._pagina + dir);
    document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'reportes' }));
  },

  setFiltroRango(dias) {
    this._pagina = 0;
    const hoyStr = hoy();
    if (dias === 0) {
      this.filtroDesde = hoyStr; this.filtroHasta = hoyStr;
    } else {
      this.filtroDesde = new Date(Date.now() - dias * 864e5).toISOString().split('T')[0];
      this.filtroHasta = hoyStr;
    }
    document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'reportes' }));
  }
};
