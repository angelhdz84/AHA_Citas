window.mod_clientes = {
  editandoId: null,
  ordenAsc: false,
  busquedaActual: '',

  async render() {
    const clientes = (await dbLocal.getAll('clientes')).sort((a, b) => this.ordenAsc ? (a.creadoEn || 0) - (b.creadoEn || 0) : (b.creadoEn || 0) - (a.creadoEn || 0));
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-people-fill" style="color:#1a6b4c;margin-right:8px"></i> Clientes</h2>
          <div class="flex items-center gap-2">
            <button class="sort-toggle ${this.ordenAsc ? 'active' : ''}" onclick="window.mod_clientes.toggleOrden()" title="Cambiar orden">
              <i class="bi ${this.ordenAsc ? 'bi-sort-up-alt' : 'bi-sort-down'}"></i> ${this.ordenAsc ? 'Antiguos 1°' : 'Recientes 1°'}
            </button>
            <button class="btn-ds btn-ds-primary" onclick="window.mod_clientes.nuevoCliente()">
              <i class="bi bi-plus-lg"></i> Nuevo Cliente
            </button>
          </div>
        </div>

        <div style="position:relative">
          <i class="bi bi-search" style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#9CA3AF;font-size:14px"></i>
          <input type="text" id="buscar-cliente" class="w-full pl-10 pr-4 py-2.5 rounded-lg text-sm" style="background:#fff;border:1px solid #E5E7EB;color:#1F2937;outline:none" placeholder="Buscar cliente..." oninput="window.mod_clientes.buscar(this.value)">
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" id="lista-clientes">
          ${clientes.length === 0 ? '<div class="col-span-full text-center py-12"><div style="width:64px;height:64px;border-radius:50%;background:rgba(26,107,76,0.1);display:flex;align-items:center;justify-content:center;margin:0 auto 12px"><i class="bi bi-person-plus" style="font-size:28px;color:#1a6b4c"></i></div><p style="color:#4B5563;font-size:14px;font-weight:500">Tu primer cliente est\u00e1 esperando</p><p style="color:#9CA3AF;font-size:12px;margin-top:4px">Agrega tu primer cliente para comenzar</p><button class="btn-ds btn-ds-primary mt-4" onclick="window.mod_clientes.nuevoCliente()"><i class="bi bi-plus-lg"></i> Agregar Cliente</button></div>' :
            clientes.map((c, i) => `
              <div class="card-ds p-4 stagger-item" style="animation-delay:${i*70}ms">
                <div class="flex items-center gap-3 mb-3">
                  ${avatarHtml(c.nombre, c.avatar, 44)}
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold truncate" style="color:#1F2937">${c.nombre || 'Sin nombre'}</p>
                    <p class="text-xs" style="color:#4B5563">${c.telefono || 'Sin teléfono'}</p>
                  </div>
                </div>
                <div class="flex gap-3 text-xs mb-3">
                  <span style="color:#4B5563"><i class="bi bi-calendar" style="margin-right:4px"></i>${c.creadoEn ? formatearFecha(c.creadoEn) : '—'}</span>
                  <span style="color:#4B5563"><i class="bi bi-clock" style="margin-right:4px"></i>${c.totalVisitas || 0} visitas</span>
                </div>
                <div class="flex gap-2 pt-3" style="border-top:1px solid #F3F4F6">
                  <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#1a6b4c;background:rgba(26,107,76,0.08)" onclick="window.mod_clientes.verDetalle(${c.id})"><i class="bi bi-eye"></i> Ver</button>
                  <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#4B5563;background:#F3F4F6" onclick="window.mod_clientes.editar(${c.id})"><i class="bi bi-pencil"></i></button>
                  <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#EF4444;background:rgba(239,68,68,0.08)" onclick="window.mod_clientes.eliminar(${c.id})"><i class="bi bi-trash"></i></button>
                </div>
              </div>
            `).join('')}
        </div>
      </div>

      <dialog id="modal-cliente" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" id="modal-cliente-titulo" style="color:#1F2937"><i class="bi bi-person-plus" style="color:#1a6b4c;margin-right:8px"></i> Nuevo Cliente</h3>
          <p class="text-xs mb-5" style="color:#9CA3AF">Ingresa los datos del cliente</p>
          <div class="flex items-center gap-4 mb-5">
            <label for="cliente-avatar" class="avatar-upload-label" style="width:72px;height:72px;background:#F3F4F6" title="Subir foto">
              <div id="avatar-preview" class="flex flex-col items-center justify-center">
                <i class="bi bi-camera" style="font-size:20px;color:#9CA3AF"></i>
                <span style="font-size:9px;color:#9CA3AF;margin-top:2px">Foto</span>
              </div>
            </label>
            <input type="file" id="cliente-avatar" accept="image/*" style="display:none" onchange="window.mod_clientes.previewAvatar(this)">
            <div>
              <p class="text-sm font-medium" style="color:#374151">Foto del cliente</p>
              <p class="text-xs" style="color:#9CA3AF">Opcional. JPG, PNG.</p>
            </div>
          </div>
          <div id="form-cliente-errores" class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-person" style="margin-right:6px;color:#1a6b4c"></i> Nombre <span style="color:#EF4444">*</span></label>
              <input type="text" id="cliente-nombre" class="input-ds w-full" placeholder="Nombre completo" autocomplete="name">
              <span id="error-cliente-nombre" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-telephone" style="margin-right:6px;color:#1a6b4c"></i> Teléfono</label>
              <input type="tel" id="cliente-telefono" class="input-ds w-full" placeholder="Teléfono" autocomplete="tel">
              <span id="error-cliente-telefono" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-envelope" style="margin-right:6px;color:#1a6b4c"></i> Email</label>
              <input type="email" id="cliente-email" class="input-ds w-full" placeholder="Email" autocomplete="email">
              <span id="error-cliente-email" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-geo-alt" style="margin-right:6px;color:#1a6b4c"></i> Dirección</label>
              <textarea id="cliente-direccion" class="input-ds w-full" placeholder="Dirección" rows="2"></textarea>
              <span id="error-cliente-direccion" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-chat" style="margin-right:6px;color:#1a6b4c"></i> Notas</label>
              <textarea id="cliente-notas" class="input-ds w-full" placeholder="Notas (opcional)" rows="2"></textarea>
              <span id="error-cliente-notas" class="field-error"></span>
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 mt-6 pt-4" style="border-top:1px solid #F3F4F6">
            <button class="btn-ds btn-ds-ghost" onclick="document.getElementById('modal-cliente').close()">Cancelar</button>
            <button class="btn-ds btn-ds-primary" id="btn-guardar-cliente" onclick="window.mod_clientes.guardar()"><i class="bi bi-check-lg" style="margin-right:4px"></i> Guardar</button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>

      <dialog id="modal-cliente-detalle" class="modal">
        <div class="modal-box max-w-lg" style="border-radius:16px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <div id="detalle-contenido"></div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>`;
  },

  postRender() {
    if (window.accionPendiente === 'nuevoCliente') {
      window.accionPendiente = null;
      this.nuevoCliente();
    }
    if (window.accionVerCliente) {
      const id = window.accionVerCliente;
      window.accionVerCliente = null;
      setTimeout(() => this.verDetalle(id), 150);
    }
  },

  nuevoCliente() {
    this.editandoId = null;
    this._avatarData = null;
    const titulo = document.getElementById('modal-cliente-titulo');
    if (titulo) titulo.innerHTML = '<i class="bi bi-person-plus" style="color:#1a6b4c;margin-right:8px"></i> Nuevo Cliente';
    document.querySelectorAll('#cliente-nombre, #cliente-telefono, #cliente-email, #cliente-direccion, #cliente-notas').forEach(e => { if (e) e.value = ''; });
    const preview = document.getElementById('avatar-preview');
    if (preview) preview.innerHTML = '<i class="bi bi-camera" style="font-size:20px;color:#9CA3AF"></i><span style="font-size:9px;color:#9CA3AF;margin-top:2px">Foto</span>';
    const avatarLabel = document.querySelector('.avatar-upload-label');
    if (avatarLabel) { avatarLabel.style.background = '#F3F4F6'; }
    limpiarErrores('form-cliente-errores');
    document.getElementById('modal-cliente')?.showModal();
  },

  previewAvatar(input) {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      this._avatarData = e.target.result;
      const preview = document.getElementById('avatar-preview');
      if (preview) {
        preview.innerHTML = `<img src="${e.target.result}" style="width:72px;height:72px;border-radius:50%;object-fit:cover">`;
      }
    };
    reader.readAsDataURL(file);
  },

  async editar(id) {
    this.editandoId = id;
    this._avatarData = null;
    const c = await dbLocal.get('clientes', id);
    if (!c) return;
    document.getElementById('modal-cliente-titulo').innerHTML = '<i class="bi bi-pencil text-secondary"></i> Editar Cliente';
    document.getElementById('cliente-nombre').value = c.nombre || '';
    document.getElementById('cliente-telefono').value = c.telefono || '';
    document.getElementById('cliente-email').value = c.email || '';
    document.getElementById('cliente-direccion').value = c.direccion || '';
    document.getElementById('cliente-notas').value = c.notas || '';
    const preview = document.getElementById('avatar-preview');
    if (preview) {
      if (c.avatar) {
        preview.innerHTML = `<img src="${c.avatar}" style="width:72px;height:72px;border-radius:50%;object-fit:cover">`;
        this._avatarData = c.avatar;
      } else {
        preview.innerHTML = '<i class="bi bi-camera" style="font-size:20px;color:#9CA3AF"></i><span style="font-size:9px;color:#9CA3AF;margin-top:2px">Foto</span>';
      }
    }
    document.getElementById('modal-cliente')?.showModal();
  },

  async guardar() {
    limpiarErrores('form-cliente-errores');
    let hasError = false;
    const nombre = document.getElementById('cliente-nombre')?.value?.trim();
    if (!nombre) { mostrarErrorCampo('cliente-nombre', 'error-cliente-nombre', 'El nombre es obligatorio'); hasError = true; }
    const email = document.getElementById('cliente-email')?.value?.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { mostrarErrorCampo('cliente-email', 'error-cliente-email', 'Email no v\u00e1lido'); hasError = true; }
    if (hasError) { document.querySelector('#form-cliente-errores .input-error')?.focus(); return; }
    cargarBtn('btn-guardar-cliente', true);
    const data = {
      nombre,
      telefono: document.getElementById('cliente-telefono')?.value?.trim() || '',
      email: email || '',
      direccion: document.getElementById('cliente-direccion')?.value?.trim() || '',
      notas: document.getElementById('cliente-notas')?.value?.trim() || '',
      avatar: this._avatarData || ''
    };
    try {
      if (this.editandoId) {
        const existente = await dbLocal.get('clientes', this.editandoId);
        if (existente) {
          data.totalVisitas = existente.totalVisitas || 0;
          data.totalGastado = existente.totalGastado || 0;
          data.creadoEn = existente.creadoEn;
          await guardarConCifrado('clientes', { ...data, id: this.editandoId });
          mostrarToast('bi-check-circle', 'Cliente actualizado', nombre, 'alert-success');
        }
      } else {
        data.totalVisitas = 0;
        data.totalGastado = 0;
        data.creadoEn = Date.now();
        await guardarConCifrado('clientes', data);
        mostrarToast('bi-check-circle', 'Cliente guardado', nombre, 'alert-success');
      }
      this.editandoId = null;
      document.getElementById('modal-cliente')?.close();
      document.querySelectorAll('#cliente-nombre, #cliente-telefono, #cliente-email, #cliente-direccion, #cliente-notas').forEach(e => e.value = '');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'clientes' }));
    } finally { cargarBtn('btn-guardar-cliente', false); }
  },

  async buscar(query) {
    this.busquedaActual = query;
    const container = document.getElementById('lista-clientes');
    if (!query || query.length < 2) {
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'clientes' }));
      return;
    }
    const todos = (await dbLocal.getAll('clientes')).sort((a, b) => this.ordenAsc ? (a.creadoEn || 0) - (b.creadoEn || 0) : (b.creadoEn || 0) - (a.creadoEn || 0));
    const q = query.toLowerCase();
    const filtrados = todos.filter(c => (c.nombre || '').toLowerCase().includes(q) || (c.telefono || '').toLowerCase().includes(q));
    container.innerHTML = filtrados.map(c => `
      <div class="bg-white rounded-2xl shadow-lg p-4 flex items-center gap-3">
        ${avatarHtml(c.nombre, c.avatar, 36)}
        <div class="flex-1 min-w-0">
          <p class="font-semibold truncate">${resaltarCoincidencia(c.nombre, query)}</p>
          <p class="text-xs text-gray-500 truncate">${resaltarCoincidencia(c.telefono, query)}</p>
        </div>
        <button class="btn btn-ghost btn-xs" onclick="window.mod_clientes.verDetalle(${c.id})"><i class="bi bi-eye"></i></button>
      </div>
    `).join('') || '<div class="col-span-full text-center py-8 text-gray-400">Sin resultados</div>';
  },

  toggleOrden() {
    this.ordenAsc = !this.ordenAsc;
    const btn = document.querySelector('button.sort-toggle');
    if (btn) {
      btn.className = 'sort-toggle' + (this.ordenAsc ? ' active' : '');
      btn.innerHTML = `<i class="bi ${this.ordenAsc ? 'bi-sort-up-alt' : 'bi-sort-down'}"></i> ${this.ordenAsc ? 'Antiguos 1°' : 'Recientes 1°'}`;
    }
    if (this.busquedaActual && this.busquedaActual.length >= 2) {
      this.buscar(this.busquedaActual);
    } else {
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'clientes' }));
    }
  },

  async verDetalle(id) {
    const c = await dbLocal.get('clientes', id);
    if (!c) return;
    const citas = await dbLocal.where('citas', 'clienteId', id);
    const completadas = citas.filter(c => c.estado === 'completada');
    const totalGastado = completadas.reduce((s, c) => s + (c.monto || 0), 0);
    const container = document.getElementById('detalle-contenido');
    if (!container) return;
    container.innerHTML = `
      <div class="text-center mb-6">
        <div class="mx-auto mb-2">${avatarHtml(c.nombre, c.avatar, 64)}</div>
        <h3 class="font-bold text-lg">${c.nombre || 'Sin nombre'}</h3>
        <p class="text-sm text-gray-500">${c.telefono || ''}${c.email ? ' · ' + c.email : ''}</p>
      </div>
      <div class="grid grid-cols-3 gap-3 mb-6">
        <div class="text-center p-3 bg-base-200 rounded-xl"><p class="text-xs text-gray-500">Visitas</p><p class="font-bold text-lg">${citas.length}</p></div>
        <div class="text-center p-3 bg-base-200 rounded-xl"><p class="text-xs text-gray-500">Completadas</p><p class="font-bold text-lg text-success">${completadas.length}</p></div>
        <div class="text-center p-3 bg-base-200 rounded-xl"><p class="text-xs text-gray-500">Gastado</p><p class="font-bold text-lg text-accent">${formatearMoneda(totalGastado)}</p></div>
      </div>
      ${c.notas ? `<div class="mb-4 p-3 bg-base-200 rounded-xl"><p class="text-xs text-gray-500 mb-1">Notas</p><p class="text-sm">${c.notas}</p></div>` : ''}
      <h4 class="text-sm font-semibold mb-4" style="color:#374151">
        <i class="bi bi-clock-history" style="color:#1a6b4c;margin-right:6px"></i> Historial de citas
      </h4>
      ${citas.length === 0 ? '<p class="text-sm text-center py-4" style="color:#9CA3AF">Sin citas registradas</p>' :
        `<div style="position:relative;padding-left:24px">
          ${citas.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).map((cita, i) => {
            const isLast = i === citas.length - 1;
            const e = cita.estado === 'completada' ? { icon: 'bi-check-circle-fill', color: '#10B981', bg: 'rgba(16,185,129,0.12)' } :
                      cita.estado === 'cancelada' ? { icon: 'bi-x-circle-fill', color: '#EF4444', bg: 'rgba(239,68,68,0.1)' } :
                      { icon: 'bi-clock-fill', color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' };
            return `<div style="position:relative;padding-bottom:${isLast ? '0' : '16px'}">
              <div style="position:absolute;left:-20px;top:4px;width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;${e.bg}">
                <i class="bi ${e.icon}" style="color:${e.color};font-size:11px"></i>
              </div>
              ${isLast ? '' : '<div style="position:absolute;left:-11px;top:24px;width:2px;height:calc(100% - 8px);background:#E5E7EB"></div>'}
              <div style="background:#F9FAFB;border-radius:8px;padding:10px 14px;border:1px solid #F3F4F6">
                <p class="text-sm font-medium" style="color:#1F2937">${cita.servicioNombre || '—'}</p>
                <p class="text-xs" style="color:#4B5563">${cita.fecha || ''}${cita.hora ? ' · ' + cita.hora : ''}</p>
                <span class="text-xs font-medium px-2 py-0.5 rounded-full" style="background:${e.bg};color:${e.color}">${cita.estado || 'pendiente'}</span>
              </div>
            </div>`;
          }).join('')}
        </div>`}
    `;
    document.getElementById('modal-cliente-detalle')?.showModal();
  },

  async eliminar(id) {
    confirmarPersonalizado('Eliminar cliente', 'Esta acci\u00f3n no se puede deshacer. Los datos del cliente se borrar\u00e1n permanentemente.', 'danger', async function() {
      await db.clientes.delete(id);
      mostrarToast('bi-trash', 'Cliente eliminado', '', 'alert-success');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'clientes' }));
    }, 'Eliminar');
  }
};
