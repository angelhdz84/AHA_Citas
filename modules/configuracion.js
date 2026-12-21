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
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-gear-fill" style="color:#6B7280;margin-right:8px"></i> Configuración</h2>
          <button class="btn-ds btn-ds-primary" id="btn-guardar-cfg" onclick="window.mod_configuracion.guardarTodo()"><i class="bi bi-floppy" style="margin-right:6px"></i> Guardar Todo</button>
        </div>

        <div class="card-ds p-6 space-y-6">
          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-building" style="color:#1a6b4c;margin-right:6px"></i> Datos del Negocio</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label for="cfg-nombre" class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-building" style="margin-right:6px;color:#1a6b4c"></i> Nombre del Negocio</label><input type="text" id="cfg-nombre" class="input-ds w-full" value="${cfg.nombre}"></div>
              <div><label for="cfg-telefono" class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-telephone" style="margin-right:6px;color:#1a6b4c"></i> Tel\u00e9fono</label><input type="text" id="cfg-telefono" class="input-ds w-full" value="${cfg.telefono}"></div>
              <div><label for="cfg-direccion" class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-geo-alt" style="margin-right:6px;color:#1a6b4c"></i> Direcci\u00f3n</label><input type="text" id="cfg-direccion" class="input-ds w-full" value="${cfg.direccion}"></div>
              <div><label for="cfg-email" class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-envelope" style="margin-right:6px;color:#1a6b4c"></i> Email</label><input type="email" id="cfg-email" class="input-ds w-full" value="${cfg.email}"></div>
            </div>
          </div>

          <hr style="border:0;border-top:1px solid #E5E7EB">

          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-clock" style="color:#1a6b4c;margin-right:6px"></i> Horarios</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label for="cfg-apertura" class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-sunrise" style="margin-right:6px;color:#1a6b4c"></i> Hora Apertura</label><input type="time" id="cfg-apertura" class="input-ds w-full" value="${cfg.apertura}"></div>
              <div><label for="cfg-cierre" class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-sunset" style="margin-right:6px;color:#1a6b4c"></i> Hora Cierre</label><input type="time" id="cfg-cierre" class="input-ds w-full" value="${cfg.cierre}"></div>
              <div><label for="cfg-duracion" class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-hourglass" style="margin-right:6px;color:#1a6b4c"></i> Duraci\u00f3n Cita (min)</label><input type="number" id="cfg-duracion" class="input-ds w-full" value="${cfg.duracion}"></div>
              <div><label for="cfg-intervalo" class="block text-sm font-medium mb-1.5" style="color:#374151"><i class="bi bi-arrows-expand" style="margin-right:6px;color:#1a6b4c"></i> Intervalo (min)</label><input type="number" id="cfg-intervalo" class="input-ds w-full" value="${cfg.intervalo}"></div>
            </div>
          </div>

          <hr style="border:0;border-top:1px solid #E5E7EB">

          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-printer" style="color:#1a6b4c;margin-right:6px"></i> Impresión y QR</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label for="cfg-ancho" class="block text-sm font-medium mb-1.5" style="color:#374151">Ancho del ticket térmico</label>
                <select id="cfg-ancho" class="input-ds w-full">
                  <option value="80" ${cfg.anchoMm === '58' ? '' : 'selected'}>80 mm</option>
                  <option value="58" ${cfg.anchoMm === '58' ? 'selected' : ''}>58 mm</option>
                </select>
              </div>
              <div>
                <label for="cfg-qr-horas" class="block text-sm font-medium mb-1.5" style="color:#374151">Vigencia del QR (horas)</label>
                <input type="number" id="cfg-qr-horas" class="input-ds w-full" min="1" value="${cfg.qrHoras}">
              </div>
            </div>
          </div>

          <hr style="border:0;border-top:1px solid #E5E7EB">

          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-palette" style="color:#1a6b4c;margin-right:6px"></i> Apariencia</h3>
            <div class="flex flex-wrap gap-2">
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.cambiarTema('light')">Claro</button>
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.cambiarTema('dark')">Oscuro</button>
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.cambiarTema('emerald')">Esmeralda</button>
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.cambiarTema('autumn')">Oto\u00f1o</button>
            </div>
          </div>

          <hr style="border:0;border-top:1px solid #E5E7EB">

          <div>
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-database" style="color:#1a6b4c;margin-right:6px"></i> Datos</h3>
            <div class="flex flex-wrap gap-2">
              <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.exportarDatos()"><i class="bi bi-download" style="margin-right:4px"></i> Exportar Backup</button>
              <button class="btn-ds btn-ds-ghost" onclick="window.BackupManager.abrirImportar()"><i class="bi bi-upload" style="margin-right:4px"></i> Importar Backup</button>
              <button class="btn-ds btn-ds-danger" onclick="window.mod_configuracion.confirmarLimpiar()"><i class="bi bi-trash" style="margin-right:4px"></i> Limpiar Datos</button>
              <button class="btn-ds btn-ds-ghost" id="btn-recargar-demo" onclick="window.mod_configuracion.recargarDemo()"><i class="bi bi-arrow-repeat" style="margin-right:4px"></i> Recargar Datos Demo</button>
            </div>
          </div>
        </div>

        <div class="text-center text-xs" style="color:#9CA3AF">AHA Citas v1.0.0</div>
      </div>`;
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
      for (const t of ['citas', 'clientes', 'servicios', 'profesionales', 'notificaciones', 'historial']) {
        try { await db[t].clear(); } catch {}
      }
      // Eliminar el gate seed_done (no insertar duplicados) para que seedDemoData() re-siembre
      await db.configuracion.where('clave').equals('seed_done').delete();
      mostrarToast('bi-arrow-repeat', 'Cargando datos demo...', '', 'alert-info');
      if (typeof appRouter !== 'undefined' && appRouter.seedDemoData) {
        await appRouter.seedDemoData();
        mostrarToast('bi-check-circle', 'Datos demo recargados', '32 citas, 10 clientes, 10 servicios, 3 profesionales', 'alert-success');
      }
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
    confirmarPersonalizado('Limpiar todos los datos', 'Esta acci\u00f3n eliminar\u00e1 TODAS las citas, clientes, servicios, profesionales y notificaciones. No podr\u00e1s recuperarlos a menos que tengas un backup.', 'danger', async function() {
      const pasos = ["Eliminando citas...", "Eliminando clientes...", "Eliminando servicios...", "Eliminando profesionales...", "Eliminando notificaciones...", "Eliminando historial...", "Reiniciando configuraci\u00f3n..."];
      for (const paso of pasos) {
        mostrarToast('bi-trash', paso, '', 'alert-warning', 800);
        await new Promise(r => setTimeout(r, 200));
      }
      for (const t of ['citas', 'clientes', 'servicios', 'profesionales', 'notificaciones', 'historial', 'configuracion']) {
        try { await db[t].clear(); } catch {}
      }
      await db.configuracion.put({ clave: 'seed_done', valor: 'false' });
      mostrarToast('bi-check-circle', 'Datos eliminados', '', 'alert-success');
      document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'configuracion' }));
    }, 'Limpiar todo');
  }
};
