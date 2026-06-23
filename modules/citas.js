window.mod_citas = {
  diaSeleccionado: hoy(),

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
          <div class="flex items-center justify-between mb-4">
            <button class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors" style="color:#6B7280;background:#F3F4F6" onclick="window.mod_citas.cambiarSemana(-1)"><i class="bi bi-chevron-left"></i></button>
            <h3 class="text-sm font-semibold" style="color:#1F2937">${formatearFecha(this.diaSeleccionado)}</h3>
            <button class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors" style="color:#6B7280;background:#F3F4F6" onclick="window.mod_citas.cambiarSemana(1)"><i class="bi bi-chevron-right"></i></button>
          </div>
          <div class="grid grid-cols-7 gap-1 text-center text-xs mb-2">
            ${diasSemana().map((d) => `<div class="font-medium py-1" style="color:#6B7280">${d.slice(0, 3)}</div>`).join('')}
          </div>
          <div class="grid grid-cols-7 gap-1 mb-4" id="calendario-dias">
            ${this.generarDiasSemana()}
          </div>
        </div>

        <div class="space-y-3" id="lista-citas">
          ${citas.length === 0 ? `<div class="text-center py-12">
  <i class="bi bi-calendar-plus" style="font-size:36px;color:#D1D5DB;display:block;margin-bottom:8px"></i>
  <p style="color:#6B7280;font-size:14px;font-weight:500">Sin citas para este d\u00eda</p>
  <p style="color:#9CA3AF;font-size:12px;margin-top:4px">\u00bfUn hueco en la agenda?</p>
  <button class="btn-ds btn-ds-primary mt-4" onclick="window.mod_citas.nuevaCita()">
    <i class="bi bi-plus-lg"></i> Agendar ahora
  </button>
</div>` :
            citas.sort((a, b) => (a.hora || '').localeCompare(b.hora || '')).map((c, i) => `
              <div class="card-ds p-4 flex items-center gap-4 stagger-item" style="animation-delay:${i*70}ms">
                <div class="text-center" style="min-width:56px">
                  <div class="text-base font-bold" style="color:#1a6b4c">${(c.hora || '').slice(0, 5)}</div>
                </div>
                <div class="flex-1">
                  <p class="text-sm font-semibold" style="color:#1F2937">${c.clienteNombre || 'Cliente'}</p>
                  <p class="text-xs" style="color:#6B7280">${c.servicioNombre || ''}${c.profesionalNombre ? ' · ' + c.profesionalNombre : ''}</p>
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-xs font-medium px-2.5 py-1 rounded-full ${c.estado === 'completada' ? 'bg-success/10 text-success' : c.estado === 'cancelada' ? 'bg-error/10 text-error' : 'bg-warning/10 text-warning'}">${c.estado || 'pendiente'}</span>
                  <div style="position:relative" class="dropdown dropdown-end">
                    <button class="w-7 h-7 rounded-lg flex items-center justify-center transition-colors" style="color:#9CA3AF;background:#F9FAFB" onclick="this.nextElementSibling.classList.toggle('hidden')"><i class="bi bi-three-dots-vertical" style="font-size:14px"></i></button>
                    <ul class="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg z-10 py-1 hidden" style="min-width:120px;box-shadow:0 4px 12px rgba(0,0,0,0.1)">
                      <li><a class="block px-3 py-2 text-sm hover:bg-gray-50" style="color:#059669" onclick="window.mod_citas.completar(${c.id});this.closest('ul').classList.add('hidden')"><i class="bi bi-check-circle"></i> Completar</a></li>
                      <li><a class="block px-3 py-2 text-sm hover:bg-gray-50" style="color:#DC2626" onclick="window.mod_citas.cancelar(${c.id});this.closest('ul').classList.add('hidden')"><i class="bi bi-x-circle"></i> Cancelar</a></li>
                    </ul>
                  </div>
                </div>
              </div>
            `).join('')}
        </div>
      </div>

      <dialog id="modal-cita" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" style="color:#1F2937"><i class="bi bi-calendar-plus" style="color:#1a6b4c;margin-right:8px"></i> Nueva Cita</h3>
          <p class="text-xs mb-5" style="color:#9CA3AF">Programa una nueva cita</p>
          <div id="form-cita-errores" class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-people" style="margin-right:6px;color:#1a6b4c"></i> Cliente <span style="color:#EF4444">*</span></label>
              <select id="cita-cliente" class="input-ds w-full">
                <option value="">Seleccionar cliente...</option>
              </select>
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
              <select id="cita-profesional" class="input-ds w-full">
                <option value="">Seleccionar profesional...</option>
              </select>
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
      </dialog>`;
  },

  generarDiasSemana() {
    const inicio = new Date(this.diaSeleccionado);
    inicio.setDate(inicio.getDate() - inicio.getDay());
    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(inicio);
      d.setDate(inicio.getDate() + i);
      const esHoy = d.toISOString().split('T')[0] === hoy();
      const esSel = d.toISOString().split('T')[0] === this.diaSeleccionado;
      html += `<button class="p-2 rounded-xl text-center stagger-item ${esSel ? 'bg-primary text-white' : esHoy ? 'bg-primary/10' : 'hover:bg-base-200'}" style="animation-delay:${i*100}ms" onclick="window.mod_citas.seleccionarDia('${d.toISOString().split('T')[0]}')">
        <div class="text-xs font-bold">${d.getDate()}</div>
      </button>`;
    }
    return html;
  },

  seleccionarDia(dia) {
    this.diaSeleccionado = dia;
    window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
  },

  cambiarSemana(dir) {
    const d = new Date(this.diaSeleccionado);
    d.setDate(d.getDate() + dir * 7);
    this.diaSeleccionado = d.toISOString().split('T')[0];
    window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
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

    const servicios = await dbLocal.getAll('servicios');
    const selServicio = document.getElementById('cita-servicio');
    if (selServicio) selServicio.innerHTML = '<option value="">Seleccionar servicio...</option>' + servicios.map(s => `<option value="${s.id}">${s.nombre} - ${formatearMoneda(s.precio)}</option>`).join('');

    const profesionales = await dbLocal.getAll('profesionales');
    const selProf = document.getElementById('cita-profesional');
    if (selProf) selProf.innerHTML = '<option value="">Seleccionar profesional...</option>' + profesionales.map(p => `<option value="${p.id}">${p.nombre}</option>`).join('');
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
    if (window.accionPendiente === 'nuevaCita') {
      window.accionPendiente = null;
      this.nuevaCita();
    }
  },

  async completar(id) {
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    cita.estado = 'completada';
    await db.citas.put(cita);
    const cliente = await dbLocal.get('clientes', cita.clienteId);
    if (cliente) {
      cliente.totalVisitas = (cliente.totalVisitas || 0) + 1;
      cliente.totalGastado = (cliente.totalGastado || 0) + (cita.monto || 0);
      await db.clientes.put(cliente);
    }
    const toastEl = document.createElement('div');
    toastEl.style.cssText = 'position:fixed;top:16px;right:16px;z-index:100;background:#10B981;color:#fff;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:500;display:flex;align-items:center;gap:8px;box-shadow:0 4px 12px rgba(0,0,0,0.15)';
    toastEl.innerHTML = '<i class="bi bi-check-circle-fill"></i> Cita completada';
    document.body.appendChild(toastEl);
    setTimeout(() => { toastEl.style.opacity = '0'; toastEl.style.transition = 'opacity 0.3s'; setTimeout(() => toastEl.remove(), 300); }, 2000);
    window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
  },

  async cancelar(id) {
    const cita = await dbLocal.get('citas', id);
    if (!cita) return;
    cita.estado = 'cancelada';
    await db.citas.put(cita);
    const toastEl = document.createElement('div');
    toastEl.style.cssText = 'position:fixed;top:16px;right:16px;z-index:100;background:#EF4444;color:#fff;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:500;display:flex;align-items:center;gap:8px;box-shadow:0 4px 12px rgba(0,0,0,0.15)';
    toastEl.innerHTML = '<i class="bi bi-x-circle-fill"></i> Cita cancelada';
    document.body.appendChild(toastEl);
    setTimeout(() => { toastEl.style.opacity = '0'; toastEl.style.transition = 'opacity 0.3s'; setTimeout(() => toastEl.remove(), 300); }, 2000);
    window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'citas' }));
  }
};
