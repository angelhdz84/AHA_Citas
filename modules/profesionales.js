window.mod_profesionales = {
  editandoId: null,
  _avatarData: null,
  ordenAsc: false,
  busquedaActual: '',

  async render() {
    const [allProfesionales, citas] = await Promise.all([
      dbLocal.getAll('profesionales'),
      dbLocal.getAll('citas')
    ]);
    const profesionales = allProfesionales.sort((a, b) => this.ordenAsc ? (a.id || 0) - (b.id || 0) : (b.id || 0) - (a.id || 0));
    const monthStart = new Date();
    monthStart.setDate(1);
    const ms = monthStart.toISOString().split('T')[0];
    const monthEnd = new Date();
    monthEnd.setMonth(monthEnd.getMonth() + 1);
    monthEnd.setDate(0);
    const me = monthEnd.toISOString().split('T')[0];
    const citasMes = {};
    for (const c of citas) {
      if (c.fecha >= ms && c.fecha <= me) {
        const k = String(c.profesionalId);
        citasMes[k] = (citasMes[k] || 0) + 1;
      }
    }
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-person-badge-fill" style="color:#8B5CF6;margin-right:8px"></i> Profesionales</h2>
          <div class="flex items-center gap-2">
            <button class="sort-toggle ${this.ordenAsc ? 'active' : ''}" onclick="window.mod_profesionales.toggleOrden()" title="Cambiar orden">
              <i class="bi ${this.ordenAsc ? 'bi-sort-up-alt' : 'bi-sort-down'}"></i> ${this.ordenAsc ? 'Antiguos 1°' : 'Recientes 1°'}
            </button>
            <button class="btn-ds btn-ds-primary" onclick="window.mod_profesionales.nuevo()">
              <i class="bi bi-plus-lg"></i> Nuevo Profesional
            </button>
          </div>
        </div>

        <div style="position:relative">
          <i class="bi bi-search" style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#9CA3AF;font-size:14px"></i>
          <input type="text" id="buscar-profesional" class="w-full pl-10 pr-4 py-2.5 rounded-lg text-sm" style="background:#fff;border:1px solid #E5E7EB;color:#1F2937;outline:none" placeholder="Buscar profesional..." oninput="window.mod_profesionales.buscar(this.value)">
        </div>

        <div id="profesionales-items">
        ${profesionales.length === 0 ? `<div class="text-center py-12">
          <div style="width:64px;height:64px;border-radius:12px;background:rgba(139,92,246,0.1);display:flex;align-items:center;justify-content:center;margin:0 auto 12px">
            <i class="bi bi-person-badge" style="font-size:28px;color:#8B5CF6"></i>
          </div>
          <p style="color:#4B5563;font-size:14px;font-weight:500">Sin profesionales registrados</p>
          <p style="color:#9CA3AF;font-size:12px;margin-top:4px">Agrega profesionales para asignarlos a citas</p>
          <button class="btn-ds btn-ds-primary mt-4" onclick="window.mod_profesionales.nuevo()"><i class="bi bi-plus-lg"></i> Agregar Profesional</button>
        </div>` : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" id="lista-profesionales">
          ${profesionales.map((p, i) => {
            const ct = citasMes[String(p.id)] || 0;
            return `<div class="card-ds p-4 stagger-item" style="animation-delay:${i*70}ms">
              <div class="flex items-center gap-3 mb-3">
                ${avatarHtml(p.nombre, p.avatar, 48)}
                <div class="flex-1 min-w-0">
                  <p class="text-sm font-semibold truncate" style="color:#1F2937">${p.nombre || 'Sin nombre'}</p>
                  <p class="text-xs" style="color:#4B5563">${p.especialidad || 'Sin especialidad'}${ct > 0 ? ' · <span style="color:#1a6b4c;font-weight:500">' + ct + ' citas este mes</span>' : ''}</p>
                </div>
                <span class="text-xs font-medium px-2 py-0.5 rounded-full ${p.activo ? 'badge-ok' : 'bg-gray-100 text-gray-400'}">${p.activo ? 'Activo' : 'Inactivo'}</span>
              </div>
              <div class="flex gap-2 pt-3" style="border-top:1px solid #F3F4F6">
                <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#8B5CF6;background:rgba(139,92,246,0.08)" onclick="window.mod_profesionales.editar(${p.id})"><i class="bi bi-pencil"></i> Editar</button>
                <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#EF4444;background:rgba(239,68,68,0.08)" onclick="window.mod_profesionales.eliminar(${p.id})"><i class="bi bi-trash"></i></button>
                <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#1a6b4c;background:rgba(26,107,76,0.08)" onclick="abrirModalCitasProfesional(${p.id})"><i class="bi bi-calendar-week"></i> Citas</button>
              </div>
            </div>`;
          }).join('')}
          </div>`}
        </div>
      </div>

      <dialog id="modal-profesional" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" id="modal-profesional-titulo" style="color:#1F2937"><i class="bi bi-person-badge" style="color:#8B5CF6;margin-right:8px"></i> Nuevo Profesional</h3>
          <p class="text-xs mb-5" style="color:#9CA3AF">Ingresa los datos del profesional</p>
          <div class="flex items-center gap-4 mb-5">
            <label for="profesional-avatar" class="avatar-upload-label" style="width:72px;height:72px;background:#F3F4F6" title="Subir foto">
              <div id="prof-avatar-preview" class="flex flex-col items-center justify-center">
                <i class="bi bi-camera" style="font-size:20px;color:#9CA3AF"></i>
                <span style="font-size:9px;color:#9CA3AF;margin-top:2px">Foto</span>
              </div>
            </label>
            <input type="file" id="profesional-avatar" accept="image/*" style="display:none" onchange="window.mod_profesionales.previewAvatar(this)">
            <div>
              <p class="text-sm font-medium" style="color:#374151">Foto del profesional</p>
              <p class="text-xs" style="color:#9CA3AF">Opcional. JPG, PNG.</p>
            </div>
          </div>
          <div id="form-profesional-errores" class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-person" style="margin-right:6px;color:#8B5CF6"></i> Nombre <span style="color:#EF4444">*</span></label>
              <input type="text" id="profesional-nombre" class="input-ds w-full" placeholder="Nombre completo" autocomplete="name">
              <span id="error-profesional-nombre" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-star" style="margin-right:6px;color:#8B5CF6"></i> Especialidad</label>
              <input type="text" id="profesional-especialidad" class="input-ds w-full" placeholder="Especialidad (ej: Estilista, Barbero)" autocomplete="off">
              <span id="error-profesional-especialidad" class="field-error"></span>
            </div>
            <div>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" id="profesional-activo" class="toggle toggle-sm" style="accent-color:#8B5CF6" checked>
                <span class="text-sm" style="color:#374151">Activo</span>
              </label>
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 mt-6 pt-4" style="border-top:1px solid #F3F4F6">
            <button class="btn-ds btn-ds-ghost" onclick="document.getElementById('modal-profesional').close()">Cancelar</button>
            <button class="btn-ds btn-ds-primary" id="btn-guardar-profesional" onclick="window.mod_profesionales.guardar()" style="background:#8B5CF6"><i class="bi bi-check-lg" style="margin-right:4px"></i> Guardar</button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>`;
  },

  nuevo() {
    this.editandoId = null;
    this._avatarData = null;
    document.getElementById('modal-profesional-titulo').innerHTML = '<i class="bi bi-person-badge" style="color:#8B5CF6;margin-right:8px"></i> Nuevo Profesional';
    document.getElementById('profesional-nombre').value = '';
    document.getElementById('profesional-especialidad').value = '';
    document.getElementById('profesional-activo').checked = true;
    const preview = document.getElementById('prof-avatar-preview');
    if (preview) preview.innerHTML = '<i class="bi bi-camera" style="font-size:20px;color:#9CA3AF"></i><span style="font-size:9px;color:#9CA3AF;margin-top:2px">Foto</span>';
    limpiarErrores('form-profesional-errores');
    document.getElementById('modal-profesional')?.showModal();
  },

  previewAvatar(input) {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      this._avatarData = e.target.result;
      const preview = document.getElementById('prof-avatar-preview');
      if (preview) preview.innerHTML = `<img src="${e.target.result}" style="width:72px;height:72px;border-radius:50%;object-fit:cover">`;
    };
    reader.readAsDataURL(file);
  },

  async editar(id) {
    this.editandoId = id;
    this._avatarData = null;
    const p = await dbLocal.get('profesionales', id);
    if (!p) return;
    document.getElementById('modal-profesional-titulo').innerHTML = '<i class="bi bi-pencil" style="color:#8B5CF6;margin-right:8px"></i> Editar Profesional';
    document.getElementById('profesional-nombre').value = p.nombre || '';
    document.getElementById('profesional-especialidad').value = p.especialidad || '';
    document.getElementById('profesional-activo').checked = p.activo !== false;
    const preview = document.getElementById('prof-avatar-preview');
    if (preview) {
      if (p.avatar) {
        preview.innerHTML = `<img src="${p.avatar}" style="width:72px;height:72px;border-radius:50%;object-fit:cover">`;
        this._avatarData = p.avatar;
      } else {
        preview.innerHTML = '<i class="bi bi-camera" style="font-size:20px;color:#9CA3AF"></i><span style="font-size:9px;color:#9CA3AF;margin-top:2px">Foto</span>';
      }
    }
    document.getElementById('modal-profesional')?.showModal();
  },

  async guardar() {
    limpiarErrores('form-profesional-errores');
    let hasError = false;
    const nombre = document.getElementById('profesional-nombre')?.value?.trim();
    if (!nombre) { mostrarErrorCampo('profesional-nombre', 'error-profesional-nombre', 'El nombre es obligatorio'); hasError = true; }
    if (hasError) { document.querySelector('#form-profesional-errores .input-error')?.focus(); return; }
    cargarBtn('btn-guardar-profesional', true);
    const data = {
      nombre,
      especialidad: document.getElementById('profesional-especialidad')?.value?.trim() || '',
      activo: document.getElementById('profesional-activo')?.checked ?? true,
      avatar: this._avatarData || ''
    };
    try {
      if (this.editandoId) {
        await db.profesionales.put({ ...data, id: this.editandoId });
        mostrarToast('bi-check-circle', 'Profesional actualizado', nombre, 'alert-success');
      } else {
        await db.profesionales.put(data);
        mostrarToast('bi-check-circle', 'Profesional guardado', nombre, 'alert-success');
      }
      this.editandoId = null;
      document.getElementById('modal-profesional')?.close();
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'profesionales' }));
    } finally { cargarBtn('btn-guardar-profesional', false); }
  },

  async eliminar(id) {
    confirmarPersonalizado('Eliminar profesional', 'Esta acción no se puede deshacer. Los datos se borrarán permanentemente.', 'danger', async function() {
      await db.profesionales.delete(id);
      mostrarToast('bi-trash', 'Profesional eliminado', '', 'alert-success');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'profesionales' }));
    }, 'Eliminar');
  },

  postRender() {
    if (window.accionPendiente === 'nuevoProfesional') {
      window.accionPendiente = null;
      this.nuevo();
    }
  },

  async buscar(query) {
    this.busquedaActual = query;
    const container = document.getElementById('profesionales-items');
    if (!container) return;
    if (!query || query.length < 2) {
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'profesionales' }));
      return;
    }
    const [allProfesionales, citas] = await Promise.all([
      dbLocal.getAll('profesionales'),
      dbLocal.getAll('citas')
    ]);
    const profesionales = allProfesionales.sort((a, b) => this.ordenAsc ? (a.id || 0) - (b.id || 0) : (b.id || 0) - (a.id || 0));
    const q = query.toLowerCase();
    const filtrados = profesionales.filter(p =>
      (p.nombre || '').toLowerCase().includes(q) ||
      (p.especialidad || '').toLowerCase().includes(q)
    );
    const monthStart = new Date();
    monthStart.setDate(1);
    const ms = monthStart.toISOString().split('T')[0];
    const monthEnd = new Date();
    monthEnd.setMonth(monthEnd.getMonth() + 1);
    monthEnd.setDate(0);
    const me = monthEnd.toISOString().split('T')[0];
    const citasMes = {};
    for (const c of citas) {
      if (c.fecha >= ms && c.fecha <= me) {
        const k = String(c.profesionalId);
        citasMes[k] = (citasMes[k] || 0) + 1;
      }
    }
    if (filtrados.length === 0) {
      container.innerHTML = '<div class="text-center py-8"><p style="color:#9CA3AF;font-size:14px">Sin resultados</p></div>';
      return;
    }
    container.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      ${filtrados.map((p, i) => {
        const ct = citasMes[String(p.id)] || 0;
        return `<div class="card-ds p-4 stagger-item" style="animation-delay:${i*70}ms">
          <div class="flex items-center gap-3 mb-3">
            ${avatarHtml(p.nombre, p.avatar, 48)}
            <div class="flex-1 min-w-0">
              <p class="text-sm font-semibold truncate" style="color:#1F2937">${resaltarCoincidencia(p.nombre, query) || 'Sin nombre'}</p>
              <p class="text-xs" style="color:#4B5563">${resaltarCoincidencia(p.especialidad, query) || 'Sin especialidad'}${ct > 0 ? ' · <span style="color:#1a6b4c;font-weight:500">' + ct + ' citas este mes</span>' : ''}</p>
            </div>
            <span class="text-xs font-medium px-2 py-0.5 rounded-full ${p.activo ? 'badge-ok' : 'bg-gray-100 text-gray-400'}">${p.activo ? 'Activo' : 'Inactivo'}</span>
          </div>
          <div class="flex gap-2 pt-3" style="border-top:1px solid #F3F4F6">
            <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#8B5CF6;background:rgba(139,92,246,0.08)" onclick="window.mod_profesionales.editar(${p.id})"><i class="bi bi-pencil"></i> Editar</button>
            <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#EF4444;background:rgba(239,68,68,0.08)" onclick="window.mod_profesionales.eliminar(${p.id})"><i class="bi bi-trash"></i></button>
            <button class="flex-1 text-xs font-medium py-1.5 rounded-md transition-colors" style="color:#1a6b4c;background:rgba(26,107,76,0.08)" onclick="abrirModalCitasProfesional(${p.id})"><i class="bi bi-calendar-week"></i> Citas</button>
          </div>
        </div>`;
      }).join('')}
    </div>`;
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
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'profesionales' }));
    }
  }
};
