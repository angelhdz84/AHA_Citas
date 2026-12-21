window.mod_servicios = {
  editandoId: null,
  _catIconosDB: {},
  ordenAsc: false,
  busquedaActual: '',

  catIcons: {
    'corte': 'bi-scissors',
    'tinte': 'bi-palette',
    'uñas': 'bi-hand-index-thumb',
    'facial': 'bi-emoji-smile',
    'masaje': 'bi-hand-heart',
    'barba': 'bi-person-lines-fill',
    'cejas': 'bi-eye',
    'general': 'bi-folder',
    'otro': 'bi-plus-circle',
    'depilacion': 'bi-droplet',
    'maquillaje': 'bi-paint-bucket',
    'spa': 'bi-flower1',
    'wellness': 'bi-heart-pulse'
  },

  iconPickerList: [
    'bi-scissors','bi-palette','bi-hand-index-thumb','bi-emoji-smile','bi-hand-heart',
    'bi-person-lines-fill','bi-eye','bi-star','bi-droplet','bi-lightning',
    'bi-gear','bi-heart','bi-shield','bi-cpu','bi-box',
    'bi-bag','bi-cart','bi-house','bi-phone','bi-camera',
    'bi-flower1','bi-heart-pulse','bi-paint-bucket','bi-moon','bi-sun'
  ],

  async getCatIconosDB() {
    const cfg = await dbLocal.first('configuracion', 'clave', 'categoria_iconos');
    let raw = cfg?.valor || {};
    // SQLite guarda TEXT: el mapa de iconos viaja serializado
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch (e) { raw = {}; }
    }
    this._catIconosDB = {};
    for (const k of Object.keys(raw)) this._catIconosDB[k.toLowerCase().trim()] = raw[k];
  },

  async guardarCatIconoDB(cat, icono) {
    this._catIconosDB[cat.toLowerCase().trim()] = icono;
    const existing = await dbLocal.first('configuracion', 'clave', 'categoria_iconos');
    if (existing) {
      await db.configuracion.put({ ...existing, valor: this._catIconosDB });
    } else {
      await db.configuracion.put({ clave: 'categoria_iconos', valor: this._catIconosDB });
    }
  },

  getCatIcon(cat) {
    const key = (cat || '').toLowerCase().trim();
    return this._catIconosDB[key] || this.catIcons[key] || 'bi-folder';
  },

  async render() {
    await this.getCatIconosDB();
    const servicios = (await dbLocal.getAll('servicios')).sort((a, b) => this.ordenAsc ? (a.id || 0) - (b.id || 0) : (b.id || 0) - (a.id || 0));
    const categorias = [...new Set(servicios.map(s => s.categoria).filter(Boolean))];
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-tags-fill" style="color:#F59E0B;margin-right:8px"></i> Servicios</h2>
          <div class="flex items-center gap-2">
            <button class="sort-toggle ${this.ordenAsc ? 'active' : ''}" onclick="window.mod_servicios.toggleOrden()" title="Cambiar orden">
              <i class="bi ${this.ordenAsc ? 'bi-sort-up-alt' : 'bi-sort-down'}"></i> ${this.ordenAsc ? 'Antiguos 1°' : 'Recientes 1°'}
            </button>
            <button class="btn-ds btn-ds-primary" onclick="window.mod_servicios.nuevo()">
              <i class="bi bi-plus-lg"></i> Nuevo Servicio
            </button>
          </div>
        </div>

        <div style="position:relative">
          <i class="bi bi-search" style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#9CA3AF;font-size:14px"></i>
          <input type="text" id="buscar-servicio" class="w-full pl-10 pr-4 py-2.5 rounded-lg text-sm" style="background:#fff;border:1px solid #E5E7EB;color:#1F2937;outline:none" placeholder="Buscar servicio..." oninput="window.mod_servicios.buscar(this.value)">
        </div>

        <div id="servicios-items">
        ${categorias.length > 0 ? categorias.map(cat => `
          <div>
            <h3 class="text-sm font-semibold mb-3 flex items-center gap-2" style="color:#374151"><i class="bi ${this.getCatIcon(cat)}" style="color:#1a6b4c"></i> ${cat} <button class="text-xs px-2 py-1 rounded-full transition-colors" style="color:#6B7280;background:rgba(0,0,0,0.04);border:none;cursor:pointer" onclick="window.mod_servicios.editarCategoria('${cat}')" title="Editar categoría"><i class="bi bi-pencil" style="font-size:11px"></i></button></h3>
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
                <div id="icon-picker-wrap">
                  <label class="block text-xs font-medium mt-2 mb-1.5" style="color:#6B7280"><i class="bi bi-emoji-smile" style="margin-right:4px"></i> Icono para esta categoría</label>
                  <div class="icon-picker-grid" id="icon-picker-grid"></div>
                  <input type="hidden" id="servicio-categoria-icono" value="bi-folder">
                </div>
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
      </dialog>

      <dialog id="modal-categoria" class="modal">
        <div class="modal-box" style="border-radius:16px;padding:24px">
          <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button></form>
          <h3 class="text-lg font-semibold mb-1" style="color:#1F2937"><i class="bi bi-folder" style="color:#1a6b4c;margin-right:8px"></i> Editar Categoría</h3>
          <p class="text-xs mb-5" style="color:#9CA3AF">Cambia el nombre, icono o elimina esta categoría</p>
          <div class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-tag" style="margin-right:6px;color:#1a6b4c"></i> Nombre</label>
              <input type="text" id="cat-edit-nombre" class="input-ds w-full" autocomplete="off">
            </div>
            <div>
              <label class="block text-xs font-medium mb-1.5" style="color:#6B7280"><i class="bi bi-emoji-smile" style="margin-right:4px"></i> Icono</label>
              <div class="icon-picker-grid" id="cat-edit-icon-grid"></div>
              <input type="hidden" id="cat-edit-icono" value="bi-folder">
            </div>
          </div>
          <div class="flex items-center justify-between mt-6 pt-4" style="border-top:1px solid #F3F4F6">
            <button class="btn-ds btn-ds-danger text-xs flex items-center gap-1" style="background:#EF4444;color:white;height:36px;border-radius:9999px;padding:0 16px" onclick="window.mod_servicios.eliminarCategoria()"><i class="bi bi-trash"></i> Eliminar categoría</button>
            <div class="flex gap-2">
              <button class="btn-ds btn-ds-ghost" onclick="document.getElementById('modal-categoria').close()">Cancelar</button>
              <button class="btn-ds btn-ds-primary" onclick="window.mod_servicios.guardarCategoriaEdit()"><i class="bi bi-check-lg" style="margin-right:4px"></i> Guardar</button>
            </div>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop"><button>cerrar</button></form>
      </dialog>`;
  },

  async loadCategoriaSelect() {
    await this.getCatIconosDB();
    const servicios = await dbLocal.getAll('servicios');
    const cats = [...new Set(servicios.map(s => s.categoria).filter(Boolean))];
    const sel = document.getElementById('servicio-categoria-select');
    if (!sel) return;
    sel.innerHTML = '<option value="">Seleccionar categoría...</option>' +
      cats.map(c => `<option value="${c}"><i class="bi ${this.getCatIcon(c)}"></i> ${c}</option>`).join('') +
      '<option value="__new__">+ Nueva categoría</option>';
  },

  onCategoriaChange(val) {
    const input = document.getElementById('servicio-categoria');
    if (input) input.style.display = val === '__new__' ? 'block' : 'none';
    if (document.getElementById('icon-picker-grid')?.children.length === 0) this.buildIconPicker();
  },

  buildIconPicker() {
    const grid = document.getElementById('icon-picker-grid');
    if (!grid) return;
    const selected = document.getElementById('servicio-categoria-icono')?.value || 'bi-folder';
    grid.innerHTML = this.iconPickerList.map(ic =>
      `<div class="icon-picker-item${ic === selected ? ' selected' : ''}" data-icon="${ic}" onclick="window.mod_servicios.seleccionarIcono(this,'${ic}')"><i class="bi ${ic}"></i></div>`
    ).join('');
  },

  seleccionarIcono(el, ic) {
    document.querySelectorAll('.icon-picker-item').forEach(o => o.classList.remove('selected'));
    el.classList.add('selected');
    document.getElementById('servicio-categoria-icono').value = ic;
  },

  getCategoriaValue() {
    const sel = document.getElementById('servicio-categoria-select');
    const input = document.getElementById('servicio-categoria');
    if (sel?.value === '__new__') return input?.value?.trim() || '';
    return sel?.value || '';
  },

  getCategoriaIcono() {
    return document.getElementById('servicio-categoria-icono')?.value || 'bi-folder';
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
    document.getElementById('servicio-categoria-icono').value = 'bi-folder';
    this.buildIconPicker();
    limpiarErrores('form-servicio-errores');
    this.loadCategoriaSelect();
    document.getElementById('modal-servicio')?.showModal();
  },

  async editar(id) {
    this.editandoId = id;
    const s = await dbLocal.get('servicios', id);
    if (!s) return;
    document.getElementById('modal-servicio-titulo').innerHTML = '<i class="bi bi-pencil" style="color:#1a6b4c;margin-right:8px"></i> Editar Servicio';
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
    this.buildIconPicker();
    const ic = s.categoriaIcono || this.getCatIcon(s.categoria || '');
    document.getElementById('servicio-categoria-icono').value = ic;
    document.querySelectorAll('.icon-picker-item').forEach(o => o.classList.toggle('selected', o.dataset.icon === ic));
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
    const categoriaIcono = this.getCategoriaIcono();
    const data = {
      nombre,
      descripcion: document.getElementById('servicio-descripcion')?.value?.trim() || '',
      categoria,
      categoriaIcono,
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
      await this.guardarCatIconoDB(categoria, categoriaIcono);
      this.editandoId = null;
      document.getElementById('modal-servicio')?.close();
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'servicios' }));
    } catch (e) {
      console.error('Error al guardar servicio:', e);
      mostrarToast('bi-exclamation-triangle', 'Error', 'No se pudo guardar el servicio: ' + (e.message || 'desconocido'), 'alert-error');
    } finally { cargarBtn('btn-guardar-servicio', false); }
  },

  _catEditOldName: '',

  editarCategoria(cat) {
    this._catEditOldName = cat;
    document.getElementById('cat-edit-nombre').value = cat;
    const ic = this.getCatIcon(cat);
    document.getElementById('cat-edit-icono').value = ic;
    const grid = document.getElementById('cat-edit-icon-grid');
    if (grid) {
      grid.innerHTML = this.iconPickerList.map(ic2 =>
        `<div class="icon-picker-item${ic2 === ic ? ' selected' : ''}" data-icon="${ic2}" onclick="this.parentElement.querySelectorAll('.icon-picker-item').forEach(o=>o.classList.remove('selected'));this.classList.add('selected');document.getElementById('cat-edit-icono').value='${ic2}'"><i class="bi ${ic2}"></i></div>`
      ).join('');
    }
    document.getElementById('modal-categoria')?.showModal();
  },

  async guardarCategoriaEdit() {
    const newName = document.getElementById('cat-edit-nombre')?.value?.trim();
    const newIcon = document.getElementById('cat-edit-icono')?.value || 'bi-folder';
    const oldName = this._catEditOldName;
    if (!newName) { mostrarToast('bi-exclamation-circle', 'Nombre requerido', 'La categoría debe tener un nombre', 'alert-warning'); return; }
    const servicios = await dbLocal.getAll('servicios');
    for (const sv of servicios) {
      if (sv.categoria === oldName) {
        await db.servicios.put({ ...sv, categoria: newName, categoriaIcono: newIcon });
      }
    }
    if (oldName !== newName) delete this._catIconosDB[oldName.toLowerCase().trim()];
    await this.guardarCatIconoDB(newName, newIcon);
    this._catEditOldName = '';
    document.getElementById('modal-categoria')?.close();
    mostrarToast('bi-check-circle', 'Categoría actualizada', `"${oldName}" renombrada a "${newName}"`, 'alert-success');
    document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'servicios' }));
  },

  async eliminarCategoria() {
    const oldName = this._catEditOldName;
    const servicios = await dbLocal.getAll('servicios');
    const count = servicios.filter(s => s.categoria === oldName).length;
    if (count === 0) { mostrarToast('bi-exclamation-circle', 'Sin servicios', 'No hay servicios en esta categoría', 'alert-warning'); return; }
    confirmarPersonalizado('Eliminar categoría', `¿Mover ${count} servicio(s) a "(sin categoría)"? Los servicios no se borrarán.`, 'danger', async () => {
      for (const sv of servicios) {
        if (sv.categoria === oldName) {
          await db.servicios.put({ ...sv, categoria: '', categoriaIcono: '' });
        }
      }
      delete this._catIconosDB[oldName.toLowerCase().trim()];
      // Persist limpio sin la categoría borrada
      const existing = await dbLocal.first('configuracion', 'clave', 'categoria_iconos');
      if (existing) await db.configuracion.put({ ...existing, valor: this._catIconosDB });
      this._catEditOldName = '';
      document.getElementById('modal-categoria')?.close();
      mostrarToast('bi-trash', 'Categoría eliminada', `${count} servicio(s) movidos a "sin categoría"`, 'alert-success');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'servicios' }));
    }, 'Eliminar categoría');
  },

  async eliminar(id) {
    confirmarPersonalizado('Eliminar servicio', 'Esta acción no se puede deshacer. El servicio se borrará permanentemente.', 'danger', async function() {
      await db.servicios.delete(id);
      mostrarToast('bi-trash', 'Servicio eliminado', '', 'alert-success');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'servicios' }));
    }, 'Eliminar');
  },

  postRender() {
    if (window.accionPendiente === 'nuevoServicio') {
      window.accionPendiente = null;
      this.nuevo();
    }
  },

  async buscar(query) {
    this.busquedaActual = query;
    const container = document.getElementById('servicios-items');
    if (!container) return;
    if (!query || query.length < 2) {
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'servicios' }));
      return;
    }
    const servicios = (await dbLocal.getAll('servicios')).sort((a, b) => this.ordenAsc ? (a.id || 0) - (b.id || 0) : (b.id || 0) - (a.id || 0));
    const q = query.toLowerCase();
    const filtrados = servicios.filter(s =>
      (s.nombre || '').toLowerCase().includes(q) ||
      (s.categoria || '').toLowerCase().includes(q)
    );
    const categorias = [...new Set(filtrados.map(s => s.categoria).filter(Boolean))];
    if (categorias.length === 0) {
      container.innerHTML = '<div class="text-center py-8"><p style="color:#9CA3AF;font-size:14px">Sin resultados</p></div>';
      return;
    }
    container.innerHTML = categorias.map(cat => `
      <div>
        <h3 class="text-sm font-semibold mb-3 flex items-center gap-2" style="color:#374151"><i class="bi ${this.getCatIcon(cat)}" style="color:#1a6b4c"></i> ${resaltarCoincidencia(cat, query)}</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          ${filtrados.filter(s => s.categoria === cat).map((s, i) => `
            <div class="card-ds p-4 flex items-center justify-between stagger-item" style="animation-delay:${i*70}ms">
              <div>
                <p class="text-sm font-semibold" style="color:#1F2937">${resaltarCoincidencia(s.nombre, query)}</p>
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
    `).join('');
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
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'servicios' }));
    }
  }
};
