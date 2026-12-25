window.mod_configuracion = {
  async render() {
    const cfg = {
      nombre: (await dbLocal.first('configuracion', 'clave', 'nombre_negocio'))?.valor || 'Mi Negocio',
      telefono: (await dbLocal.first('configuracion', 'clave', 'telefono'))?.valor || '',
      direccion: (await dbLocal.first('configuracion', 'clave', 'direccion'))?.valor || '',
      email: (await dbLocal.first('configuracion', 'clave', 'email'))?.valor || '',
      apertura: (await dbLocal.first('configuracion', 'clave', 'apertura'))?.valor || '09:00',
      cierre: (await dbLocal.first('configuracion', 'clave', 'cierre'))?.valor || '18:00',
      duracion: (await dbLocal.first('configuracion', 'clave', 'duracion'))?.valor || '60',
      intervalo: (await dbLocal.first('configuracion', 'clave', 'intervalo'))?.valor || '30',
      anchoMm: (await dbLocal.first('configuracion', 'clave', 'impresion.anchoMm'))?.valor || '80',
      qrHoras: (await dbLocal.first('configuracion', 'clave', 'qr.expiracionHoras'))?.valor || '24'
    };
    const esAdmin = !!(window.AHA_SESION && window.AHA_SESION.rol === 'admin');
    const version = (typeof PROJECT_CONFIG !== 'undefined' && PROJECT_CONFIG.version) || '1.0.5';
    const cfgSeg = {
      sesionMin: (await dbLocal.first('configuracion', 'clave', 'seguridad.sesionMinutos'))?.valor || '30',
      intentosMax: (await dbLocal.first('configuracion', 'clave', 'seguridad.intentosMax'))?.valor || '3',
      bloqueoMin: (await dbLocal.first('configuracion', 'clave', 'seguridad.bloqueoMinutos'))?.valor || '5',
      retencionDias: (await dbLocal.first('configuracion', 'clave', 'auditoria.retenerDias'))?.valor || '180'
    };
    const empleados = esAdmin ? await dbLocal.getAll('empleados') : [];
    this._empleadosCache = empleados;
    return `
      <div class="space-y-6">
        <header class="page-head">
          <div class="page-head-main">
            <h2 class="page-head-title"><i class="bi bi-gear-fill" style="color:#6E6470"></i> Configuración</h2>
            <p class="page-head-sub">Negocio, impresión, apariencia y respaldos</p>
          </div>
          <div class="page-head-actions">
            <button class="btn-ds btn-ds-primary" id="btn-guardar-cfg" onclick="window.mod_configuracion.guardarTodo()"><i class="bi bi-floppy" style="margin-right:6px"></i> Guardar Todo</button>
          </div>
        </header>

        <div class="card-ds p-6 space-y-6">
          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-building" style="color:#6A2C55;margin-right:6px"></i> Datos del Negocio</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label for="cfg-nombre" class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-building" style="margin-right:6px;color:#6A2C55"></i> Nombre del Negocio</label><input type="text" id="cfg-nombre" class="input-ds w-full" value="${cfg.nombre}"></div>
              <div><label for="cfg-telefono" class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-telephone" style="margin-right:6px;color:#6A2C55"></i> Tel\u00e9fono</label><input type="text" id="cfg-telefono" class="input-ds w-full" value="${cfg.telefono}"></div>
              <div><label for="cfg-direccion" class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-geo-alt" style="margin-right:6px;color:#6A2C55"></i> Direcci\u00f3n</label><input type="text" id="cfg-direccion" class="input-ds w-full" value="${cfg.direccion}"></div>
              <div><label for="cfg-email" class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-envelope" style="margin-right:6px;color:#6A2C55"></i> Email</label><input type="email" id="cfg-email" class="input-ds w-full" value="${cfg.email}"></div>
            </div>
          </div>

          <hr style="border:0;border-top:1px solid #E4DADF">

          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-clock" style="color:#6A2C55;margin-right:6px"></i> Horarios</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label for="cfg-apertura" class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-sunrise" style="margin-right:6px;color:#6A2C55"></i> Hora Apertura</label><input type="time" id="cfg-apertura" class="input-ds w-full" value="${cfg.apertura}"></div>
              <div><label for="cfg-cierre" class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-sunset" style="margin-right:6px;color:#6A2C55"></i> Hora Cierre</label><input type="time" id="cfg-cierre" class="input-ds w-full" value="${cfg.cierre}"></div>
              <div><label for="cfg-duracion" class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-hourglass" style="margin-right:6px;color:#6A2C55"></i> Duraci\u00f3n Cita (min)</label><input type="number" id="cfg-duracion" class="input-ds w-full" value="${cfg.duracion}"></div>
              <div><label for="cfg-intervalo" class="block text-sm font-medium mb-1.5" style="color:#463A42"><i class="bi bi-arrows-expand" style="margin-right:6px;color:#6A2C55"></i> Intervalo (min)</label><input type="number" id="cfg-intervalo" class="input-ds w-full" value="${cfg.intervalo}"></div>
            </div>
          </div>

          <hr style="border:0;border-top:1px solid #E4DADF">

          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-printer" style="color:#6A2C55;margin-right:6px"></i> Impresión y QR</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label for="cfg-ancho" class="block text-sm font-medium mb-1.5" style="color:#463A42">Ancho del ticket térmico</label>
                <select id="cfg-ancho" class="input-ds w-full">
                  <option value="80" ${cfg.anchoMm === '58' ? '' : 'selected'}>80 mm</option>
                  <option value="58" ${cfg.anchoMm === '58' ? 'selected' : ''}>58 mm</option>
                </select>
              </div>
              <div>
                <label for="cfg-qr-horas" class="block text-sm font-medium mb-1.5" style="color:#463A42">Vigencia del QR (horas)</label>
                <input type="number" id="cfg-qr-horas" class="input-ds w-full" min="1" value="${cfg.qrHoras}">
              </div>
            </div>
          </div>

          <hr style="border:0;border-top:1px solid #E4DADF">

          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-palette" style="color:#6A2C55;margin-right:6px"></i> Apariencia</h3>
            <div class="flex flex-wrap gap-2">
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.cambiarTema('light')">Claro</button>
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.cambiarTema('dark')">Oscuro</button>
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.cambiarTema('emerald')">Ciruela</button>
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.cambiarTema('autumn')">Cobre</button>
            </div>
          </div>

          <hr style="border:0;border-top:1px solid #E4DADF">

          ${esAdmin ? `
          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-shield-lock" style="color:#6A2C55;margin-right:6px"></i> Seguridad y usuarios</h3>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <div>
                <label for="cfg-sesion-min" class="block text-xs font-medium mb-1.5" style="color:#463A42">Sesión inactiva (min)</label>
                <input type="number" id="cfg-sesion-min" class="input-ds w-full" min="1" max="480" value="${cfgSeg.sesionMin}">
              </div>
              <div>
                <label for="cfg-intentos-max" class="block text-xs font-medium mb-1.5" style="color:#463A42">Intentos antes de bloquear</label>
                <input type="number" id="cfg-intentos-max" class="input-ds w-full" min="1" max="10" value="${cfgSeg.intentosMax}">
              </div>
              <div>
                <label for="cfg-bloqueo-min" class="block text-xs font-medium mb-1.5" style="color:#463A42">Bloqueo (min)</label>
                <input type="number" id="cfg-bloqueo-min" class="input-ds w-full" min="1" max="1440" value="${cfgSeg.bloqueoMin}">
              </div>
              <div>
                <label for="cfg-retencion-dias" class="block text-xs font-medium mb-1.5" style="color:#463A42">Retención auditoría (días)</label>
                <input type="number" id="cfg-retencion-dias" class="input-ds w-full" min="1" max="3650" value="${cfgSeg.retencionDias}">
              </div>
            </div>
            <div class="flex items-center justify-between gap-3 mb-3">
              <h4 class="text-sm font-semibold" style="color:#463A42"><i class="bi bi-people-fill" style="color:#6A2C55;margin-right:6px"></i> Empleados</h4>
              <button type="button" class="btn-ds btn-ds-primary btn-ds-sm" onclick="window.mod_configuracion.abrirEmpleado()">
                <i class="bi bi-person-plus"></i> Nuevo empleado
              </button>
            </div>
            <div id="cfg-empleados" class="space-y-2">${this._htmlEmpleados(empleados)}</div>
          </div>
          <hr style="border:0;border-top:1px solid #E4DADF">
          ` : ''}

          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-database" style="color:#6A2C55;margin-right:6px"></i> Datos</h3>
            <div class="flex flex-wrap gap-2">
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.exportarDatos()"><i class="bi bi-download" style="margin-right:4px"></i> Exportar Backup</button>
              <button class="btn-ds btn-ds-ghost" onclick="window.BackupManager.abrirImportar()"><i class="bi bi-upload" style="margin-right:4px"></i> Importar Backup</button>
              <button class="btn-ds btn-ds-danger" onclick="window.mod_configuracion.confirmarLimpiar()"><i class="bi bi-trash" style="margin-right:4px"></i> Limpiar Datos</button>
              <button class="btn-ds btn-ds-ghost" id="btn-recargar-demo" onclick="window.mod_configuracion.recargarDemo()"><i class="bi bi-arrow-repeat" style="margin-right:4px"></i> Recargar Datos Demo</button>
            </div>
          </div>
          <hr style="border:0;border-top:1px solid #E4DADF">
          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#463A42"><i class="bi bi-info-circle-fill" style="color:#6A2C55;margin-right:6px"></i> Acerca de</h3>
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-xl" style="border:1px solid #E4DADF;background:#FAF7F8">
              <div>
                <div class="text-sm font-semibold" style="color:#2B2228">AHA Citas <span style="color:#6A2C55">v${version}</span></div>
                <div class="text-xs mt-0.5" style="color:#6E6470">Agenda offline para negocios de servicios</div>
              </div>
              <span class="badge-ds badge-ok"><span class="badge-dot"></span>Versión instalada</span>
            </div>
          </div>
        </div>
      </div>`;
  },

  _htmlEmpleados(lista) {
    if (!lista.length) {
      return '<p class="text-xs" style="color:#9A8F97">Sin empleados registrados.</p>';
    }
    const ahora = Date.now();
    const self = this;
    return lista
      .slice()
      .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || '')))
      .map((e) => {
        const activo = e.activo !== false && e.activo !== 0;
        const bloqueado = e.bloqueadoHasta && Number(e.bloqueadoHasta) > ahora;
        return `<div class="flex items-center gap-3 p-3 rounded-xl" style="border:1px solid #E4DADF;background:#fff">
          ${avatarHtml(e.nombre, null, 36)}
          <div class="flex-1 min-w-0">
            <p class="text-sm font-semibold truncate" style="color:#2B2228">${self._esc(e.nombre)}</p>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              ${_badgeHtml(e.rol === 'admin' ? 'Administrador' : 'Empleado', e.rol === 'admin' ? 'info' : 'muted')}
              ${activo ? _badgeHtml('Activo', 'ok') : _badgeHtml('Inactivo', 'muted')}
              ${bloqueado ? _badgeHtml('Bloqueado', 'err') : ''}
            </div>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap justify-end">
            <button type="button" class="btn-soft" onclick="window.mod_configuracion.abrirEmpleado(${Number(e.id)})">
              <i class="bi bi-pencil"></i> Editar
            </button>
            ${bloqueado ? `<button type="button" class="btn-soft btn-soft-warn" onclick="window.mod_configuracion.desbloquearEmpleado(${Number(e.id)})"><i class="bi bi-unlock"></i> Desbloquear</button>` : ''}
          </div>
        </div>`;
      }).join('');
  },

  _esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  abrirEmpleado(id) {
    const modal = document.getElementById('modal-empleado');
    if (!modal) return;
    const esNuevo = !id;
    const emp = esNuevo ? null : this._empleadosCache.find((e) => Number(e.id) === Number(id));
    document.getElementById('empleado-modal-titulo').textContent = esNuevo ? 'Nuevo empleado' : 'Editar empleado';
    document.getElementById('empleado-id').value = esNuevo ? '' : String(id);
    document.getElementById('empleado-nombre').value = emp ? emp.nombre : '';
    document.getElementById('empleado-pin').value = '';
    document.getElementById('empleado-pin').placeholder = esNuevo ? '4 dígitos' : 'Dejar vacío para conservar';
    document.getElementById('empleado-rol').value = emp ? (emp.rol === 'admin' ? 'admin' : 'empleado') : 'empleado';
    document.getElementById('empleado-activo').checked = emp ? (emp.activo !== false && emp.activo !== 0) : true;
    const err = document.getElementById('empleado-error');
    if (err) { err.style.display = 'none'; err.textContent = ''; }
    modal.showModal();
    setTimeout(() => document.getElementById('empleado-nombre')?.focus(), 80);
  },

  _errorEmpleado(msg) {
    const err = document.getElementById('empleado-error');
    if (err) { err.textContent = msg || ''; err.style.display = msg ? '' : 'none'; }
  },

  async guardarEmpleado() {
    const id = document.getElementById('empleado-id')?.value;
    const nombre = (document.getElementById('empleado-nombre')?.value || '').trim();
    const pin = (document.getElementById('empleado-pin')?.value || '').trim();
    const rol = document.getElementById('empleado-rol')?.value || 'empleado';
    const activo = !!document.getElementById('empleado-activo')?.checked;
    if (!nombre) return this._errorEmpleado('Escribe el nombre del empleado.');
    if (!id && !/^\d{4}$/.test(pin)) return this._errorEmpleado('El PIN debe tener exactamente 4 dígitos.');
    if (id && pin && !/^\d{4}$/.test(pin)) return this._errorEmpleado('El nuevo PIN debe tener 4 dígitos.');

    const sesion = window.AHA_SESION || {};
    if (id && Number(id) === Number(sesion.id)) {
      if (!activo) return this._errorEmpleado('No puedes desactivar tu propia cuenta.');
      if (rol !== 'admin') return this._errorEmpleado('No puedes quitarte el rol de administrador.');
    }
    if (id && !activo) {
      const admins = this._empleadosCache.filter((e) => Number(e.id) !== Number(id) && e.rol === 'admin' && e.activo !== false && e.activo !== 0);
      if (admins.length === 0) return this._errorEmpleado('Debe quedar al menos un administrador activo.');
    }
    if (id) {
      const actual = this._empleadosCache.find((e) => Number(e.id) === Number(id));
      if (actual && actual.rol === 'admin' && (rol !== 'admin' || !activo)) {
        const admins = this._empleadosCache.filter((e) => Number(e.id) !== Number(id) && e.rol === 'admin' && e.activo !== false && e.activo !== 0);
        if (admins.length === 0) return this._errorEmpleado('Debe quedar al menos un administrador activo.');
      }
    }

    try {
      if (!id) {
        await window.AHA_AUTH.crearEmpleado({ nombre, pin, rol, activo });
      } else {
        await window.AHA_AUTH.actualizarEmpleado(Number(id), { nombre, rol, activo });
        if (pin) await window.AHA_AUTH.resetPin(Number(id), pin);
        if (Number(id) === Number(sesion.id)) {
          sesion.nombre = nombre;
          sesion.rol = rol;
          document.dispatchEvent(new CustomEvent('sesion-cambiada'));
        }
      }
      document.getElementById('modal-empleado')?.close();
      mostrarToast('bi-person-check', id ? 'Empleado actualizado' : 'Empleado creado', nombre, 'alert-success');
      await this._recargarEmpleadosConfig();
    } catch (e) {
      this._errorEmpleado(e.message || 'No se pudo guardar el empleado.');
    }
  },

  async desbloquearEmpleado(id) {
    try {
      await window.AHA_AUTH.desbloquear(id);
      mostrarToast('bi-unlock', 'Empleado desbloqueado', '', 'alert-success');
      await this._recargarEmpleadosConfig();
    } catch (e) {
      mostrarToast('bi-exclamation-triangle', 'No se pudo desbloquear', e.message || '', 'alert-error');
    }
  },

  async _recargarEmpleadosConfig() {
    this._empleadosCache = await dbLocal.getAll('empleados');
    const cont = document.getElementById('cfg-empleados');
    if (cont) cont.innerHTML = this._htmlEmpleados(this._empleadosCache);
  },

  async guardarTodo() {
    cargarBtn('btn-guardar-cfg', true);
    try {
      const pares = [
        ['nombre_negocio', 'cfg-nombre'],
        ['telefono', 'cfg-telefono'],
        ['direccion', 'cfg-direccion'],
        ['email', 'cfg-email'],
        ['apertura', 'cfg-apertura'],
        ['cierre', 'cfg-cierre'],
        ['duracion', 'cfg-duracion'],
        ['intervalo', 'cfg-intervalo'],
        ['impresion.anchoMm', 'cfg-ancho'],
        ['qr.expiracionHoras', 'cfg-qr-horas']
      ];
      for (const [clave, id] of pares) {
        await db.configuracion.put({ clave, valor: document.getElementById(id)?.value || '' });
      }
      const extras = [
        ['seguridad.sesionMinutos', 'cfg-sesion-min'],
        ['seguridad.intentosMax', 'cfg-intentos-max'],
        ['seguridad.bloqueoMinutos', 'cfg-bloqueo-min'],
        ['auditoria.retenerDias', 'cfg-retencion-dias']
      ];
      for (const [clave, id] of extras) {
        const el = document.getElementById(id);
        if (el) await db.configuracion.put({ clave, valor: el.value || '' });
      }
      mostrarToast('bi-floppy', 'Configuraci\u00f3n guardada', '', 'alert-success');
    } finally { cargarBtn('btn-guardar-cfg', false); }
  },

  async recargarDemo() {
    if (window.AHA_DISABLE_DEMO_SEED) {
      mostrarToast('bi-ban', 'No disponible', 'Esta versión no incluye datos demo', 'alert-warning');
      return;
    }
    cargarBtn('btn-recargar-demo', true);
    try {
      await AHA_AUDIT.sinAuto(async () => {
        for (const t of ['citas', 'pagos', 'clientes', 'servicios', 'profesionales', 'notificaciones', 'historial']) {
          try { await db[t].clear(); } catch {}
        }
        // Eliminar el gate seed_done (no insertar duplicados) para que seedDemoData() re-siembre
        await db.configuracion.where('clave').equals('seed_done').delete();
        if (typeof appRouter !== 'undefined' && appRouter.seedDemoData) await appRouter.seedDemoData();
      });
      await AHA_AUDIT._registrarSeguro({
        accion: 'datos.recargar_demo',
        entidad: 'datos',
        detalle: { tablas: ['citas', 'pagos', 'clientes', 'servicios', 'profesionales', 'notificaciones', 'historial'] }
      });
      mostrarToast('bi-arrow-repeat', 'Cargando datos demo...', '', 'alert-info');
      mostrarToast('bi-check-circle', 'Datos demo recargados', '32 citas, 10 clientes, 10 servicios, 3 profesionales', 'alert-success');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'configuracion' }));
    } catch { mostrarToast('bi-exclamation-triangle', 'Error al recargar datos', '', 'alert-error'); }
    finally { cargarBtn('btn-recargar-demo', false); }
  },

  cambiarTema(tema) {
    document.documentElement.setAttribute('data-theme', tema);
    mostrarToast('bi-palette', 'Tema cambiado', tema, 'alert-info');
  },

  async exportarDatos() {
    mostrarToast('bi-archive', 'Generando backup...', 'Comprimiendo datos y multimedia', 'alert-info');
    try {
      const blob = await BackupManager.exportarBackup();
      const ok = await exportarArchivo(blob, `aha-citas-backup-${hoy()}${BackupManager.EXTENSION}`, 'application/zip');
      if (!ok) { mostrarToast('bi-exclamation-triangle', 'No se pudo compartir', 'Share no disponible en este dispositivo', 'alert-warning'); return; }
      mostrarToast('bi-download', 'Backup exportado', `aha-citas-backup-${hoy()}.ahabackup`, 'alert-success');
    } catch (e) {
      console.error('Error exportando backup:', e);
      mostrarToast('bi-exclamation-triangle', 'Error', 'No se pudo generar el backup', 'alert-error');
    }
  },

  async confirmarLimpiar() {
    confirmarPersonalizado('Limpiar todos los datos', 'Esta acci\u00f3n eliminar\u00e1 TODAS las citas, pagos, caja, clientes, servicios, profesionales y notificaciones. No podr\u00e1s recuperarlos a menos que tengas un backup.', 'danger', async function() {
      const pasos = ["Eliminando pagos y caja...", "Eliminando citas...", "Eliminando clientes...", "Eliminando servicios...", "Eliminando profesionales...", "Eliminando notificaciones...", "Eliminando historial...", "Reiniciando configuraci\u00f3n..."];
      for (const paso of pasos) {
        mostrarToast('bi-trash', paso, '', 'alert-warning', 800);
        await new Promise(r => setTimeout(r, 200));
      }
      const tablas = ['pagos', 'caja_participacion', 'caja_dias', 'citas', 'clientes', 'servicios', 'profesionales', 'notificaciones', 'historial', 'configuracion'];
      await AHA_AUDIT.sinAuto(async () => {
        for (const t of tablas) {
          try { await db[t].clear(); } catch {}
        }
        await db.configuracion.put({ clave: 'seed_done', valor: 'false' });
      });
      await AHA_AUDIT._registrarSeguro({
        accion: 'datos.limpiar',
        entidad: 'datos',
        detalle: { tablas }
      });
      mostrarToast('bi-check-circle', 'Datos eliminados', '', 'alert-success');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'configuracion' }));
    }, 'Limpiar todo');
  }
};
