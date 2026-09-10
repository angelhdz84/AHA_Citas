window.mod_citas = {
  diaSeleccionado: hoy(),
  vista: 'semana',
  _dropdownOpen: null,

  async render() {
    const citas = await dbLocal.where('citas', 'fecha', this.diaSeleccionado);
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-calendar-event-fill" style="color:#1a6b4c;margin-right:8px"></i> Agenda</h2>
          <button class="btn-ds btn-ds-primary" onclick="window.mod_citas.nuevaCita()">
            <i class="bi bi-plus-lg"></i> Nueva Cita
          </button>
        </div>

        <div class="card-ds p-4">
          <div class="flex items-center justify-between mb-4 cal-header-row">
            <button class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors" style="color:#4B5563;background:#F3F4F6" onclick="window.mod_citas.cambiarPeriodo(-1)"><i class="bi bi-chevron-left"></i></button>
            <div class="flex items-center gap-3 cal-header-center">
              <h3 class="text-sm font-semibold" style="color:#1F2937" id="calendario-titulo">${this._tituloPeriodo()}</h3>
              <div class="flex rounded-lg overflow-hidden" style="border:1px solid #E5E7EB">
                <button id="cal-toggle-hoy" class="px-2.5 py-1 text-xs font-medium" style="color:#1a6b4c;background:rgba(26,107,76,0.08)" onclick="window.mod_citas.irAHoy()">Hoy</button>
                <button id="cal-toggle-semana" class="px-2.5 py-1 text-xs font-medium transition-colors ${this.vista === 'semana' ? 'text-white' : ''}" style="border-left:1px solid #E5E7EB;${this.vista === 'semana' ? 'background:#1a6b4c' : 'color:#4B5563;background:#F9FAFB'}" onclick="window.mod_citas.cambiarVista('semana')">Sem</button>
                <button id="cal-toggle-mes" class="px-2.5 py-1 text-xs font-medium transition-colors ${this.vista === 'mes' ? 'text-white' : ''}" style="border-left:1px solid #E5E7EB;${this.vista === 'mes' ? 'background:#1a6b4c' : 'color:#4B5563;background:#F9FAFB'}" onclick="window.mod_citas.cambiarVista('mes')">Mes</button>
              </div>
            </div>
            <button class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors" style="color:#4B5563;background:#F3F4F6" onclick="window.mod_citas.cambiarPeriodo(1)"><i class="bi bi-chevron-right"></i></button>
          </div>
          <div class="cal-header-dias grid grid-cols-7 gap-1 text-center text-xs mb-2">
            ${diasSemana().map((d) => `<div class="font-medium py-1" style="color:#4B5563">${d.slice(0, 3)}</div>`).join('')}
          </div>
          <div class="grid grid-cols-7 gap-1 mb-4" id="calendario-dias">
            ${await this._generarCalendario()}
          </div>
        </div>

        <div class="space-y-3" id="lista-citas">
          <div style="position:relative">
            <i class="bi bi-search" style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#9CA3AF;font-size:14px"></i>
            <input type="text" id="buscar-cita" class="w-full pl-10 pr-4 py-2.5 rounded-lg text-sm" style="background:#fff;border:1px solid #E5E7EB;color:#1F2937;outline:none" placeholder="Buscar por cliente, servicio o profesional..." oninput="window.mod_citas.buscar(this.value)">
          </div>
          <div id="citas-items">${this._renderLista(citas)}</div>
        </div>
      </div>

      <dialog id="modal-cita" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" style="color:#1F2937"><i class="bi bi-calendar-plus" style="color:#1a6b4c;margin-right:8px"></i> Nueva Cita</h3>
          <p class="text-xs mb-5" style="color:#9CA3AF">Programa una nueva cita</p>
          <div id="form-cita-errores" class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-people" style="margin-right:6px;color:#1a6b4c"></i> Cliente <span style="color:#EF4444">*</span></label>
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
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-tags" style="margin-right:6px;color:#1a6b4c"></i> Servicio <span style="color:#EF4444">*</span></label>
              <select id="cita-servicio" class="input-ds w-full">
                <option value="">Seleccionar servicio...</option>
              </select>
              <span id="error-cita-servicio" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-person-badge" style="margin-right:6px;color:#1a6b4c"></i> Profesional</label>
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
                <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-calendar" style="margin-right:6px;color:#1a6b4c"></i> Fecha <span style="color:#EF4444">*</span></label>
                <input type="date" id="cita-fecha" class="input-ds w-full" value="${hoy()}">
                <span id="error-cita-fecha" class="field-error"></span>
              </div>
              <div class="flex-1">
                <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-clock" style="margin-right:6px;color:#1a6b4c"></i> Hora <span style="color:#EF4444">*</span></label>
                <input type="time" id="cita-hora" class="input-ds w-full" value="${ahora()}">
                <span id="error-cita-hora" class="field-error"></span>
              </div>
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 mt-6 pt-4" style="border-top:1px solid #F3F4F6">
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
            <i class="bi bi-calendar-plus" style="font-size:22px;color:#F59E0B"></i>
            <h3 class="text-lg font-semibold" style="color:#1F2937">Reprogramar Cita</h3>
          </div>
          <p class="text-xs mb-4" style="color:#6B7280">Selecciona la nueva fecha y hora</p>
          <div class="flex items-center gap-2 p-2.5 rounded-lg mb-4" style="background:#F9FAFB">
            <span id="posponer-info" style="font-size:13px;color:#374151"></span>
          </div>
          <div class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-calendar" style="margin-right:6px;color:#1a6b4c"></i> Nueva fecha</label>
              <input type="date" id="posponer-fecha" class="input-ds w-full">
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-clock" style="margin-right:6px;color:#1a6b4c"></i> Nueva hora</label>
              <input type="time" id="posponer-hora" class="input-ds w-full">
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 mt-6 pt-4" style="border-top:1px solid #F3F4F6">
            <button class="btn-ds btn-ds-ghost" onclick="document.getElementById('modal-posponer').close()">Cancelar</button>
            <button class="btn-ds btn-ds-primary" style="background:#F59E0B" onclick="window.mod_citas.guardarPosponer()"><i class="bi bi-check-lg" style="margin-right:4px"></i> Guardar</button>
          </div>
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
      const dotColor = dot ? (dot.canceladas > 0 ? '#EF4444' : dot.total >= 3 ? '#1a6b4c' : '#10B981') : null;
      html += `<button class="p-2 rounded-xl text-center relative transition-all duration-150 ${esSel ? 'text-white shadow-md' : esHoy ? '' : 'hover:bg-base-200'}" style="${esSel ? 'background:#1a6b4c' : esHoy ? 'background:rgba(26,107,76,0.1)' : ''}" onclick="window.mod_citas.seleccionarDia('${fechaStr}')">
        <div class="text-xs font-bold ${esSel ? 'text-white' : esHoy ? 'text-primary' : ''}" style="${!esSel && !esHoy ? 'color:#374151' : ''}">${d.getDate()}</div>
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
      const dotColor = dot ? (dot.canceladas > 0 ? '#EF4444' : dot.total >= 3 ? '#1a6b4c' : '#10B981') : null;
      html += `<button class="p-1.5 rounded-lg text-center relative transition-all duration-150 ${esSel ? 'text-white shadow-md' : esHoy ? '' : 'hover:bg-base-200'}" style="${esSel ? 'background:#1a6b4c' : esHoy ? 'background:rgba(26,107,76,0.1)' : ''}${!esMesActual ? 'opacity:0.35' : ''}" onclick="window.mod_citas.seleccionarDia('${fechaStr}')">
        <div class="text-xs font-bold ${esSel ? 'text-white' : esHoy ? 'text-primary' : ''}" style="${!esSel && !esHoy ? 'color:#374151' : ''}">${d.getDate()}</div>
        ${dotColor ? `<span class="cal-dot absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style="background:${dotColor}"></span>` : ''}
      </button>`;
    }
    return html;
  },

  _renderLista(citas) {
    if (citas.length === 0) return `<div class="text-center py-12">
  <i class="bi bi-calendar-plus" style="font-size:36px;color:#D1D5DB;display:block;margin-bottom:8px"></i>
  <p style="color:#4B5563;font-size:14px;font-weight:500">Sin citas para este d\u00eda</p>
  <p style="color:#9CA3AF;font-size:12px;margin-top:4px">\u00bfUn hueco en la agenda?</p>
  <button class="btn-ds btn-ds-primary mt-4" onclick="window.mod_citas.nuevaCita()">
    <i class="bi bi-plus-lg"></i> Agendar ahora
  </button>
</div>`;
    return citas.sort((a, b) => (a.hora || '').localeCompare(b.hora || '')).map((c, i) => `
              <div class="card-ds p-4 stagger-item" style="animation-delay:${i*70}ms${c.estado !== 'pendiente' ? ';opacity:0.7' : ''}">
                <div class="flex items-center gap-4 mb-2">
                  <div class="text-center" style="min-width:56px">
                    <div class="text-base font-bold" style="color:#1a6b4c">${(c.hora || '').slice(0, 5)}</div>
                  </div>
                  <div class="flex items-center gap-3 flex-1 min-w-0">
                    ${avatarHtml(c.clienteNombre, c.clienteAvatar, 36)}
                    <div class="min-w-0">
                      <p class="text-sm font-semibold truncate" style="color:#1F2937">${c.clienteNombre || 'Cliente'}</p>
                      <p class="text-xs truncate" style="color:#4B5563">${c.servicioNombre || ''}${c.profesionalNombre ? ' · ' + c.profesionalNombre : ''}</p>
                    </div>
                  </div>
                  <span class="text-xs font-medium px-2.5 py-1 rounded-full ${c.estado === 'completada' ? 'badge-ok' : c.estado === 'cancelada' ? 'badge-err' : 'badge-warn'}">${c.estado || 'pendiente'}</span>
                </div>
                ${this._renderAcciones(c)}
              </div>
            `).join('');
  },

  _renderAcciones(c) {
    if (c.estado !== 'pendiente') return '';
    return `<div class="flex items-center gap-2 pt-2.5" style="border-top:1px solid #F3F4F6">
      <button class="btn-action-primary" onclick="window.mod_citas.completar(${c.id})"><i class="bi bi-check-lg"></i> Completar</button>
      <button class="btn-action-icon btn-posponer" data-tip="Reprogramar" onclick="window.mod_citas.posponer(${c.id})"><i class="bi bi-calendar-plus"></i></button>
      <button class="btn-action-icon btn-cancelar-icon" data-tip="Cancelar" onclick="window.mod_citas.cancelar(${c.id})"><i class="bi bi-x-lg"></i></button>
    </div>`;
  },

  async seleccionarDia(dia) {
    this.diaSeleccionado = dia;
    // Regenerar calendario para señalar visualmente el día seleccionado
    const cal = document.getElementById('calendario-dias');
    const titulo = document.getElementById('calendario-titulo');
    const lista = document.getElementById('citas-items');
    const citas = await dbLocal.where('citas', 'fecha', dia);
    if (cal) cal.innerHTML = await this._generarCalendario();
    if (titulo) titulo.textContent = this._tituloPeriodo();
    if (lista) { lista.innerHTML = this._renderLista(citas); return; }
    window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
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
    if (sem) { sem.style.cssText = 'border-left:1px solid #E5E7EB;' + (isSem ? 'background:#1a6b4c;color:white' : 'color:#4B5563;background:#F9FAFB'); }
    if (mes) { mes.style.cssText = 'border-left:1px solid #E5E7EB;' + (isSem ? 'color:#4B5563;background:#F9FAFB' : 'background:#1a6b4c;color:white'); }
  },

  irAHoy() {
    this.diaSeleccionado = hoy();
    const cal = document.getElementById('calendario-dias');
    const titulo = document.getElementById('calendario-titulo');
    const lista = document.getElementById('citas-items');
    Promise.all([
      cal ? this._generarCalendario() : '',
      dbLocal.where('citas', 'fecha', this.diaSeleccionado)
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
    if (lista) { const citas = await dbLocal.where('citas', 'fecha', this.diaSeleccionado); lista.innerHTML = this._renderLista(citas); }
  },

  nuevaCita() {
    const modal = document.getElementById('modal-cita');
    if (!modal) return;
    this.cargarSelects();
    modal.showModal();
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
        monto: servicio?.precio || 0,
        estado: 'pendiente',
        creadoEn: new Date().toISOString()
      };
      await db.citas.put(cita);
      document.getElementById('modal-cita')?.close();
      mostrarToast('bi-check-circle', 'Cita agendada', `${cliente?.nombre} - ${hora}`, 'alert-success');
      window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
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
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    const estadoAnterior = cita.estado;
    cita.estado = 'completada';
    await db.citas.put(cita);
    const cliente = await dbLocal.get('clientes', cita.clienteId);
    if (cliente) {
      cliente.totalVisitas = (cliente.totalVisitas || 0) + 1;
      cliente.totalGastado = (cliente.totalGastado || 0) + (cita.monto || 0);
      await db.clientes.put(cliente);
    }
    mostrarToastDeshacer('bi-check-circle-fill', 'Cita completada', `${cita.clienteNombre || ''} - ${cita.hora || ''}`, 'alert-success', 5000, async () => {
      cita.estado = estadoAnterior || 'pendiente';
      await db.citas.put(cita);
      if (cliente) {
        cliente.totalVisitas = Math.max(0, (cliente.totalVisitas || 0) - 1);
        cliente.totalGastado = Math.max(0, (cliente.totalGastado || 0) - (cita.monto || 0));
        await db.clientes.put(cliente);
      }
      window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
    });
    const citas = await dbLocal.where('citas', 'fecha', this.diaSeleccionado);
    const lista = document.getElementById('citas-items');
    if (lista) { lista.innerHTML = this._renderLista(citas); }
  },

  async cancelar(id) {
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    const estadoAnterior = cita.estado;
    cita.estado = 'cancelada';
    await db.citas.put(cita);
    mostrarToastDeshacer('bi-x-circle-fill', 'Cita cancelada', `${cita.clienteNombre || ''} - ${cita.hora || ''}`, 'alert-error', 5000, async () => {
      cita.estado = estadoAnterior || 'pendiente';
      await db.citas.put(cita);
      window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
    });
    const citas = await dbLocal.where('citas', 'fecha', this.diaSeleccionado);
    const lista = document.getElementById('citas-items');
    if (lista) { lista.innerHTML = this._renderLista(citas); }
  },

  _posponerData: null,

  async posponer(id) {
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    this._posponerData = { id: cita.id, fechaOrig: cita.fecha, horaOrig: cita.hora };
    const modal = document.getElementById('modal-posponer');
    if (!modal) return;
    document.getElementById('posponer-info').innerHTML = `<i class="bi bi-person" style="color:#1a6b4c;font-size:14px"></i> ${cita.clienteNombre || ''} · ${cita.servicioNombre || ''}`;
    document.getElementById('posponer-fecha').value = cita.fecha || hoy();
    document.getElementById('posponer-hora').value = cita.hora || '';
    modal.showModal();
  },

  async guardarPosponer() {
    const fecha = document.getElementById('posponer-fecha')?.value;
    const hora = document.getElementById('posponer-hora')?.value;
    if (!fecha || !hora) { mostrarToast('bi-exclamation-triangle', 'Completa fecha y hora', '', 'alert-warning'); return; }
    const cita = await dbLocal.get('citas', this._posponerData?.id);
    if (!cita) return;
    const fechaOrig = this._posponerData.fechaOrig;
    const horaOrig = this._posponerData.horaOrig;
    cita.fecha = fecha;
    cita.hora = hora;
    await db.citas.put(cita);
    document.getElementById('modal-posponer')?.close();
    mostrarToastDeshacer('bi-calendar-plus', 'Cita reprogramada', `${cita.clienteNombre || ''} - ${fecha} ${hora}`, 'alert-warning', 5000, async () => {
      cita.fecha = fechaOrig;
      cita.hora = horaOrig;
      await db.citas.put(cita);
      window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
    });
    this._refreshLista();
  },

  async _refreshLista() {
    const citas = await dbLocal.where('citas', 'fecha', this.diaSeleccionado);
    const lista = document.getElementById('citas-items');
    if (lista) { lista.innerHTML = this._renderLista(citas); }
  },

  async buscar(query) {
    const container = document.getElementById('citas-items');
    if (!container) return;
    if (!query || query.length < 2) {
      const citas = await dbLocal.where('citas', 'fecha', this.diaSeleccionado);
      container.innerHTML = this._renderLista(citas);
      return;
    }
    const citas = await dbLocal.where('citas', 'fecha', this.diaSeleccionado);
    const q = query.toLowerCase();
    const filtradas = citas.filter(c =>
      (c.clienteNombre || '').toLowerCase().includes(q) ||
      (c.servicioNombre || '').toLowerCase().includes(q) ||
      (c.profesionalNombre || '').toLowerCase().includes(q)
    );
    container.innerHTML = this._renderLista(filtradas);
  }
};
