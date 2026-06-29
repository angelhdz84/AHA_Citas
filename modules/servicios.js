window.mod_servicios = {
  editandoId: null,

  catIcons: {
    'corte': 'bi-scissors',
    'tinte': 'bi-palette',
    'uñas': 'bi-hand-index-thumb',
    'facial': 'bi-emoji-smile',
    'masaje': 'bi-hand-heart',
    'barba': 'bi-person-lines-fill',
    'cejas': 'bi-eye',
    'general': 'bi-folder',
    'otro': 'bi-plus-circle'
  },

  getCatIcon(cat) {
    const key = (cat || '').toLowerCase().trim();
    return this.catIcons[key] || 'bi-folder';
  },

  async render() {
    const servicios = await dbLocal.getAll('servicios');
    const categorias = [...new Set(servicios.map(s => s.categoria).filter(Boolean))];
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-tags-fill" style="color:#F59E0B;margin-right:8px"></i> Servicios</h2>
            <button class="btn-ds btn-ds-primary" onclick="window.mod_servicios.nuevo()">
            <i class="bi bi-plus-lg"></i> Nuevo Servicio
          </button>
        </div>

        ${categorias.length > 0 ? categorias.map(cat => `
          <div>
            <h3 class="text-sm font-semibold mb-3 flex items-center gap-2" style="color:#374151"><i class="bi ${this.getCatIcon(cat)}" style="color:#1a6b4c"></i> ${cat}</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              ${servicios.filter(s => s.categoria === cat).map((s, i) => `
                <div class="card-ds p-4 flex items-center justify-between stagger-item" style="animation-delay:${i*70}ms">
                  <div>
                    <p class="text-sm font-semibold" style="color:#1F2937">${s.nombre}</p>
                    <p class="text-xs" style="color:#4B5563">${s.duracion} min</p>
                  </div>
                  <div class="text-right">
                    <p class="text-sm font-bold" style="color:#10B981">${formatearMoneda(s.precio)}</p>
                    <div class="flex gap-1 mt-1">
                      <button class="text-xs px-2 py-1 rounded transition-colors" style="color:#4B5563;background:#F3F4F6" onclick="window.mod_servicios.editar(${s.id})"><i class="bi bi-pencil"></i></button>
                      <button class="text-xs px-2 py-1 rounded transition-colors" style="color:#EF4444;background:rgba(239,68,68,0.08)" onclick="window.mod_servicios.eliminar(${s.id})"><i class="bi bi-trash"></i></button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('') : `<div class="text-center py-12">
  <div style="width:64px;height:64px;border-radius:12px;background:rgba(26,107,76,0.1);display:flex;align-items:center;justify-content:center;margin:0 auto 12px">
    <i class="bi bi-tags" style="font-size:28px;color:#1a6b4c"></i>
  </div>
  <p style="color:#4B5563;font-size:14px;font-weight:500">Define lo que ofreces</p>
  <p style="color:#9CA3AF;font-size:12px;margin-top:4px">Agrega servicios como "Corte de Cabello" o "Manicure"</p>
</div>`}
      </div>

      <dialog id="modal-servicio" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" id="modal-servicio-titulo" style="color:#1F2937"><i class="bi bi-tags" style="color:#1a6b4c;margin-right:8px"></i> Nuevo Servicio</h3>
          <p class="text-xs mb-5" style="color:#9CA3AF">Define un servicio que ofreces</p>
          <div id="form-servicio-errores" class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-tag" style="margin-right:6px;color:#1a6b4c"></i> Nombre <span style="color:#EF4444">*</span></label>
              <input type="text" id="servicio-nombre" class="input-ds w-full" placeholder="Nombre del servicio" autocomplete="off">
              <span id="error-servicio-nombre" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-chat" style="margin-right:6px;color:#1a6b4c"></i> Descripción</label>
              <textarea id="servicio-descripcion" class="input-ds w-full" placeholder="Descripción (opcional)" rows="2"></textarea>
              <span id="error-servicio-descripcion" class="field-error"></span>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-folder" style="margin-right:6px;color:#1a6b4c"></i> Categoría</label>
              <div id="servicio-categoria-wrap">
                <select id="servicio-categoria-select" class="input-ds w-full" onchange="window.mod_servicios.onCategoriaChange(this.value)">
                  <option value="">Seleccionar categoría...</option>
                </select>
                <input type="text" id="servicio-categoria" class="input-ds w-full mt-2" placeholder="Nueva categoría" style="display:none" autocomplete="off">
              </div>
              <span id="error-servicio-categoria" class="field-error"></span>
            </div>
            <div class="flex gap-3">
              <div class="flex-1">
                <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-clock" style="margin-right:6px;color:#1a6b4c"></i> Duración (min) <span style="color:#EF4444">*</span></label>
                <input type="number" id="servicio-duracion" class="input-ds w-full" placeholder="60" value="60">
                <span id="error-servicio-duracion" class="field-error"></span>
              </div>
              <div class="flex-1">
                <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-currency-dollar" style="margin-right:6px;color:#1a6b4c"></i> Precio <span style="color:#EF4444">*</span></label>
                <input type="number" id="servicio-precio" class="input-ds w-full" placeholder="0.00" step="0.01">
                <span id="error-servicio-precio" class="field-error"></span>
              </div>
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 mt-6 pt-4" style="border-top:1px solid #F3F4F6">
            <button class="btn-ds btn-ds-ghost" onclick="document.getElementById('modal-servicio').close()">Cancelar</button>
            <button class="btn-ds btn-ds-primary" id="btn-guardar-servicio" onclick="window.mod_servicios.guardar()"><i class="bi bi-check-lg" style="margin-right:4px"></i> Guardar</button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>`;
  },

  async loadCategoriaSelect() {
    const servicios = await dbLocal.getAll('servicios');
    const cats = [...new Set(servicios.map(s => s.categoria).filter(Boolean))];
    const sel = document.getElementById('servicio-categoria-select');
    if (!sel) return;
    sel.innerHTML = '<option value="">Seleccionar categoría...</option>' +
      cats.map(c => `<option value="${c}">${c}</option>`).join('') +
      '<option value="__new__">+ Nueva categoría</option>';
  },

  onCategoriaChange(val) {
    const input = document.getElementById('servicio-categoria');
    if (input) input.style.display = val === '__new__' ? 'block' : 'none';
  },

  getCategoriaValue() {
    const sel = document.getElementById('servicio-categoria-select');
    const input = document.getElementById('servicio-categoria');
    if (sel?.value === '__new__') return input?.value?.trim() || '';
    return sel?.value || '';
  },

  nuevo() {
    this.editandoId = null;
    document.getElementById('modal-servicio-titulo').innerHTML = '<i class="bi bi-tags" style="color:#1a6b4c;margin-right:8px"></i> Nuevo Servicio';
    document.getElementById('servicio-nombre').value = '';
    document.getElementById('servicio-descripcion').value = '';
    document.getElementById('servicio-duracion').value = '60';
    document.getElementById('servicio-precio').value = '';
    const input = document.getElementById('servicio-categoria');
    if (input) { input.style.display = 'none'; input.value = ''; }
    limpiarErrores('form-servicio-errores');
    this.loadCategoriaSelect();
    document.getElementById('modal-servicio')?.showModal();
  },

  async editar(id) {
    this.editandoId = id;
    const s = await dbLocal.get('servicios', id);
    if (!s) return;
    document.getElementById('modal-servicio-titulo').innerHTML = '<i class="bi bi-pencil text-accent"></i> Editar Servicio';
    document.getElementById('servicio-nombre').value = s.nombre || '';
    document.getElementById('servicio-descripcion').value = s.descripcion || '';
    document.getElementById('servicio-duracion').value = s.duracion || 60;
    document.getElementById('servicio-precio').value = s.precio || '';
    await this.loadCategoriaSelect();
    const sel = document.getElementById('servicio-categoria-select');
    const input = document.getElementById('servicio-categoria');
    if (sel && s.categoria) {
      const opt = [...sel.options].find(o => o.value === s.categoria);
      if (opt) { sel.value = s.categoria; if (input) input.style.display = 'none'; }
      else { sel.value = '__new__'; if (input) { input.style.display = 'block'; input.value = s.categoria; } }
    }
    document.getElementById('modal-servicio')?.showModal();
  },

  async guardar() {
    limpiarErrores('form-servicio-errores');
    let hasError = false;
    const nombre = document.getElementById('servicio-nombre')?.value?.trim();
    if (!nombre) { mostrarErrorCampo('servicio-nombre', 'error-servicio-nombre', 'El nombre es obligatorio'); hasError = true; }
    const duracion = parseInt(document.getElementById('servicio-duracion')?.value) || 0;
    if (duracion < 1) { mostrarErrorCampo('servicio-duracion', 'error-servicio-duracion', 'Indica la duración en minutos'); hasError = true; }
    const precio = parseFloat(document.getElementById('servicio-precio')?.value) || 0;
    if (precio < 0) { mostrarErrorCampo('servicio-precio', 'error-servicio-precio', 'El precio no puede ser negativo'); hasError = true; }
    const categoria = this.getCategoriaValue();
    if (!categoria) { mostrarErrorCampo('servicio-categoria-select', 'error-servicio-categoria', 'Selecciona o crea una categoría'); hasError = true; }
    if (hasError) { document.querySelector('#form-servicio-errores .input-error')?.focus(); return; }
    cargarBtn('btn-guardar-servicio', true);
    const data = {
      nombre,
      descripcion: document.getElementById('servicio-descripcion')?.value?.trim() || '',
      categoria,
      duracion: duracion || 60,
      precio
    };
    try {
      if (this.editandoId) {
        const existente = await dbLocal.get('servicios', this.editandoId);
        data.activo = existente ? existente.activo : true;
        await db.servicios.put({ ...data, id: this.editandoId });
        mostrarToast('bi-check-circle', 'Servicio actualizado', nombre, 'alert-success');
      } else {
        data.activo = true;
        await db.servicios.put(data);
        mostrarToast('bi-check-circle', 'Servicio guardado', nombre, 'alert-success');
      }
      this.editandoId = null;
      document.getElementById('modal-servicio')?.close();
      window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'servicios' }));
    } finally { cargarBtn('btn-guardar-servicio', false); }
  },

  async eliminar(id) {
    confirmarPersonalizado('Eliminar servicio', 'Esta acción no se puede deshacer. El servicio se borrará permanentemente.', 'danger', async function() {
      await db.servicios.delete(id);
      mostrarToast('bi-trash', 'Servicio eliminado', '', 'alert-success');
      window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'servicios' }));
    }, 'Eliminar');
  }
};
