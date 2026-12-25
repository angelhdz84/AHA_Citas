window.mod_citas = {
  diaSeleccionado: hoy(),
  vista: 'semana',
  _dropdownOpen: null,
  ordenAsc: true,
  busquedaActual: '',
  _filtro: '',
  _citaDestacada: null,

  async render() {
    const nav = consumirNavParams();
    if (nav) {
      if (typeof nav.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(nav.fecha)) this.diaSeleccionado = nav.fecha;
      this._filtro = nav.filtro || '';
      this._citaDestacada = nav.citaId ? Number(nav.citaId) : null;
    }
    const citas = await this._cargarCitasDia(this.diaSeleccionado);
    return `
      <div class="space-y-6">
        <header class="page-head">
          <div class="page-head-main">
            <h2 class="page-head-title"><i class="bi bi-calendar-event-fill" style="color:#4E82A8"></i> Agenda</h2>
            <p class="page-head-sub">Confirma llegadas, cobra y gestiona el día</p>
          </div>
          <div class="page-head-actions">
            <button class="btn-ds btn-ds-ghost" onclick="window.mod_citas.abrirConfirmacion()" title="Leer QR o confirmar por nombre">
              <i class="bi bi-qr-code-scan"></i> Llegadas
            </button>
            <button class="sort-toggle ${this.ordenAsc ? 'active' : ''}" onclick="window.mod_citas.toggleOrden()" title="Cambiar orden de hora">
              <i class="bi ${this.ordenAsc ? 'bi-sort-up' : 'bi-sort-down'}"></i> Hora
            </button>
            <button class="btn-ds btn-ds-primary" onclick="window.mod_citas.nuevaCita()">
              <i class="bi bi-plus-lg"></i> Nueva Cita
            </button>
          </div>
        </header>

        <div class="card-ds p-4">
          <div class="flex items-center justify-between mb-4 cal-header-row">
            <button class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors" style="color:#574A53;background:#F3EDF0" onclick="window.mod_citas.cambiarPeriodo(-1)"><i class="bi bi-chevron-left"></i></button>
            <div class="flex items-center gap-3 cal-header-center">
              <h3 class="text-sm font-semibold" style="color:#2B2228" id="calendario-titulo">${this._tituloPeriodo()}</h3>
              <div class="flex rounded-lg overflow-hidden" style="border:1px solid #E4DADF">
                <button id="cal-toggle-hoy" class="px-2.5 py-1 text-xs font-medium" style="color:#6A2C55;background:rgba(106,44,85,0.08)" onclick="window.mod_citas.irAHoy()">Hoy</button>
                <button id="cal-toggle-semana" class="px-2.5 py-1 text-xs font-medium transition-colors ${this.vista === 'semana' ? 'text-white' : ''}" style="border-left:1px solid #E4DADF;${this.vista === 'semana' ? 'background:#6A2C55' : 'color:#574A53;background:#FAF7F8'}" onclick="window.mod_citas.cambiarVista('semana')">Sem</button>
                <button id="cal-toggle-mes" class="px-2.5 py-1 text-xs font-medium transition-colors ${this.vista === 'mes' ? 'text-white' : ''}" style="border-left:1px solid #E4DADF;${this.vista === 'mes' ? 'background:#6A2C55' : 'color:#574A53;background:#FAF7F8'}" onclick="window.mod_citas.cambiarVista('mes')">Mes</button>
              </div>
            </div>
            <button class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors" style="color:#574A53;background:#F3EDF0" onclick="window.mod_citas.cambiarPeriodo(1)"><i class="bi bi-chevron-right"></i></button>
          </div>
          <div class="cal-header-dias grid grid-cols-7 gap-1 text-center text-xs mb-2">
            ${diasSemana().map((d) => `<div class="font-medium py-1" style="color:#574A53">${d.slice(0, 3)}</div>`).join('')}
          </div>
          <div class="grid grid-cols-7 gap-1 mb-4" id="calendario-dias">
            ${await this._generarCalendario()}
          </div>
        </div>

        <div class="space-y-3" id="lista-citas">
          <div id="citas-filtro-chip">${this._chipFiltro()}</div>
          <div class="search-box">
            <i class="bi bi-search"></i>
            <input type="text" id="buscar-cita" class="search-input" placeholder="Buscar por cliente, servicio o profesional..." oninput="window.mod_citas.buscar(this.value)">
          </div>
          <div id="citas-items">${this._renderLista(citas)}</div>
        </div>
      </div>

      <dialog id="modal-cita" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" style="color:#2B2228"><i class="bi bi-calendar-plus" style="color:#6A2C55;margin-right:8px"></i> Nueva Cita</h3>
          <p class="text-xs mb-5" style="color:#9A8F97">Programa una nueva cita</p>
          <div id="form-cita-errores" class="space-y-4">
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="block text-sm font-medium" style="color:#463A42"><i class="bi bi-people" style="margin-right:6px;color:#6A2C55"></i> Cliente <span style="color:#EF4444">*</span></label>
                <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_citas.nuevoClienteDesdeCita()"><i class="bi bi-person-plus" style="margin-right:4px"></i> Cliente nuevo</button>
              </div>
              <div class="custom-select-wrap">
                <button type="button" class="custom-select-trigger" id="trigger-cliente" onclick="window.mod_citas.toggleDropdown('cliente')">
                  <span class="trigger-text placeholder" id="text-cliente">Seleccionar cliente...</span>
                  <i class="bi bi-chevron-down"></i>
                </button>
                <div class="custom-select-dropdown" id="dropdown-cliente" style="display:none"></div>
              </div>
              <select id="cita-cliente" style="display:none"></select>
              <span id="error-cita-cliente" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-tags" style="margin-right:6px;color:#6A2C55"></i> Servicio <span style="color:#EF4444">*</span></label>
              <select id="cita-servicio" class="input-ds w-full">
                <option value="">Seleccionar servicio...</option>
              </select>
              <span id="error-cita-servicio" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-person-badge" style="margin-right:6px;color:#6A2C55"></i> Profesional</label>
              <div class="custom-select-wrap">
                <button type="button" class="custom-select-trigger" id="trigger-profesional" onclick="window.mod_citas.toggleDropdown('profesional')">
                  <span class="trigger-text placeholder" id="text-profesional">Seleccionar profesional...</span>
                  <i class="bi bi-chevron-down"></i>
                </button>
                <div class="custom-select-dropdown" id="dropdown-profesional" style="display:none"></div>
              </div>
              <select id="cita-profesional" style="display:none"></select>
              <span id="error-cita-profesional" class="field-error"></span>
            </div>
            <div class="flex gap-3">
              <div class="flex-1">
                <label class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-calendar" style="margin-right:6px;color:#6A2C55"></i> Fecha <span style="color:#EF4444">*</span></label>
                <input type="date" id="cita-fecha" class="input-ds w-full" value="${hoy()}">
                <span id="error-cita-fecha" class="field-error"></span>
              </div>
              <div class="flex-1">
                <label class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-clock" style="margin-right:6px;color:#6A2C55"></i> Hora <span style="color:#EF4444">*</span></label>
                <input type="time" id="cita-hora" class="input-ds w-full" value="${ahora()}">
                <span id="error-cita-hora" class="field-error"></span>
              </div>
            </div>
            <div class="flex gap-3">
              <div class="flex-1">
                <label class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-percent" style="margin-right:6px;color:#6A2C55"></i> Propina %</label>
                <input type="number" id="cita-propina" class="input-ds w-full" value="0" min="0" step="1">
                <span class="text-xs" style="color:#6E6470">% sobre el monto de la cita</span>
              </div>
              <div class="flex-1">
                <label class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-discount" style="margin-right:6px;color:#6A2C55"></i> Descuento %</label>
                <input type="number" id="cita-descuento" class="input-ds w-full" value="0" min="0" step="1">
                <span class="text-xs" style="color:#6E6470">% sobre el monto de la cita</span>
              </div>
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 mt-6 pt-4" style="border-top:1px solid #F3EDF0">
            <button class="btn-ds btn-ds-ghost" onclick="document.getElementById('modal-cita').close()">Cancelar</button>
            <button class="btn-ds btn-ds-primary" id="btn-guardar-cita" onclick="window.mod_citas.guardar()"><i class="bi bi-check-lg" style="margin-right:4px"></i> Guardar</button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>

      <dialog id="modal-posponer" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px;max-width:400px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <div class="flex items-center gap-2 mb-1">
            <i class="bi bi-calendar-plus" style="font-size:22px;color:#A06A1A"></i>
            <h3 class="text-lg font-semibold" style="color:#2B2228">Reprogramar Cita</h3>
          </div>
          <p class="text-xs mb-4" style="color:#6E6470">Selecciona la nueva fecha y hora</p>
          <div class="flex items-center gap-2 p-2.5 rounded-lg mb-4" style="background:#FAF7F8">
            <span id="posponer-info" style="font-size:13px;color:#463A42"></span>
          </div>
          <div class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-calendar" style="margin-right:6px;color:#6A2C55"></i> Nueva fecha</label>
              <input type="date" id="posponer-fecha" class="input-ds w-full">
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-clock" style="margin-right:6px;color:#6A2C55"></i> Nueva hora</label>
              <input type="time" id="posponer-hora" class="input-ds w-full">
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 mt-6 pt-4" style="border-top:1px solid #F3EDF0">
            <button class="btn-ds btn-ds-ghost" onclick="document.getElementById('modal-posponer').close()">Cancelar</button>
            <button class="btn-ds btn-ds-primary" style="background:#A06A1A" onclick="window.mod_citas.guardarPosponer()"><i class="bi bi-check-lg" style="margin-right:4px"></i> Guardar</button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>

      <dialog id="modal-escanear" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px;max-width:520px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" style="color:#2B2228"><i class="bi bi-qr-code-scan" style="color:#6A2C55;margin-right:8px"></i> Llegadas</h3>
          <p class="text-xs mb-4" style="color:#9A8F97">Escanea el QR, teclea el código de 6 caracteres o confirma por nombre.</p>

          <label for="scan-input" class="block text-sm font-medium mb-1.5" style="color:#463A42">
            <i class="bi bi-upc-scan" style="margin-right:6px;color:#6A2C55"></i> Código del QR
          </label>
          <input type="text" id="scan-input" class="input-ds w-full" autocomplete="off" autocapitalize="characters"
                 placeholder="Escanea o escribe el código…" aria-describedby="scan-ayuda">
          <p id="scan-ayuda" class="text-xs mt-1.5" style="color:#9A8F97">El lector USB escribe aquí. Enter para confirmar. Un QR solo sirve una vez.</p>
          <div id="scan-resultado" class="mt-3" role="status" aria-live="polite"></div>

          <div class="mt-5 pt-4" style="border-top:1px solid #F3EDF0">
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-sm font-semibold" style="color:#463A42"><i class="bi bi-people" style="margin-right:6px;color:#6A2C55"></i>Confirmar por nombre</h4>
              <span class="text-xs" style="color:#9A8F97">citas de hoy sin confirmar</span>
            </div>
            <div id="scan-nombres" class="space-y-2"></div>
          </div>

          <div class="flex justify-end mt-5">
            <button class="btn-ds btn-ds-ghost" onclick="document.getElementById('modal-escanear').close()">Cerrar</button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>

      <dialog id="modal-qr" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px;max-width:420px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" style="color:#2B2228"><i class="bi bi-qr-code" style="color:#6A2C55;margin-right:8px"></i> QR de la cita</h3>
          <div id="qr-contexto" class="text-xs mb-4" style="color:#6E6470"></div>
          <div id="qr-contenido"></div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>`;
  },

  _tituloPeriodo() {
    if (this.vista === 'mes') {
      const d = new Date(this.diaSeleccionado + 'T00:00:00');
      return d.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    }
    const inicio = new Date(this.diaSeleccionado + 'T00:00:00');
    inicio.setDate(inicio.getDate() - inicio.getDay());
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 6);
    const opts = { day: 'numeric', month: 'short' };
    return `${inicio.toLocaleDateString('es-MX', opts)} – ${fin.toLocaleDateString('es-MX', opts)}`;
  },

  async _cargarDots() {
    const todasCitas = await dbLocal.getAll('citas');
    const dots = {};
    todasCitas.forEach(c => {
      if (c.fecha) {
        if (!dots[c.fecha]) dots[c.fecha] = { total: 0, completadas: 0, canceladas: 0 };
        dots[c.fecha].total++;
        if (c.estado === 'completada') dots[c.fecha].completadas++;
        if (c.estado === 'cancelada') dots[c.fecha].canceladas++;
      }
    });
    return dots;
  },

  async _generarCalendario() {
    const dots = await this._cargarDots();
    if (this.vista === 'mes') return this._generarMes(dots);
    return this._generarSemana(dots);
  },

  _generarSemana(dots) {
    const inicio = new Date(this.diaSeleccionado + 'T00:00:00');
    inicio.setDate(inicio.getDate() - inicio.getDay());
    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(inicio);
      d.setDate(inicio.getDate() + i);
      const fechaStr = d.toISOString().split('T')[0];
      const esHoy = fechaStr === hoy();
      const esSel = fechaStr === this.diaSeleccionado;
      const dot = dots[fechaStr];
      const dotColor = dot ? (dot.canceladas > 0 ? '#EF4444' : dot.total >= 3 ? '#6A2C55' : '#10B981') : null;
      html += `<button class="p-2 rounded-xl text-center relative transition-all duration-150 ${esSel ? 'text-white shadow-md' : esHoy ? '' : 'hover:bg-base-200'}" style="${esSel ? 'background:#6A2C55' : esHoy ? 'background:rgba(106,44,85,0.1)' : ''}" onclick="window.mod_citas.seleccionarDia('${fechaStr}')">
        <div class="text-xs font-bold ${esSel ? 'text-white' : esHoy ? 'text-primary' : ''}" style="${!esSel && !esHoy ? 'color:#463A42' : ''}">${d.getDate()}</div>
        ${dotColor ? `<span class="cal-dot absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full" style="background:${dotColor}"></span>` : ''}
      </button>`;
    }
    return html;
  },

  _generarMes(dots) {
    const actual = new Date(this.diaSeleccionado + 'T00:00:00');
    const primerDia = new Date(actual.getFullYear(), actual.getMonth(), 1);
    const ultimoDia = new Date(actual.getFullYear(), actual.getMonth() + 1, 0);
    const startOffset = primerDia.getDay();
    let html = '';
    const totalCeldas = Math.ceil((startOffset + ultimoDia.getDate()) / 7) * 7;
    for (let i = 0; i < totalCeldas; i++) {
      const d = new Date(primerDia);
      d.setDate(primerDia.getDate() + i - startOffset);
      const fechaStr = d.toISOString().split('T')[0];
      const esMesActual = d.getMonth() === actual.getMonth();
      const esHoy = fechaStr === hoy() && esMesActual;
      const esSel = fechaStr === this.diaSeleccionado;
      const dot = dots[fechaStr];
      const dotColor = dot ? (dot.canceladas > 0 ? '#EF4444' : dot.total >= 3 ? '#6A2C55' : '#10B981') : null;
      html += `<button class="p-1.5 rounded-lg text-center relative transition-all duration-150 ${esSel ? 'text-white shadow-md' : esHoy ? '' : 'hover:bg-base-200'}" style="${esSel ? 'background:#6A2C55' : esHoy ? 'background:rgba(106,44,85,0.1)' : ''}${!esMesActual ? 'opacity:0.35' : ''}" onclick="window.mod_citas.seleccionarDia('${fechaStr}')">
        <div class="text-xs font-bold ${esSel ? 'text-white' : esHoy ? 'text-primary' : ''}" style="${!esSel && !esHoy ? 'color:#463A42' : ''}">${d.getDate()}</div>
        ${dotColor ? `<span class="cal-dot absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style="background:${dotColor}"></span>` : ''}
      </button>`;
    }
    return html;
  },

  _filtroTexto(filtro) {
    const mapa = {
      por_cobrar: 'Por cobrar (saldo pendiente)',
      sin_cobrar: 'Completadas con saldo pendiente',
      pendientes: 'Por confirmar',
      qr_vencido: 'QR vencidos',
      completadas: 'Completadas'
    };
    return mapa[filtro] || '';
  },

  _chipFiltro() {
    const texto = this._filtroTexto(this._filtro);
    if (!texto) return '';
    return `<div class="flex items-center gap-2 flex-wrap p-2.5 rounded-xl" style="background:#F8F1F6;border:1px solid #E3CBD9">
      <span class="text-xs font-semibold" style="color:#6A2C55"><i class="bi bi-funnel-fill" style="margin-right:5px"></i>Filtro: ${texto}</span>
      <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_citas.limpiarFiltro()">
        <i class="bi bi-x-lg"></i> Quitar filtro
      </button>
    </div>`;
  },

  limpiarFiltro() {
    this._filtro = '';
    this._citaDestacada = null;
    const chip = document.getElementById('citas-filtro-chip');
    if (chip) chip.innerHTML = '';
    this._refreshLista();
  },

  async _cargarCitasDia(dia) {
    let citas = await dbLocal.where('citas', 'fecha', dia);
    if (!this._filtro) return citas;
    const filtro = this._filtro;
    const conPagado = (filtro === 'por_cobrar' || filtro === 'sin_cobrar');
    const pagosMapa = {};
    if (conPagado && citas.length) {
      const ids = citas.map((c) => c.id);
      const marcas = ids.map(() => '?').join(',');
      const filas = await dbSql.query(
        `SELECT citaId, SUM(CASE WHEN tipo = 'reembolso' THEN -montoCentavos ELSE montoCentavos END) AS pagadoCentavos
         FROM pagos WHERE anuladoEn IS NULL AND citaId IN (${marcas}) GROUP BY citaId`,
        ids
      );
      filas.forEach((f) => { pagosMapa[f.citaId] = Number(f.pagadoCentavos || 0); });
    }
    if (conPagado) {
      citas = citas.filter((c) => {
        if (c.estado === 'cancelada') return false;
        const total = Number(c.montoCentavos || 0) - Number(c.descuentoCentavos || 0);
        const pagado = pagosMapa[c.id] || 0;
        if (filtro === 'sin_cobrar') return c.estado === 'completada' && pagado < total - 0.5;
        return total - pagado > 0.5;
      });
      citas.forEach((c) => { c.pagadoCentavos = pagosMapa[c.id] || 0; });
    } else if (filtro === 'pendientes') {
      citas = citas.filter((c) => c.estado === 'pendiente');
    } else if (filtro === 'completadas') {
      citas = citas.filter((c) => c.estado === 'completada');
    } else if (filtro === 'qr_vencido') {
      const ahora = Date.now();
      citas = citas.filter((c) => c.qrToken && !c.qrUsadoEn && c.qrExpira && Number(c.qrExpira) < ahora);
    }
    return citas;
  },

  _renderLista(citas, query) {
    if (citas.length === 0) return `<div class="text-center py-12">
  <i class="bi bi-calendar-plus" style="font-size:36px;color:#D8CCD3;display:block;margin-bottom:8px"></i>
  <p style="color:#574A53;font-size:14px;font-weight:500">${this._filtro ? 'Sin citas con este filtro' : 'Sin citas para este día'}</p>
  <p style="color:#9A8F97;font-size:12px;margin-top:4px">${this._filtro ? 'Prueba quitar el filtro o cambia de día.' : '¿Un hueco en la agenda?'}</p>
  <button class="btn-ds btn-ds-primary mt-4" onclick="window.mod_citas.nuevaCita()">
    <i class="bi bi-plus-lg"></i> Agendar ahora
  </button>
</div>`;
    return [...citas].sort((a, b) => this.ordenAsc ? (a.hora || '').localeCompare(b.hora || '') : (b.hora || '').localeCompare(a.hora || '')).map((c, i) => {
      const target = Number(c.id) === Number(this._citaDestacada);
      const saldo = c.pagadoCentavos !== undefined
        ? ((Number(c.montoCentavos || 0) - Number(c.descuentoCentavos || 0) - Number(c.pagadoCentavos || 0)) / 100)
        : null;
      return `
              <div class="card-ds p-4 stagger-item${target ? ' is-target' : ''}" ${target ? 'data-cita-target="1"' : ''} style="animation-delay:${i*70}ms${c.estado !== 'pendiente' && !target ? ';opacity:0.7' : ''}">
                <div class="flex items-center gap-4 mb-2">
                  <div class="text-center" style="min-width:56px">
                    <div class="text-base font-bold" style="color:#6A2C55">${(c.hora || '').slice(0, 5)}</div>
                  </div>
                  <div class="flex items-center gap-3 flex-1 min-w-0">
                    ${avatarHtml(c.clienteNombre, c.clienteAvatar, 36)}
                    <div class="min-w-0">
                      <p class="text-sm font-semibold truncate" style="color:#2B2228">${resaltarCoincidencia(c.clienteNombre, query) || 'Cliente'}</p>
                      <p class="text-xs truncate" style="color:#574A53">${resaltarCoincidencia(c.servicioNombre, query) || ''}${c.profesionalNombre ? ' · ' + resaltarCoincidencia(c.profesionalNombre, query) : ''}</p>
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    ${_badgeEstado(c.estado)}
                    ${saldo !== null && saldo > 0.009 ? `<p class="text-xs mt-1" style="color:#B45309;font-variant-numeric:tabular-nums">${formatearMoneda(saldo)} pend.</p>` : ''}
                    ${saldo !== null && saldo <= 0.009 ? `<p class="text-xs mt-1" style="color:#059669">Pagado</p>` : ''}
                  </div>
                </div>
                ${this._renderAcciones(c)}
              </div>
            `;
    }).join('');
  },

  _etiquetaEstado(estado) {
    const mapa = {
      pendiente: 'Por confirmar', confirmada: 'Confirmada', completada: 'Completada',
      cancelada: 'Cancelada', no_asistio: 'No asistió'
    };
    return mapa[estado] || 'Pendiente';
  },

  _badgeEstado(estado) {
    if (estado === 'completada') return 'badge-ok';
    if (estado === 'cancelada' || estado === 'no_asistio') return 'badge-err';
    if (estado === 'confirmada') return 'badge-info';
    return 'badge-warn';
  },

  _renderAcciones(c) {
    const puedeQR = c.estado === 'pendiente' || c.estado === 'confirmada';
    const puedePagar = c.estado === 'completada';
    const puedeReembolsar = c.estado === 'completada';
    const botones = [];
    if (c.estado === 'pendiente') {
      botones.push(`<button class="btn-action-primary" onclick="window.mod_citas.confirmarManual(${c.id})"><i class="bi bi-check2-circle"></i> Confirmar</button>`);
    } else if (c.estado === 'confirmada') {
      botones.push(`<button class="btn-action-primary" onclick="window.mod_citas.completar(${c.id})"><i class="bi bi-check-lg"></i> Completar</button>`);
    }
    // Botón QR (solo si estado permite QR)
    if (puedeQR) {
      botones.push(`<button class="btn-action-icon" data-tip="QR" onclick="window.mod_citas.abrirQR(${c.id})"><i class="bi bi-qr-code"></i></button>`);
    }
    // Acciones para cita completada: reembolsar y ver detalles de pago
    if (puedePagar) {
      botones.push(`<button class="btn-action-label btn-reembolsar" onclick="window.mod_citas.reembolsar(${c.id})"><i class="bi bi-arrow-undo"></i> Reembolsar</button>`);
    }
    if (c.estado === 'pendiente') {
      botones.push(`<button class="btn-action-icon btn-posponer" data-tip="Reprogramar" onclick="window.mod_citas.posponer(${c.id})"><i class="bi bi-calendar-plus"></i></button>`);
      botones.push(`<button class="btn-action-icon btn-cancelar-icon" data-tip="Cancelar" onclick="window.mod_citas.cancelar(${c.id})"><i class="bi bi-x-lg"></i></button>`);
    }
    return `<div class="flex items-center gap-2 pt-2.5" style="border-top:1px solid #F3EDF0">${botones.join('')}</div>`;
  },

  async seleccionarDia(dia) {
    this.diaSeleccionado = dia;
    // Regenerar calendario para señalar visualmente el día seleccionado
    const cal = document.getElementById('calendario-dias');
    const titulo = document.getElementById('calendario-titulo');
    const lista = document.getElementById('citas-items');
    const citas = await this._cargarCitasDia(dia);
    if (cal) cal.innerHTML = await this._generarCalendario();
    if (titulo) titulo.textContent = this._tituloPeriodo();
    if (lista) { lista.innerHTML = this._renderLista(citas); return; }
    document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
  },

  async cambiarVista(v) {
    this.vista = v;
    const cal = document.getElementById('calendario-dias');
    const titulo = document.getElementById('calendario-titulo');
    if (cal) { cal.innerHTML = await this._generarCalendario(); }
    if (titulo) { titulo.textContent = this._tituloPeriodo(); }
    this._actualizarToggleVista();
  },

  _actualizarToggleVista() {
    const sem = document.getElementById('cal-toggle-semana');
    const mes = document.getElementById('cal-toggle-mes');
    const isSem = this.vista === 'semana';
    if (sem) { sem.style.cssText = 'border-left:1px solid #E4DADF;' + (isSem ? 'background:#6A2C55;color:white' : 'color:#574A53;background:#FAF7F8'); }
    if (mes) { mes.style.cssText = 'border-left:1px solid #E4DADF;' + (isSem ? 'color:#574A53;background:#FAF7F8' : 'background:#6A2C55;color:white'); }
  },

  irAHoy() {
    this.diaSeleccionado = hoy();
    const cal = document.getElementById('calendario-dias');
    const titulo = document.getElementById('calendario-titulo');
    const lista = document.getElementById('citas-items');
    Promise.all([
      cal ? this._generarCalendario() : '',
      this._cargarCitasDia(this.diaSeleccionado)
    ]).then(([calHtml, citas]) => {
      if (cal) cal.innerHTML = calHtml;
      if (titulo) titulo.textContent = this._tituloPeriodo();
      if (lista) lista.innerHTML = this._renderLista(citas);
    });
  },

  async cambiarPeriodo(dir) {
    const d = new Date(this.diaSeleccionado + 'T00:00:00');
    if (this.vista === 'mes') {
      d.setMonth(d.getMonth() + dir);
      d.setDate(1);
    } else {
      d.setDate(d.getDate() + dir * 7);
    }
    this.diaSeleccionado = d.toISOString().split('T')[0];
    const cal = document.getElementById('calendario-dias');
    const titulo = document.getElementById('calendario-titulo');
    const lista = document.getElementById('citas-items');
    if (cal) { cal.innerHTML = await this._generarCalendario(); }
    if (titulo) { titulo.textContent = this._tituloPeriodo(); }
    if (lista) { const citas = await this._cargarCitasDia(this.diaSeleccionado); lista.innerHTML = this._renderLista(citas); }
  },

  async nuevaCita() {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const modal = document.getElementById('modal-cita');
    if (!modal) return;
    this.cargarSelects();
    modal.showModal();
  },

  nuevoClienteDesdeCita() {
    if (this._clienteModalCloseAdded) return;
    const modal = document.getElementById('modal-cliente');
    if (!modal) return;
    this._clienteModalCloseAdded = true;
    window.AHA_CLIENTE_DESDE_CITA = true;
    const handler = () => {
      modal.removeEventListener('close', handler);
      this._clienteModalCloseAdded = false;
      window.AHA_CLIENTE_DESDE_CITA = false;
      const id = window.AHA_ULTIMO_CLIENTE_ID;
      if (id) {
        window.AHA_ULTIMO_CLIENTE_ID = null;
        this.cargarSelects().then(() => {
          const opt = document.querySelector('#dropdown-cliente .custom-select-option[data-value="' + id + '"]');
          if (opt) this.seleccionarOption('cliente', id, opt);
        });
      }
    };
    modal.addEventListener('close', handler);
    window.mod_clientes.nuevoCliente();
  },

  async cargarSelects() {
    const clientes = await dbLocal.getAll('clientes');
    const selCliente = document.getElementById('cita-cliente');
    if (selCliente) selCliente.innerHTML = '<option value="">Seleccionar cliente...</option>' + clientes.map(c => `<option value="${c.id}">${c.nombre}</option>`).join('');
    const ddCliente = document.getElementById('dropdown-cliente');
    if (ddCliente) ddCliente.innerHTML = clientes.map(c => this._optHtml('cliente', c)).join('');
    const txtCliente = document.getElementById('text-cliente');
    if (txtCliente) { txtCliente.textContent = 'Seleccionar cliente...'; txtCliente.classList.add('placeholder'); }

    const servicios = await dbLocal.getAll('servicios');
    const selServicio = document.getElementById('cita-servicio');
    if (selServicio) selServicio.innerHTML = '<option value="">Seleccionar servicio...</option>' + servicios.map(s => `<option value="${s.id}">${s.nombre} - ${formatearMoneda(s.precio)}</option>`).join('');

    const profesionales = await dbLocal.getAll('profesionales');
    const selProf = document.getElementById('cita-profesional');
    if (selProf) selProf.innerHTML = '<option value="">Seleccionar profesional...</option>' + profesionales.map(p => `<option value="${p.id}">${p.nombre}</option>`).join('');
    const ddProf = document.getElementById('dropdown-profesional');
    if (ddProf) ddProf.innerHTML = profesionales.map(p => this._optHtml('profesional', p)).join('');
    const txtProf = document.getElementById('text-profesional');
    if (txtProf) { txtProf.textContent = 'Seleccionar profesional...'; txtProf.classList.add('placeholder'); }
  },

  _optHtml(tipo, item) {
    if (tipo === 'cliente') {
      const avatar = item.avatar ? `<img src="${item.avatar}" class="avatar-img" style="width:28px;height:28px">` : `<div class="avatar-placeholder" style="width:28px;height:28px;font-size:11px">${(item.nombre||'?')[0]}</div>`;
      return `<div class="custom-select-option" data-value="${item.id}" onclick="window.mod_citas.seleccionarOption('cliente',${item.id},this)">
        ${avatar}
        <div class="opt-info"><div class="opt-name">${item.nombre||''}</div></div>
      </div>`;
    }
    if (tipo === 'profesional') {
      const avatar = item.avatar ? `<img src="${item.avatar}" class="avatar-img" style="width:28px;height:28px">` : `<div class="avatar-placeholder" style="width:28px;height:28px;font-size:11px">${(item.nombre||'?')[0]}</div>`;
      return `<div class="custom-select-option" data-value="${item.id}" onclick="window.mod_citas.seleccionarOption('profesional',${item.id},this)">
        ${avatar}
        <div class="opt-info"><div class="opt-name">${item.nombre||''}</div><div class="opt-sub">${item.especialidad||''}</div></div>
      </div>`;
    }
    return '';
  },

  toggleDropdown(tipo) {
    this.cerrarDropdown(null);
    const dd = document.getElementById('dropdown-' + tipo);
    const trigger = document.getElementById('trigger-' + tipo);
    if (!dd) return;
    const abierto = dd.style.display !== 'none';
    dd.style.display = abierto ? 'none' : 'block';
    if (trigger) trigger.classList.toggle('open', !abierto);
    this._dropdownOpen = abierto ? null : tipo;
  },

  cerrarDropdown(excluir) {
    ['cliente','profesional'].forEach(t => {
      if (t === excluir) return;
      const dd = document.getElementById('dropdown-' + t);
      const trigger = document.getElementById('trigger-' + t);
      if (dd) dd.style.display = 'none';
      if (trigger) trigger.classList.remove('open');
    });
    this._dropdownOpen = null;
  },

  seleccionarOption(tipo, id, el) {
    const dd = document.getElementById('dropdown-' + tipo);
    const trigger = document.getElementById('trigger-' + tipo);
    const text = document.getElementById('text-' + tipo);
    const sel = document.getElementById('cita-' + tipo);
    const optEl = el.querySelector('.opt-name');
    if (text) { text.textContent = optEl ? optEl.textContent : ''; text.classList.remove('placeholder'); }
    if (sel) sel.value = id;
    if (dd) dd.style.display = 'none';
    if (trigger) trigger.classList.remove('open');
    this._dropdownOpen = null;
    dd.querySelectorAll('.custom-select-option').forEach(o => o.classList.remove('selected'));
    el.classList.add('selected');
  },

  async guardar() {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    limpiarErrores('form-cita-errores');
    let hasError = false;
    const clienteId = parseInt(document.getElementById('cita-cliente')?.value);
    if (!clienteId) { mostrarErrorCampo('cita-cliente', 'error-cita-cliente', 'Selecciona un cliente'); hasError = true; }
    const servicioId = parseInt(document.getElementById('cita-servicio')?.value);
    if (!servicioId) { mostrarErrorCampo('cita-servicio', 'error-cita-servicio', 'Selecciona un servicio'); hasError = true; }
    const fecha = document.getElementById('cita-fecha')?.value;
    if (!fecha) { mostrarErrorCampo('cita-fecha', 'error-cita-fecha', 'Selecciona una fecha'); hasError = true; }
    const hora = document.getElementById('cita-hora')?.value;
    if (!hora) { mostrarErrorCampo('cita-hora', 'error-cita-hora', 'Selecciona una hora'); hasError = true; }
    if (hasError) { document.querySelector('#form-cita-errores .input-error')?.focus(); return; }
    cargarBtn('btn-guardar-cita', true);
    try {
      const cliente = await dbLocal.get('clientes', clienteId);
      const servicio = await dbLocal.get('servicios', servicioId);
      const profesionalId = parseInt(document.getElementById('cita-profesional')?.value);
      const profesional = profesionalId ? await dbLocal.get('profesionales', profesionalId) : null;
      const montoBase = (servicio?.precio || 0) * 100; // precio en centavos
      const propinaPct = parseInt(document.getElementById('cita-propina')?.value) || 0;
      const descuentoPct = parseInt(document.getElementById('cita-descuento')?.value) || 0;
      const propinaCentavos = Math.round(montoBase * propinaPct / 100);
      const descuentoCentavos = Math.round(montoBase * descuentoPct / 100);
      const montoTotalCentavos = montoBase + propinaCentavos - descuentoCentavos;

      const cita = {
        clienteId,
        clienteNombre: cliente?.nombre || '',
        clienteAvatar: cliente?.avatar || '',
        servicioId,
        servicioNombre: servicio?.nombre || '',
        profesionalId: profesionalId || null,
        profesionalNombre: profesional?.nombre || '',
        fecha,
        hora,
        duracion: servicio?.duracion || 60,
        montoCentavos: montoTotalCentavos,
        descuentoCentavos: descuentoCentavos,
        estado: 'pendiente',
        creadoEn: new Date().toISOString()
      };
      await db.citas.put(cita);

      // Registrar pago al agendar (anticipo) si el monto total > 0
      if (montoTotalCentavos > 0) {
        await db.pagos.put({
          citaId: cita.id,
          tipo: 'anticipo',
          montoCentavos: montoTotalCentavos,
          propinaCentavos: propinaCentavos,
          metodo: 'efectivo',
          empleadoId: window.AHA_SESION?.id || null,
          empleadoNombre: window.AHA_SESION?.nombre || '',
          fechaOperativa: fecha,
          creadoEn: Date.now(),
          nota: 'Anticipo al agendar cita'
        });
      }
      document.getElementById('modal-cita')?.close();
      mostrarToast('bi-check-circle', 'Cita agendada', `${cliente?.nombre} - ${hora}`, 'alert-success');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
    } catch (e) {
      console.error('No se pudo guardar la cita:', e);
      mostrarToast('bi-exclamation-triangle', 'No se pudo guardar la cita', String((e && e.message) || e), 'alert-error');
    } finally { cargarBtn('btn-guardar-cita', false); }
  },

  postRender() {
    if (!this._dropdownInit) {
      document.addEventListener('click', (e) => {
        if (this._dropdownOpen && !e.target.closest('.custom-select-wrap')) {
          this.cerrarDropdown(null);
        }
      });
      this._dropdownInit = true;
    }
    if (window.accionPendiente === 'nuevaCita') {
      window.accionPendiente = null;
      this.nuevaCita();
    }
    const target = document.querySelector('[data-cita-target="1"]');
    if (target) {
      const suave = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      setTimeout(() => target.scrollIntoView({ block: 'center', behavior: suave ? 'smooth' : 'auto' }), 120);
    }

    // Swipe horizontal en el calendario (móvil)
    const cal = document.getElementById('calendario-dias');
    if (cal) {
      let sx = 0, sy = 0, swiping = false;
      cal.addEventListener('touchstart', (e) => {
        const t = e.touches[0];
        sx = t.clientX; sy = t.clientY; swiping = true;
      }, { passive: true });
      cal.addEventListener('touchend', (e) => {
        if (!swiping) return;
        swiping = false;
        const t = e.changedTouches[0];
        const dx = t.clientX - sx;
        const dy = t.clientY - sy;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
          this.cambiarPeriodo(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
      cal.addEventListener('touchcancel', () => { swiping = false; }, { passive: true });
    }
  },

  async completar(id) {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    const estadoAnterior = cita.estado;
    const montoTotal = Number(cita.montoCentavos || 0);
    const propinaDeLaCita = Number(cita.descuentoCentavos || 0); // lo que ya venía de descuento

    // Crear registro de pago (ingreso neto): tipo 'pago', monto total incluye propina menos descuento
    await db.pagos.put({
      citaId: cita.id,
      tipo: 'pago',
      montoCentavos: montoTotal,
      propinaCentavos: 0, // la propina ya quedó incluida en montoCentavos al guardar
      metodo: 'efectivo', // se puede mejorar para preguntar al usuario
      empleadoId: window.AHA_SESION?.id || null,
      empleadoNombre: window.AHA_SESION?.nombre || '',
      fechaOperativa: cita.fecha || hoy(),
      creadoEn: Date.now(),
      nota: 'Cita completada'
    });

    cita.estado = 'completada';
    await db.citas.put(cita);
    const cliente = await dbLocal.get('clientes', cita.clienteId);
    if (cliente) {
      cliente.totalVisitas = (cliente.totalVisitas || 0) + 1;
      await db.clientes.put(cliente);
    }
    if (window.AHA_AUDIT) {
      await AHA_AUDIT._registrarSeguro({
        accion: 'citas.completar',
        entidad: 'citas',
        entidadId: cita.id,
        detalle: {
          cliente: cita.clienteNombre || '',
          servicio: cita.servicioNombre || '',
          fecha: cita.fecha || '',
          hora: cita.hora || '',
          monto: formatearMoneda(montoTotal / 100)
        }
      });
    }
    // El dinero sale de pagos (Fase 4-5): completar no registra ingreso como tal,
    // el ingreso ya salió al crear el pago arriba. El toast deshacer revierte el pago.
    mostrarToastDeshacer('bi-check-circle-fill', 'Cita completada', `${cita.clienteNombre || ''} - ${cita.hora || ''}`, 'alert-success', 5000, async () => {
      cita.estado = estadoAnterior || 'pendiente';
      await db.citas.put(cita);
      // Rever el pago creado
      await db.pagos.put({
        citaId: cita.id,
        tipo: 'pago',
        montoCentavos: 0,
        propinaCentavos: 0,
        metodo: 'efectivo',
        empleadoId: window.AHA_SESION?.id || null,
        empleadoNombre: window.AHA_SESION?.nombre || '',
        fechaOperativa: cita.fecha || hoy(),
        anuladoEn: Date.now(),
        anuladoPor: window.AHA_SESION?.nombre || '',
        nota: 'Anulado por deshacer cita completada'
      });
      if (cliente) {
        cliente.totalVisitas = Math.max(0, (cliente.totalVisitas || 0) - 1);
        await db.clientes.put(cliente);
      }
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
    });
    const citas = await this._cargarCitasDia(this.diaSeleccionado);
    const lista = document.getElementById('citas-items');
    if (lista) { lista.innerHTML = this._renderLista(citas); }
  },

  async cancelar(id) {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    const estadoAnterior = cita.estado;
    cita.estado = 'cancelada';
    await db.citas.put(cita);
    mostrarToastDeshacer('bi-x-circle-fill', 'Cita cancelada', `${cita.clienteNombre || ''} - ${cita.hora || ''}`, 'alert-error', 5000, async () => {
      cita.estado = estadoAnterior || 'pendiente';
      await db.citas.put(cita);
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
    });
    const citas = await this._cargarCitasDia(this.diaSeleccionado);
    const lista = document.getElementById('citas-items');
    if (lista) { lista.innerHTML = this._renderLista(citas); }
  },

  _posponerData: null,

  async posponer(id) {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    this._posponerData = { id: cita.id, fechaOrig: cita.fecha, horaOrig: cita.hora };
    const modal = document.getElementById('modal-posponer');
    if (!modal) return;
    document.getElementById('posponer-info').innerHTML = `<i class="bi bi-person" style="color:#6A2C55;font-size:14px"></i> ${cita.clienteNombre || ''} · ${cita.servicioNombre || ''}`;
    document.getElementById('posponer-fecha').value = cita.fecha || hoy();
    document.getElementById('posponer-hora').value = cita.hora || '';
    modal.showModal();
  },

  async guardarPosponer() {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const fecha = document.getElementById('posponer-fecha')?.value;
    const hora = document.getElementById('posponer-hora')?.value;
    if (!fecha || !hora) { mostrarToast('bi-exclamation-triangle', 'Completa fecha y hora', '', 'alert-warning'); return; }
    if (!this._posponerData?.id) return;

    // Reprogramar la cita reprograma su QR: token/código nuevos y vencimiento
    // calculado desde la nueva fecha/hora. El QR anterior queda inválido.
    let reprogramada;
    try {
      reprogramada = await window.AHA_QR.reprogramar(this._posponerData.id, fecha, hora);
    } catch (e) {
      console.warn('No se pudo reprogramar la cita:', e);
      mostrarToast('bi-exclamation-triangle', 'No se pudo reprogramar', String((e && e.message) || e), 'alert-error');
      return;
    }
    const anterior = reprogramada.anterior;
    const cita = reprogramada.cita;
    const qrReemitido = !!reprogramada.qr;

    if (window.AHA_AUDIT) {
      await AHA_AUDIT._registrarSeguro({
        accion: 'citas.reprogramar',
        entidad: 'citas',
        entidadId: cita.id,
        detalle: {
          cliente: cita.clienteNombre || '',
          fechaAnterior: anterior.fecha || '',
          horaAnterior: anterior.hora || '',
          fechaNueva: fecha,
          horaNueva: hora,
          qrReemitido
        }
      });
    }

    document.getElementById('modal-posponer')?.close();
    const detalle = `${cita.clienteNombre || ''} - ${fecha} ${hora}${qrReemitido ? ' · QR actualizado' : ''}`;
    mostrarToastDeshacer('bi-calendar-plus', 'Cita reprogramada', detalle, 'alert-warning', 5000, async () => {
      // Deshacer restaura también el QR anterior (token, código y vencimiento)
      await db.citas.put(anterior);
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
    });
    this._refreshLista();
  },

  async reembolsar(id) {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    const monto = formatearMoneda(Number(cita.montoCentavos) / 100);
    confirmarPersonalizado(
      'Confirmar reembolso',
      `Se registrará un reembolso de ${monto} a ${cita.clienteNombre || 'cliente'} y la cita volverá a pendiente.`,
      'danger',
      async (motivo) => {
        const nota = motivo ? `Reembolso: ${motivo}` : `Reembolso solicitado por ${this._empleado()}`;
        await db.pagos.put({
          citaId: cita.id,
          tipo: 'reembolso',
          montoCentavos: Number(cita.montoCentavos || 0),
          propinaCentavos: 0,
          metodo: 'efectivo',
          empleadoId: window.AHA_SESION?.id || null,
          empleadoNombre: window.AHA_SESION?.nombre || '',
          fechaOperativa: hoy(),
          creadoEn: Date.now(),
          nota
        });
        cita.estado = 'pendiente';
        await db.citas.put(cita);
        if (window.AHA_AUDIT) {
          await AHA_AUDIT._registrarSeguro({
            accion: 'pagos.reembolso',
            entidad: 'citas',
            entidadId: cita.id,
            detalle: {
              cliente: cita.clienteNombre || '',
              monto,
              motivo: motivo || '',
              fechaOperativa: cita.fecha || hoy()
            }
          });
        }
        mostrarToast('bi-arrow-undo', 'Reembolsado', `${cita.clienteNombre || ''} - ${cita.hora || ''}`, 'alert-success');
        const citas = await this._cargarCitasDia(this.diaSeleccionado);
        const lista = document.getElementById('citas-items');
        if (lista) { lista.innerHTML = this._renderLista(citas); }
      },
      'Reembolsar',
      { motivo: true, placeholder: 'Ej. Cliente insatisfecho' }
    );
  },

  async _refreshLista() {
    const citas = await this._cargarCitasDia(this.diaSeleccionado);
    const lista = document.getElementById('citas-items');
    if (lista) { lista.innerHTML = this._renderLista(citas); }
  },

  async buscar(query) {
    this.busquedaActual = query;
    const container = document.getElementById('citas-items');
    if (!container) return;
    if (!query || query.length < 2) {
      const citas = await this._cargarCitasDia(this.diaSeleccionado);
      container.innerHTML = this._renderLista(citas);
      return;
    }
    const citas = await this._cargarCitasDia(this.diaSeleccionado);
    const q = query.toLowerCase();
    const filtradas = citas.filter(c =>
      (c.clienteNombre || '').toLowerCase().includes(q) ||
      (c.servicioNombre || '').toLowerCase().includes(q) ||
      (c.profesionalNombre || '').toLowerCase().includes(q)
    );
    container.innerHTML = this._renderLista(filtradas, query);
  },

  toggleOrden() {
    this.ordenAsc = !this.ordenAsc;
    const btn = document.querySelector('button.sort-toggle');
    if (btn) {
      btn.className = 'sort-toggle' + (this.ordenAsc ? ' active' : '');
      btn.innerHTML = `<i class="bi ${this.ordenAsc ? 'bi-sort-up' : 'bi-sort-down'}"></i> Hora`;
    }
    if (this.busquedaActual && this.busquedaActual.length >= 2) {
      this.buscar(this.busquedaActual);
    } else {
      this._refreshLista();
    }
  },

  /* ============================================================
   * Llegadas: QR de un solo uso + confirmación manual por nombre
   * ============================================================ */
  _qrCitaId: null,
  _qrDataUrl: null,

  _empleado() {
    return (window.AHA_SESION && window.AHA_SESION.nombre) || 'Mostrador';
  },

  _esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  _fechaHoraMs(ms) {
    if (!ms) return '—';
    return new Date(Number(ms)).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\.$/, '');
  },

  async abrirConfirmacion() {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const modal = document.getElementById('modal-escanear');
    if (!modal) return;
    await this._pintarLlegadas();
    const res = document.getElementById('scan-resultado');
    if (res) res.innerHTML = '';
    const input = document.getElementById('scan-input');
    if (input) {
      input.value = '';
      if (!this._scanInit) {
        this._scanInit = true;
        input.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const valor = input.value;
          input.value = '';
          this.procesarEscaneo(valor);
        });
      }
    }
    modal.showModal();
    setTimeout(() => { this._enfocarScan(); }, 80);
  },

  _enfocarScan() {
    const input = document.getElementById('scan-input');
    const modal = document.getElementById('modal-escanear');
    if (!input || !modal || !modal.open) return;
    try { input.focus(); input.select(); } catch (e) {}
  },

  async _pintarLlegadas() {
    const cont = document.getElementById('scan-nombres');
    if (!cont) return;
    const citas = (await dbLocal.where('citas', 'fecha', hoy()))
      .filter((c) => c.estado === 'pendiente' || !c.estado)
      .sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
    if (!citas.length) {
      cont.innerHTML = '<p class="text-xs" style="color:#6E6470">No hay citas pendientes por confirmar hoy.</p>';
      return;
    }
    cont.innerHTML = citas.map((c) => `
      <div class="card-ds p-3 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="text-sm font-medium truncate" style="color:#2B2228">${this._esc(c.hora)} · ${this._esc(c.clienteNombre || 'Cliente')}</p>
          <p class="text-xs truncate" style="color:#6E6470">${this._esc(c.servicioNombre || '')}</p>
        </div>
        <button class="btn-ds btn-ds-primary btn-ds-sm" onclick="window.mod_citas.confirmarManual(${c.id})">
          <i class="bi bi-check2-circle"></i> Confirmar
        </button>
      </div>`).join('');
  },

  _mostrarResultadoLlegada(r) {
    const caja = document.getElementById('scan-resultado');
    if (!caja) return;
    const cita = r.cita;
    let icono = 'bi-check-circle-fill';
    let color = '#059669';
    let titulo = 'Cita confirmada';
    let detalle = '';
    if (r.ok) {
      detalle = `${cita.clienteNombre || 'Cliente'} · ${cita.hora || ''} · ${cita.servicioNombre || ''}`;
    } else {
      icono = 'bi-exclamation-triangle-fill';
      color = '#B45309';
      if (r.motivo === 'vacio') { titulo = 'Sin código'; detalle = 'Escanea o escribe el código de la cita.'; }
      else if (r.motivo === 'no_existe') { titulo = 'QR no reconocido'; detalle = 'Ninguna cita tiene ese código. Revisa o confirma por nombre.'; }
      else if (r.motivo === 'usado') {
        titulo = 'QR ya utilizado';
        detalle = `${cita.clienteNombre || 'Cliente'} · usado ${this._fechaHoraMs(cita.qrUsadoEn)}${cita.qrUsadoPor ? ' por ' + cita.qrUsadoPor : ''}. Un QR solo sirve una vez.`;
      }
      else if (r.motivo === 'expirado') {
        titulo = 'QR vencido';
        detalle = `${cita.clienteNombre || 'Cliente'} · venció ${this._fechaHoraMs(cita.qrExpira)}. Reenvía el QR desde la agenda o confirma por nombre.`;
      }
      else if (r.motivo === 'sin_qr') { titulo = 'Cita sin QR emitido'; detalle = 'Genera el QR desde la cita o confirma por nombre.'; }
      else { titulo = 'No se pudo confirmar'; detalle = ''; }
    }
    caja.innerHTML = `
      <div class="flex items-start gap-3 p-3 rounded-xl" style="background:${r.ok ? '#ECFDF5' : '#FFFBEB'};border:1px solid ${r.ok ? '#A7F3D0' : '#FDE68A'}">
        <i class="bi ${icono}" style="color:${color};font-size:18px;margin-top:1px"></i>
        <div class="min-w-0">
          <p class="text-sm font-semibold" style="color:#2B2228">${this._esc(titulo)}</p>
          <p class="text-xs mt-0.5" style="color:#574A53">${this._esc(detalle)}</p>
        </div>
      </div>`;
  },

  async procesarEscaneo(entrada) {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const r = await window.AHA_QR.consumir(entrada, this._empleado());
    this._mostrarResultadoLlegada(r);
    this._enfocarScan();
    if (!r.ok) return;
    await this._pintarLlegadas();
    if (r.cita && r.cita.fecha === this.diaSeleccionado) await this._refreshLista();
    this._enfocarScan();
  },

  async confirmarManual(id) {
    if (window.AHA_CAJA && !(await window.AHA_CAJA.exigir())) return;
    const r = await window.AHA_QR.confirmarManual(id, this._empleado());
    if (!r.ok) {
      mostrarToast('bi-exclamation-triangle', 'No se pudo confirmar', 'La cita ya no está pendiente', 'alert-warning');
      return;
    }
    mostrarToast('bi-check2-circle', 'Cita confirmada', `${r.cita.clienteNombre || ''} · ${r.cita.hora || ''}`, 'alert-success');
    const modalScan = document.getElementById('modal-escanear');
    if (modalScan && modalScan.open) {
      this._mostrarResultadoLlegada({ ok: true, cita: r.cita });
      await this._pintarLlegadas();
      if (r.cita.fecha === this.diaSeleccionado) await this._refreshLista();
      this._enfocarScan();
    } else if (r.cita.fecha === this.diaSeleccionado) {
      await this._refreshLista();
    } else {
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
    }
  },

  /* ============================================================
   * Modal de QR: imagen, código corto, compartir, imprimir, expirar
   * ============================================================ */
  async abrirQR(id) {
    let cita = await dbLocal.get('citas', id);
    if (!cita) return;
    const ahora = Date.now();
    const puedeEmitir = cita.estado === 'pendiente' || cita.estado === 'confirmada';
    const vigente = cita.qrToken && !cita.qrUsadoEn && Number(cita.qrExpira || 0) > ahora;

    // Si no hay QR vigente (nuevo, vencido o ya consumido) se emite uno nuevo
    if (puedeEmitir && !vigente) {
      await window.AHA_QR.emitir(id);
      cita = await dbLocal.get('citas', id);
    }

    this._qrCitaId = id;
    const modal = document.getElementById('modal-qr');
    if (!modal) return;
    this._pintarQR(cita);
    modal.showModal();
  },

  _pintarQR(cita) {
    const ctx = document.getElementById('qr-contexto');
    const cont = document.getElementById('qr-contenido');
    if (!cont) return;

    if (ctx) {
      ctx.innerHTML = `<i class="bi bi-person" style="margin-right:4px"></i>${this._esc(cita.clienteNombre || 'Cliente')} · ${this._esc(cita.hora || '')} · ${this._esc(cita.servicioNombre || '')}`;
    }

    const ahora = Date.now();
    const tieneQR = !!cita.qrToken;
    const usado = !!cita.qrUsadoEn;
    const expirado = tieneQR && !usado && Number(cita.qrExpira || 0) <= ahora;
    const vigente = tieneQR && !usado && !expirado;
    const puedeEmitir = cita.estado === 'pendiente' || cita.estado === 'confirmada';

    const estadoHtml = usado
      ? `<div class="p-3 rounded-xl mb-4 text-xs" style="background:#F3EDF0;color:#574A53">
           <i class="bi bi-check2-all" style="color:#059669;margin-right:6px"></i>
           QR usado ${this._esc(this._fechaHoraMs(cita.qrUsadoEn))}${cita.qrUsadoPor ? ' por ' + this._esc(cita.qrUsadoPor) : ''}. Ya no sirve para confirmar.
         </div>`
      : expirado
        ? `<div class="p-3 rounded-xl mb-4 text-xs" style="background:#FFFBEB;border:1px solid #FDE68A;color:#92400E">
             <i class="bi bi-clock-history" style="margin-right:6px"></i>
             El QR venció ${this._esc(this._fechaHoraMs(cita.qrExpira))}. Reemítelo para enviarlo de nuevo.
           </div>`
        : !tieneQR
          ? `<div class="p-3 rounded-xl mb-4 text-xs" style="background:#F3EDF0;color:#574A53">
               <i class="bi bi-qr-code" style="margin-right:6px"></i>
               Sin QR vigente. Emite uno para compartir la cita.
             </div>`
          : '';

    let cuerpo = '';
    if (vigente) {
      const dataUrl = window.AHA_QR.imagen(window.AHA_QR.contenido(cita.qrToken), 512);
      this._qrDataUrl = dataUrl;
      const expLocal = this._aInputLocal(cita.qrExpira);
      cuerpo = `
        <div class="text-center">
          <img src="${dataUrl}" alt="Código QR de la cita de ${this._esc(cita.clienteNombre || 'cliente')}"
               style="width:220px;height:220px;background:#fff;border:1px solid #E4DADF;border-radius:12px;padding:8px;display:block;margin:0 auto">
          <p class="text-xs mt-3" style="color:#6E6470">Código para dictar o teclear</p>
          <p class="font-bold" style="font-size:26px;letter-spacing:4px;color:#2B2228;font-variant-numeric:tabular-nums">${this._esc(cita.qrCodigo || '')}</p>
          <p class="text-xs mt-1" style="color:#6E6470">
            <i class="bi bi-clock" style="margin-right:4px"></i>Vence ${this._esc(this._fechaHoraMs(cita.qrExpira))}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-2 mt-4">
          <button class="btn-ds btn-ds-primary justify-center" onclick="window.mod_citas.compartirQR()">
            <i class="bi bi-share"></i> Compartir pase
          </button>
          <button class="btn-ds btn-ds-ghost justify-center" onclick="window.mod_citas.copiarQR()">
            <i class="bi bi-clipboard"></i> Copiar pase
          </button>
          <button class="btn-ds btn-ds-ghost justify-center" onclick="window.mod_citas.imprimirQR()">
            <i class="bi bi-printer"></i> Imprimir ticket
          </button>
          <button class="btn-ds btn-ds-ghost justify-center" onclick="window.mod_citas.reemitirQR()">
            <i class="bi bi-arrow-repeat"></i> Reemitir
          </button>
        </div>
        <p class="text-xs mt-2" style="color:#6E6470">
          <i class="bi bi-info-circle" style="margin-right:4px"></i>
          El pase compartido incluye el QR, el código y su fecha/hora de vencimiento.
        </p>

        <div class="mt-4 pt-4" style="border-top:1px solid #F3EDF0">
          <label for="qr-expira-input" class="block text-xs font-medium mb-1.5" style="color:#463A42">
            <i class="bi bi-calendar-event" style="margin-right:4px;color:#6A2C55"></i> Vence en (fecha y hora)
          </label>
          <div class="flex gap-2">
            <input type="datetime-local" id="qr-expira-input" class="input-ds flex-1" value="${expLocal}" min="${expLocal}">
            <button class="btn-ds btn-ds-ghost" onclick="window.mod_citas.aplicarExpiracionQR()">Aplicar</button>
          </div>
          <button class="text-xs mt-2" style="color:#B91C1C;background:none;border:none;padding:0;cursor:pointer;font-family:inherit" onclick="window.mod_citas.expirarQR()">
            <i class="bi bi-slash-circle" style="margin-right:4px"></i>Expirar ahora
          </button>
        </div>`;
    } else {
      const acciones = [];
      if (puedeEmitir) {
        acciones.push(`<button class="btn-ds btn-ds-primary justify-center" onclick="window.mod_citas.reemitirQR()"><i class="bi bi-qr-code"></i> ${tieneQR ? 'Emitir nuevo QR' : 'Emitir QR'}</button>`);
      }
      acciones.push(`<button class="btn-ds btn-ds-ghost justify-center" onclick="window.mod_citas.imprimirQR()"><i class="bi bi-printer"></i> Imprimir comprobante</button>`);
      cuerpo = `<div class="grid grid-cols-1 gap-2 mt-4">${acciones.join('')}</div>`;
    }

    cont.innerHTML = estadoHtml + cuerpo;
  },

  /* datetime-local espera 'YYYY-MM-DDTHH:MM' en hora local */
  _aInputLocal(ms) {
    const d = new Date(Number(ms) || Date.now());
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  },

  async _recargarCitaQR() {
    if (!this._qrCitaId) return null;
    return dbLocal.get('citas', this._qrCitaId);
  },

  async _refrescarTrasQR(cita) {
    this._pintarQR(cita);
    if (cita && cita.fecha === this.diaSeleccionado) await this._refreshLista();
  },

  async _qrVigenteParaCompartir() {
    let cita = await this._recargarCitaQR();
    if (!cita) return null;
    const ahora = Date.now();
    const puede = cita.estado === 'pendiente' || cita.estado === 'confirmada';
    const vigente = !!(cita.qrToken && !cita.qrUsadoEn && Number(cita.qrExpira || 0) > ahora);
    if (puede && !vigente) {
      await window.AHA_QR.emitir(cita.id);
      cita = await this._recargarCitaQR();
      await this._refrescarTrasQR(cita);
    }
    return cita;
  },

  async compartirQR() {
    let cita;
    try {
      cita = await this._qrVigenteParaCompartir();
      if (!cita || !cita.qrToken) {
        mostrarToast('bi-qr-code', 'Sin QR vigente', 'Reemítelo para poder compartir la cita', 'alert-warning');
        return;
      }
      const modo = await window.AHA_QR.compartirPase(cita);
      if (modo === 'nativo' || modo === 'compartido') {
        mostrarToast('bi-share', 'Pase listo para compartir', `Código ${cita.qrCodigo || ''} · incluye QR y vencimiento`, 'alert-success');
      } else if (modo === 'descargado_texto') {
        mostrarToast('bi-download', 'Pase descargado', 'Imagen PNG descargada y mensaje copiado', 'alert-success');
      } else if (modo === 'descargado') {
        mostrarToast('bi-download', 'Pase descargado', 'Envía la imagen del pase como archivo', 'alert-success');
      } else if (modo !== 'cancelado') {
        mostrarToast('bi-exclamation-triangle', 'Compartir no disponible', 'Usa Copiar pase o Imprimir ticket', 'alert-warning');
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      console.warn('compartirQR:', e);
      mostrarToast('bi-exclamation-triangle', 'No se pudo compartir', '', 'alert-error');
    }
  },

  async copiarQR() {
    try {
      const cita = await this._qrVigenteParaCompartir();
      if (!cita || !cita.qrToken) {
        mostrarToast('bi-qr-code', 'Sin QR vigente', 'Reemítelo para poder copiar la cita', 'alert-warning');
        return;
      }
      const que = await window.AHA_QR.copiarAlPortapapeles(cita);
      if (que === 'imagen') mostrarToast('bi-clipboard-check', 'Pase copiado', 'Imagen con QR, código y vencimiento lista para pegar', 'alert-success');
      else if (que === 'texto') mostrarToast('bi-clipboard-check', 'Mensaje copiado', 'Incluye cliente, servicio, código y vencimiento', 'alert-success');
      else mostrarToast('bi-exclamation-triangle', 'Portapapeles no disponible', '', 'alert-warning');
    } catch (e) {
      console.warn('copiarQR:', e);
      mostrarToast('bi-exclamation-triangle', 'No se pudo copiar', '', 'alert-error');
    }
  },

  async imprimirQR() {
    const cita = await this._recargarCitaQR();
    if (!cita) return;
    try {
      await window.AHA_TICKET.imprimirCita(cita);
    } catch (e) {
      mostrarToast('bi-exclamation-triangle', 'No se pudo imprimir', e.message || '', 'alert-error');
    }
  },

  async reemitirQR() {
    if (!this._qrCitaId) return;
    await window.AHA_QR.emitir(this._qrCitaId);
    const cita = await this._recargarCitaQR();
    await this._refrescarTrasQR(cita);
    mostrarToast('bi-arrow-repeat', 'QR emitido', 'El código anterior queda inválido', 'alert-success');
  },

  async expirarQR() {
    if (!this._qrCitaId) return;
    await window.AHA_QR.cambiarExpiracion(this._qrCitaId, Date.now());
    const cita = await this._recargarCitaQR();
    await this._refrescarTrasQR(cita);
    mostrarToast('bi-slash-circle', 'QR expirado', '', 'alert-warning');
  },

  async aplicarExpiracionQR() {
    const input = document.getElementById('qr-expira-input');
    if (!input || !input.value) return;
    const ms = new Date(input.value).getTime();
    if (isNaN(ms)) { mostrarToast('bi-exclamation-triangle', 'Fecha inválida', '', 'alert-warning'); return; }
    await window.AHA_QR.cambiarExpiracion(this._qrCitaId, ms);
    const cita = await this._recargarCitaQR();
    await this._refrescarTrasQR(cita);
    mostrarToast('bi-clock-history', 'Vencimiento actualizado', this._fechaHoraMs(ms), 'alert-success');
  }
};

