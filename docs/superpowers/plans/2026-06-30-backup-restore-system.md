# Backup & Restore (.ahabackup) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar un sistema de backup/restore con formato ZIP `.ahabackup` que preserve datos + multimedia (avatares), más exportación de reportes (PDF/Excel) con avatares embebidos.

**Architecture:** Un solo archivo ZIP con extensión `.ahabackup` que contiene `data.json` (todas las tablas Dexie), `metadata.json` (info de versión), y `assets/avatars/` (fotos JPEG originales). La librería JSZip (~95KB) se vendorea localmente y funciona en file:// protocol. El Import reemplaza datos existentes. Los reportes PDF/Excel embeben avatares como rutas absolutas o base64 según el contexto de renderizado.

**Tech Stack:** JSZip v3.10 (vendored), Dexie 4.0, Neutralino.js APIs (para fase posterior), Base64 encoding (para Excel export)

**User decisions:**
- Formato: `.ahabackup` (ZIP)
- Iconos de categoría: viajan automáticamente en `data.json` (configuracion.categoria_iconos)
- Reportes PDF/Excel: deben embeder avatares de clientes
- Import: Reemplazar datos existentes (no fusionar)

---

## File Structure

| Archivo | Acción | Responsabilidad |
|---------|--------|-----------------|
| `assets/js/libs/jszip.min.js` | 🆕 Crear | Librería JSZip para crear/leer ZIP en memoria |
| `core/backup.js` | 🆕 Crear | `window.BackupManager` — exportar, importar, helpers |
| `modules/configuracion.js` | 🔧 Modificar | Botón Importar, reemplazar export por ZIP |
| `modules/reportes.js` | 🔧 Modificar | Embeber avatares en PDF y Excel |
| `index.html` | 🔧 Modificar | Añadir script JSZip |

---

### Task 1: Vendorizar JSZip + añadir a index.html

**Files:**
- Create: `assets/js/libs/jszip.min.js`
- Modify: `index.html`

- [ ] **Step 1: Descargar JSZip**

Run:
```powershell
$url = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"
$dest = "D:\REPOSITORIOS GitHUB\AHA_Citas\assets\js\libs\jszip.min.js"
Invoke-WebRequest -Uri $url -OutFile $dest
Write-Host "Downloaded JSZip to $dest" -ForegroundColor Green
```

Verify file size is ~95KB:
```powershell
(Get-Item $dest).Length / 1KB
```

- [ ] **Step 2: Registrar en index.html**

Añadir `<script src="assets/js/libs/jszip.min.js"></script>` justo después de chart.js y antes de `project.config.js`:

Edit `index.html`:
```
Old:   <script src="assets/js/libs/chart.js"></script>
       <script src="project.config.js"></script>

New:   <script src="assets/js/libs/chart.js"></script>
       <script src="assets/js/libs/jszip.min.js"></script>
       <script src="project.config.js"></script>
```

- [ ] **Step 3: Verificar que JSZip carga**

```powershell
node -e "eval(require('fs').readFileSync('assets/js/libs/jszip.min.js','utf8').match(/function/)?.[0]||'null'); console.log('JSZip loaded');"
```

---

### Task 2: Crear core/backup.js

**Files:**
- Create: `core/backup.js`

Este archivo expone un objeto global `window.BackupManager` con toda la lógica de exportación e importación.

- [ ] **Step 1: Escribir estructura base**

Crear `core/backup.js`:

```javascript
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
        // Extraer nombre de archivo de la ruta
        const parts = ruta.split('/');
        const filename = parts[parts.length - 1];
        // En file://, fetch sobre ruta relativa funciona
        const resp = await fetch(ruta);
        if (!resp.ok) continue;
        const buffer = await resp.arrayBuffer();
        zip.file(avatarsDir + filename, buffer, { binary: true });
      } catch (e) {
        console.warn('No se pudo leer avatar:', ruta, e);
      }
    }

    return zip.generateAsync({ type: 'blob' });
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

    // Validar que tenga al menos las tablas esperadas
    const tablasEsperadas = PROJECT_CONFIG.db.tables;
    for (const t of tablasEsperadas) {
      if (!Array.isArray(datos[t])) {
        return { ok: false, mensaje: `Falta la tabla "${t}" en el backup` };
      }
    }

    // Confirmar reemplazo mediante callback (patrón existente en el código)
    const totalRegistros = tablasEsperadas.reduce((s, t) => s + datos[t].length, 0);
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
    // Reemplazar datos tabla por tabla
    for (const t of tablasEsperadas) {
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
        const clientesConAvatar = datos.clientes.filter(c => c.avatar === rutaOriginal);
        for (const c of clientesConAvatar) {
          await db.clientes.update(c.id, { avatar: url });
        }
        // También profesionales
        const profsConAvatar = datos.profesionales.filter(p => p.avatar === rutaOriginal);
        for (const p of profsConAvatar) {
          await db.profesionales.update(p.id, { avatar: url });
        }
      } catch (e) {
        console.warn('No se pudo restaurar avatar:', avatarPath, e);
      }
    }

    // Resetear IA Jutia si existe
    if (window.iaJutia) {
      try {
        await window.iaJutia.init();
        await window.iaJutia.indexarTodo();
      } catch {}
    }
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
```

- [ ] **Step 2: Registrar en index.html**

Añadir `<script src="core/backup.js"></script>` después de `core/command-palette.js` y antes de alpine.js:

```html
<script src="core/command-palette.js"></script>
<script src="core/backup.js"></script>
<script src="assets/js/libs/alpine.js"></script>
```

---

### Task 3: Modificar Configuración — exportar como ZIP + botón Importar

**Files:**
- Modify: `modules/configuracion.js`

- [ ] **Step 1: Reemplazar `exportarDatos()` con versión ZIP**

Reemplazar el método actual `exportarDatos()` (líneas 115-128) que hace JSON plano:

```javascript
async exportarDatos() {
    mostrarToast('bi-archive', 'Generando backup...', 'Comprimiendo datos y multimedia', 'alert-info');
    try {
      const blob = await BackupManager.exportarBackup();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aha-citas-backup-${hoy()}${BackupManager.EXTENSION}`;
      a.click();
      URL.revokeObjectURL(url);
      mostrarToast('bi-download', 'Backup exportado', `aha-citas-backup-${hoy()}.ahabackup`, 'alert-success');
    } catch (e) {
      console.error('Error exportando backup:', e);
      mostrarToast('bi-exclamation-triangle', 'Error', 'No se pudo generar el backup', 'alert-error');
    }
  },
```

- [ ] **Step 2: Añadir botón Importar en el template**

Buscar la sección de "Datos" en el template (alrededor de línea 58-64) y añadir el botón Importar:

```
Old: <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.exportarDatos()"><i class="bi bi-download" style="margin-right:4px"></i> Exportar Datos</button>
     <button class="btn-ds btn-ds-danger" onclick="window.mod_configuracion.confirmarLimpiar()"><i class="bi bi-trash" style="margin-right:4px"></i> Limpiar Datos</button>

New: <button class="btn-ds btn-ds-ghost" onclick="window.mod_configuracion.exportarDatos()"><i class="bi bi-download" style="margin-right:4px"></i> Exportar Backup</button>
     <button class="btn-ds btn-ds-ghost" onclick="window.BackupManager.abrirImportar()"><i class="bi bi-upload" style="margin-right:4px"></i> Importar Backup</button>
     <button class="btn-ds btn-ds-danger" onclick="window.mod_configuracion.confirmarLimpiar()"><i class="bi bi-trash" style="margin-right:4px"></i> Limpiar Datos</button>
```

Colocar el botón Importar entre Exportar y Limpiar.

- [ ] **Step 3: Verificar sintaxis**

```powershell
node -e "new Function(require('fs').readFileSync('modules/configuracion.js','utf8')); console.log('OK')"
node -e "new Function(require('fs').readFileSync('core/backup.js','utf8')); console.log('OK')"
```

---

### Task 4: Embeber avatares en exportación PDF

**Files:**
- Modify: `modules/reportes.js`

Actualmente `exportarPDF()` (línea 328) abre una ventana de impresión con HTML. Las rutas relativas de avatar (`assets/avatars/maria.jpg`) se resuelven correctamente desde la ventana hija porque heredan el origen del opener en file:// protocol.

- [ ] **Step 1: Añadir columna Avatar a la tabla PDF**

En la función `exportarPDF()`, modificar el encabezado y las filas para incluir avatar:

En el `<thead>`:
```html
<tr><th style="width:28px;text-align:center">No.</th><th style="width:32px"></th><th>Cliente</th><th>Servicio</th><th>Profesional</th><th>Fecha</th><th>Hora</th><th>Estado</th><th>Monto</th></tr>
```

Añadir columna vacía de 32px para el avatar entre No. y Cliente. En las filas:
```javascript
// Reemplazar línea del nombre de cliente por:
`<td style="padding:4px 7px">
  <div style="display:flex;align-items:center;gap:6px">
    ${c.clienteAvatar
      ? `<img src="${c.clienteAvatar}" alt="" style="width:24px;height:24px;border-radius:50%;object-fit:cover">`
      : `<div style="width:24px;height:24px;border-radius:50%;background:rgba(26,107,76,0.12);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#1a6b4c">${(c.clienteNombre || '?')[0]}</div>`
    }
    <span>${c.clienteNombre || '—'}</span>
  </div>
</td>`
```

Nota: Las rutas relativas en la ventana de impresión heredan el origen → en file:// protocol, `c.clienteAvatar` (como `assets/avatars/maria.jpg`) se resuelve correctamente.

- [ ] **Step 2: Verificar sintaxis**

```powershell
node -e "new Function(require('fs').readFileSync('modules/reportes.js','utf8')); console.log('OK')"
```

---

### Task 5: Embeber avatares en exportación Excel

**Files:**
- Modify: `modules/reportes.js`

El Excel export es HTML (aplication/vnd.ms-excel). Como es un Blob descargado, las rutas relativas NO resuelven. Necesitamos convertir avatares a base64 e incrustarlos como Data URIs.

- [ ] **Step 1: Añadir helper para convertir avatar a base64**

En `window.mod_reportes`, añadir un método helper:

```javascript
/**
 * Convierte una ruta de avatar a base64 Data URI para embeber en Excel
 * Si falla, retorna null
 */
async _avatarToDataUri(ruta) {
  if (!ruta) return null;
  try {
    const resp = await fetch(ruta);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  } catch { return null; }
}
```

- [ ] **Step 2: Modificar `exportarExcel()` para incluir avatares base64**

En `_getExportData()` (o en `exportarExcel()` directamente), tras obtener los datos, procesar los avatares:

```javascript
// Dentro de exportarExcel(), después de obtener rows:
for (const row of rows) {
  if (row.clienteAvatar) {
    row._avatarDataUri = await this._avatarToDataUri(row.clienteAvatar);
  }
}
```

Modificar la generación de filas HTML para incluir el avatar:

```javascript
const bodyRows = rows.map(async (c, i) => {
  let avatarHtml = '';
  if (c._avatarDataUri) {
    avatarHtml = `<img src="${c._avatarDataUri}" style="width:24px;height:24px;border-radius:50%;vertical-align:middle;margin-right:6px">`;
  } else {
    const inicial = (c.clienteNombre || '?')[0];
    avatarHtml = `<span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:rgba(26,107,76,0.12);font-size:10px;font-weight:700;color:#1a6b4c;margin-right:6px;vertical-align:middle">${inicial}</span>`;
  }
  return [
    i + 1,
    avatarHtml + (c.clienteNombre || ''),
    c.servicioNombre || '—',
    c.profesionalNombre || '—',
    c.fecha || '—',
    c.hora || '—',
    c.estado || '—',
    c.monto != null ? '$' + Number(c.monto).toFixed(2) : '—'
  ];
});
```

> **Nota:** `bodyRows` pasa a ser un array de Promesas → usar `await Promise.all(bodyRows)`.

- [ ] **Step 3: Verificar sintaxis**

```powershell
node -e "new Function(require('fs').readFileSync('modules/reportes.js','utf8')); console.log('OK')"
```

---

### Task 6: Probar ciclo completo

- [ ] **Step 1: Probar exportación backup**

```
1. Abrir app en Chrome
2. Ir a Configuración
3. Click "Exportar Backup"
4. Verificar que descarga .ahabackup
5. Abrir con 7zip (opcional) para verificar estructura:
   - data.json
   - metadata.json
   - assets/avatars/*.jpg
```

- [ ] **Step 2: Probar importación backup**

```
1. En la misma app, click "Importar Backup"
2. Seleccionar el .ahabackup descargado
3. Confirmar reemplazo en el modal
4. Verificar toast de éxito
5. Navegar a Dashboard → verificar que datos cargan
6. Navegar a Clientes → verificar que avatares se muestran
```

- [ ] **Step 3: Probar importación con datos corruptos**

```
1. Crear un archivo .zip vacío
2. Intentar importar → debe mostrar error "Falta data.json"
3. Crear un .zip con solo data.json pero sin metadata.json
4. Intentar importar → debe mostrar error "Falta metadata.json"
```

- [ ] **Step 4: Probar PDF con avatar**

```
1. Ir a Reportes
2. Click PDF
3. Verificar que la ventana de impresión muestra:
   - Columna avatar (imagen circular pequeña o inicial)
   - Datos correctos
```

- [ ] **Step 5: Probar Excel con avatar**

```
1. Ir a Reportes
2. Click Excel
3. Abrir el .xls descargado
4. Verificar que los avatares se ven como imágenes o placeholders
```

- [ ] **Step 6: Verificar consola sin errores**

```
1. Recargar app
2. No debe haber errores de JavaScript en la consola
3. JSZip debe estar disponible (typeof JSZip !== 'undefined')
```

---

## Especificaciones Técnicas

### Formato .ahabackup (ZIP)
```
📦 aha-citas-backup-2026-06-30.ahabackup
 ├── 📄 data.json           → { clientes: [...], citas: [...], ... }
 ├── 📄 metadata.json       → { version, exportedAt, appName, ... }
 └── 📁 assets/avatars/     → maria.jpg, juan.jpg, ana.jpg, ...
```

### Límites y Edge Cases

| Caso | Comportamiento |
|------|---------------|
| Backup sin clientes con avatar | ZIP sin carpeta assets/avatars/ |
| Avatar ruta rota (archivo no existe) | Se ignora silenciosamente, continúa sin ese avatar |
| Importar backup de versión anterior | `metadata.version` se usa para compatibilidad futura |
| Import cancelado por usuario | No se modifica nada, retorna ok=false |
| ZIP inválido (no es ZIP) | JSZip.loadAsync lanza error → catch → toast de error |
| clientes.avatar = Object URL (de import previo) | Se incluye en el backup como fetch sobre la Object URL |
| Múltiples clientes mismo avatar | Se incluye una sola vez (Set) |

### Integración Neutralino.js (posterior)

Cuando migres a Neutralino .exe:

```javascript
// Export
const path = await Neutralino.os.showSaveDialog('Guardar backup', {
  filters: [{ name: 'AHA Backup', extensions: ['ahabackup'] }]
});
const buffer = await zip.generateAsync({ type: 'arraybuffer' });
await Neutralino.filesystem.writeBinaryFile(path, buffer);

// Import  
const path = await Neutralino.os.showOpenDialog('Seleccionar backup', {
  filters: [{ name: 'AHA Backup', extensions: ['ahabackup'] }]
});
const buffer = await Neutralino.filesystem.readBinaryFile(path);
await BackupManager.importarBackup(buffer);
```

Además, en Neutralino los avatars se escriben al sistema de archivos real y se actualizan las rutas en Dexie, en lugar de Object URLs volátiles.

---

## Resumen de Cambios por Archivo

| Archivo | Líneas | Cambio |
|---------|--------|--------|
| `assets/js/libs/jszip.min.js` | ~1 (min) | Nuevo archivo vendored |
| `index.html` | +2 | Script tags para JSZip + backup.js |
| `core/backup.js` | ~180 | Nuevo — BackupManager completo |
| `modules/configuracion.js` | ~15 | Exportar → ZIP, añadir botón Importar |
| `modules/reportes.js` | ~40 | Avatares en PDF y Excel |
