window.BackupManager = {
  EXTENSION: '.ahabackup',

  /**
   * Exporta todas las tablas + avatares a un ZIP descargable
   * @returns {Blob} ZIP ready for download
   */
  async exportarBackup() {
    const zip = new JSZip();

    // 1. Exportar datos de Dexie
    const datos = {};
    const tablas = PROJECT_CONFIG.db.tables;
    for (const t of tablas) {
      try { datos[t] = await db[t].toArray(); } catch { datos[t] = []; }
    }
    zip.file('data.json', JSON.stringify(datos, null, 2));

    // 2. Metadata
    zip.file('metadata.json', JSON.stringify({
      version: PROJECT_CONFIG.version,
      exportedAt: new Date().toISOString(),
      appName: PROJECT_CONFIG.nombre,
      totalTables: tablas.length,
      totalRecords: Object.values(datos).reduce((s, arr) => s + arr.length, 0)
    }, null, 2));

    // 3. Avatars: buscar rutas en clientes y profesionales
    const rutasAvatar = new Set();
    (datos.clientes || []).forEach(c => { if (c.avatar) rutasAvatar.add(c.avatar); });
    (datos.profesionales || []).forEach(p => { if (p.avatar) rutasAvatar.add(p.avatar); });

    // 4. Leer cada avatar y agregarlo al ZIP
    const avatarsDir = 'assets/avatars/';
    for (const ruta of rutasAvatar) {
      try {
        const parts = ruta.split('/');
        const filename = parts[parts.length - 1];
        const resp = await fetch(ruta);
        if (!resp.ok) continue;
        const buffer = await resp.arrayBuffer();
        zip.file(avatarsDir + filename, buffer, { binary: true });
      } catch (e) {
        console.warn('No se pudo leer avatar:', ruta, e);
      }
    }

    const blob = await zip.generateAsync({ type: 'blob' });
    if (window.AHA_AUDIT) {
      await window.AHA_AUDIT._registrarSeguro({
        accion: 'backup.exportar',
        entidad: 'backup',
        detalle: { tablas: tablas.length, registros: Object.values(datos).reduce((s, arr) => s + arr.length, 0) }
      });
    }
    return blob;
  },

  /**
   * Lee un archivo como ArrayBuffer (File desde input o Neutralino)
   */
  async leerArchivo(source) {
    if (source instanceof ArrayBuffer) return source;
    if (source instanceof Blob || source instanceof File) {
      return source.arrayBuffer();
    }
    throw new Error('Tipo de fuente no soportado para leer archivo');
  },

  /**
   * Importa un backup .ahabackup
   * @param {File|ArrayBuffer} source - archivo .ahabackup
   * @returns {Promise<{ok:boolean, mensaje:string}>}
   */
  async importarBackup(source) {
    const buffer = await this.leerArchivo(source);
    const zip = await JSZip.loadAsync(buffer);

    // Validar estructura mínima
    if (!zip.files['data.json']) {
      return { ok: false, mensaje: 'El archivo no contiene data.json. ¿Es un backup válido?' };
    }
    if (!zip.files['metadata.json']) {
      return { ok: false, mensaje: 'Falta metadata.json. El archivo está corrupto o no es un backup de AHA Citas.' };
    }

    // Leer metadata
    const metadataStr = await zip.files['metadata.json'].async('string');
    const metadata = JSON.parse(metadataStr);
    if (!metadata.version) {
      return { ok: false, mensaje: 'metadata.json inválido' };
    }

    // Leer datos
    const dataStr = await zip.files['data.json'].async('string');
    const datos = JSON.parse(dataStr);

    // Validar que tenga al menos las tablas clásicas esperadas.
    // Tablas nuevas (pagos, empleados, caja_dias, auditoria...) pueden faltar
    // en respaldos antiguos: se conservan los datos actuales en ese caso.
    const tablasEsperadas = PROJECT_CONFIG.db.tables;
    const tablasObligatorias = ['clientes', 'citas', 'servicios', 'profesionales', 'configuracion'];
    for (const t of tablasObligatorias) {
      if (!Array.isArray(datos[t])) {
        return { ok: false, mensaje: `Falta la tabla "${t}" en el backup` };
      }
    }
    for (const t of tablasEsperadas) {
      if (!Array.isArray(datos[t])) datos[t] = null;
    }

    // Confirmar reemplazo mediante callback (patrón existente en el código)
    const totalRegistros = tablasEsperadas.reduce((s, t) => s + (Array.isArray(datos[t]) ? datos[t].length : 0), 0);
    const self = this;
    confirmarPersonalizado(
      'Importar datos',
      `Se reemplazarán TODOS los datos actuales con ${totalRegistros} registros del backup.\n\n` +
      `Clientes: ${datos.clientes.length} · Citas: ${datos.citas.length} · ` +
      `Servicios: ${datos.servicios.length} · Profesionales: ${datos.profesionales.length}\n\n` +
      `Esta acción no se puede deshacer. ¿Continuar?`,
      'danger',
      async function() {
        mostrarToast('bi-upload', 'Importando...', 'Reemplazando datos', 'alert-info');
        try {
          await self._ejecutarImportacion(zip, datos, tablasEsperadas);
          mostrarToast('bi-check-circle', 'Importación completada',
            `${totalRegistros} registros importados correctamente`, 'alert-success');
          document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'configuracion' }));
        } catch (e) {
          console.error('Error en importación:', e);
          mostrarToast('bi-exclamation-triangle', 'Error', 'No se pudo completar la importación', 'alert-error');
        }
      },
      'Importar'
    );

    return { ok: true, mensaje: 'Procesando...' };
  },

  /**
   * Ejecuta la importación de datos (llamado tras confirmación del usuario)
   * @param {JSZip} zip - Archivo ZIP cargado
   * @param {Object} datos - Datos parseados de data.json
   * @param {string[]} tablasEsperadas - Lista de nombres de tablas
   */
  async _ejecutarImportacion(zip, datos, tablasEsperadas) {
    const importadas = tablasEsperadas.filter((t) => Array.isArray(datos[t]));
    const totalImportados = importadas.reduce((s, t) => s + datos[t].length, 0);

    await window.AHA_AUDIT.sinAuto(async () => {
      // Reemplazar datos tabla por tabla (solo tablas presentes en el respaldo)
      for (const t of importadas) {
        try { await db[t].clear(); } catch {}
        if (datos[t].length > 0) {
          await db[t].bulkAdd(datos[t]);
        }
      }

      // Restaurar avatars desde el ZIP (Object URLs para file://)
      const avatarFiles = Object.keys(zip.files).filter(
        name => name.startsWith('assets/avatars/') && !name.endsWith('/')
      );
      for (const avatarPath of avatarFiles) {
        try {
          const blob = await zip.files[avatarPath].async('blob');
          const url = URL.createObjectURL(blob);
          const filename = avatarPath.split('/').pop();

          // Actualizar clientes que usan este avatar
          const rutaOriginal = 'assets/avatars/' + filename;
          const clientesConAvatar = (datos.clientes || []).filter(c => c.avatar === rutaOriginal);
          for (const c of clientesConAvatar) {
            await db.clientes.update(c.id, { avatar: url });
          }
          // También profesionales
          const profsConAvatar = (datos.profesionales || []).filter(p => p.avatar === rutaOriginal);
          for (const p of profsConAvatar) {
            await db.profesionales.update(p.id, { avatar: url });
          }
        } catch (e) {
          console.warn('No se pudo restaurar avatar:', avatarPath, e);
        }
      }
    });

    await window.AHA_AUDIT._registrarSeguro({
      accion: 'backup.importar',
      entidad: 'backup',
      detalle: { tablas: importadas, registros: totalImportados }
    });
  },

  /**
   * Abre el diálogo nativo de archivo (file://)
   */
  async abrirImportar() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ahabackup,.zip';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const result = await this.importarBackup(file);
      if (!result.ok && result.mensaje) {
        mostrarToast('bi-exclamation-triangle', 'Error', result.mensaje, 'alert-error');
      }
      // Si result.ok === true, confirmarPersonalizado maneja la importación
    };
    input.click();
  }
};
