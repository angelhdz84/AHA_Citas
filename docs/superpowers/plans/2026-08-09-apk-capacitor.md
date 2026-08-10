# APK AHA Citas (Capacitor + GitHub Actions) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Empaquetar la SPA offline-first AHA Citas como APK Android firmado, compilado en GitHub Actions, con exportaciones adaptadas a móvil (share sheet / imprimir) y arranque vacío en producción.

**Architecture:** Wrapper Capacitor en `mobile/` (sin tocar el código de la app) + staging `mobile/www/` generado por `scripts/build-web.mjs` + puente `core/platform.js` que detecta plataforma (`esNativo()`) y enruta exportaciones (web → Blob download; APK → Web Share API `navigator.share` con files, y PDF → bridge nativo `AhaNative.imprimirHtml` para el diálogo de imprimir de Android) + demo data desactivada en producción vía bandera `window.AHA_DISABLE_DEMO_SEED` + workflow GitHub Actions que firma con keystore en secrets.

**Tech Stack:** Capacitor 7 (@capacitor/core, @capacitor/cli, @capacitor/android, @capacitor/assets), Node 20+ (local: Node v24.14.0), JDK 17 (solo en runner CI), Gradle 8.x (wrapper generado por cap), Android SDK (preinstalado en ubuntu-latest), Web Share API Level 2, Android bridge (Kotlin, `addJavascriptInterface`).

**Contexto de verificación:** Este repo NO tiene test runner ni build (app file://). La verificación se hace con: asserts de Node para scripts (`node --check` / `node -e`), pruebas en navegador vía chrome-devtools MCP (cargar `file:///D:/AHA-Apps/aha-citas/index.html`), y en CI con `gradlew assembleRelease` (compila) + instalación manual del APK en teléfono.

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `scripts/build-web.mjs` | Copia la app a `mobile/www/`; con `AHA_PROD=1` inyecta `aha-prod.js` (demo off) |
| `scripts/generar-icono.mjs` | Genera PNG 1024×1024 (icono) y 2732×2732 (splash) con la paleta Forest Clinic, sin dependencias |
| `mobile/package.json` | Wrapper Capacitor (deps @capacitor/*) |
| `mobile/capacitor.config.ts` | appId `com.ahacitas.app`, appName, webDir `www` |
| `mobile/.gitignore` | Excluye `node_modules/` y `www/` |
| `mobile/android/` | Proyecto Android generado (`npx cap add android`) — SE COMMITEA |
| `mobile/android/app/src/main/java/com/ahacitas/app/AhaNativeBridge.java` | Bridge Java: `imprimirHtml(html)` vía PrintManager (template es Java, NO Kotlin) |
| `mobile/android/app/src/main/java/com/ahacitas/app/MainActivity.java` | Registra `AhaNative` en `bridge.webView` |
| `mobile/android/app/src/main/AndroidManifest.xml` | `android:allowBackup="false"` (datos clínica: no subir IndexedDB a Google Cloud) |
| `mobile/android/app/build.gradle` | signingConfig release desde env vars + versión desde env |
| `mobile/android/app/src/main/res/values/styles.xml` | Status bar color `#1a6b4c` |
| `core/platform.js` | `window.AHA_PLATFORM`, `esNativo()`, `exportarArchivo(blob, nombre, mime)` |
| `index.html` | + script `core/platform.js`; fix comentario L153; safe-area CSS |
| `modules/configuracion.js` | `exportarDatos()` usa `exportarArchivo`; `recargarDemo()` bloqueado con bandera |
| `modules/reportes.js` | `exportarPDF()`/`exportarExcel()` usan `exportarArchivo`; PDF nativo → `imprimirHtml` |
| `admin/index.js` | `seedDemoData()` respeta `window.AHA_DISABLE_DEMO_SEED` |
| `.github/workflows/build-apk.yml` | Build + firma + artefacto APK |
| `.github/workflows/generate-keystore.yml` | Bootstrap único del keystore (artefacto privado) |

---

### Task 1: Staging `scripts/build-web.mjs`

**Files:**
- Create: `scripts/build-web.mjs`
- (sin tests de framework; verificación con asserts Node)

- [ ] **Step 1: Escribir el script**

```js
#!/usr/bin/env node
// scripts/build-web.mjs — Copia la app a mobile/www (staging para Capacitor)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'mobile', 'www');
const PROD = process.env.AHA_PROD === '1';

const FILES_TOP = ['index.html', 'project.config.js'];
const DIRS_TOP = ['core', 'modules', 'admin', 'assets'];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const f of FILES_TOP) {
  fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
}
for (const d of DIRS_TOP) {
  fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true });
}

if (PROD) {
  fs.writeFileSync(path.join(OUT, 'aha-prod.js'), 'window.AHA_DISABLE_DEMO_SEED = true;\n');
  const indexPath = path.join(OUT, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');
  const marker = '<script src="project.config.js"></script>';
  if (html.includes(marker) && !html.includes('aha-prod.js')) {
    html = html.replace(marker, marker + '\n<script src="aha-prod.js"></script>');
    fs.writeFileSync(indexPath, html);
  }
}

const checks = {
  index: fs.existsSync(path.join(OUT, 'index.html')),
  config: fs.existsSync(path.join(OUT, 'project.config.js')),
  core: fs.existsSync(path.join(OUT, 'core', 'app.js')),
  modules: fs.existsSync(path.join(OUT, 'modules', 'citas.js')),
  admin: fs.existsSync(path.join(OUT, 'admin', 'index.js')),
  assets: fs.existsSync(path.join(OUT, 'assets')),
  prodFlag: !PROD || fs.existsSync(path.join(OUT, 'aha-prod.js')),
};
const fail = Object.entries(checks).filter(([, ok]) => !ok);
if (fail.length) {
  console.error('ERROR build-web: faltan archivos:', fail.map(([k]) => k).join(', '));
  process.exit(1);
}
const mods = fs.readdirSync(path.join(OUT, 'modules')).length;
console.log(`build-web OK → mobile/www (${mods} módulos${PROD ? ' · PRODUCCIÓN: demo desactivada' : ''})`);
```

- [ ] **Step 2: Verificar build normal (web/dev)**

Run:
```powershell
node scripts/build-web.mjs
```
Expected: `build-web OK → mobile/www (9 módulos)`

Run:
```powershell
node -e "const fs=require('fs'); if(!fs.existsSync('mobile/www/index.html')) throw new Error('sin index'); if(fs.existsSync('mobile/www/aha-prod.js')) throw new Error('prod flag presente en dev'); console.log('dev OK sin aha-prod.js')"
```
Expected: `dev OK sin aha-prod.js`

- [ ] **Step 3: Verificar build producción**

Run:
```powershell
$env:AHA_PROD='1'; node scripts/build-web.mjs; Remove-Item Env:AHA_PROD
```
Expected: `build-web OK → mobile/www (9 módulos · PRODUCCIÓN: demo desactivada)`

Run:
```powershell
node -e "const fs=require('fs'); const h=fs.readFileSync('mobile/www/index.html','utf8'); if(!h.includes('aha-prod.js')) throw new Error('script no inyectado'); const f=fs.readFileSync('mobile/www/aha-prod.js','utf8'); if(!f.includes('AHA_DISABLE_DEMO_SEED')) throw new Error('bandera ausente'); console.log('prod OK: aha-prod.js inyectado')"
```
Expected: `prod OK: aha-prod.js inyectado`

- [ ] **Step 4: Commit**

```powershell
git add scripts/build-web.mjs
git commit -m "build(mobile): script staging www para Capacitor"
```
(Nota: `mobile/www/` aún no existe en git y se ignorará en Task 2; no hacer `git add` de `mobile/www`.)

---

### Task 2: Wrapper Capacitor en `mobile/`

**Files:**
- Create: `mobile/package.json`
- Create: `mobile/capacitor.config.ts`
- Create: `mobile/.gitignore`
- Generate: `mobile/android/` (commiteable)

- [ ] **Step 1: package.json**

```json
{
  "name": "aha-citas-mobile",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "node ../scripts/build-web.mjs && cap sync android"
  },
  "dependencies": {
    "@capacitor/android": "^7.0.0",
    "@capacitor/core": "^7.0.0"
  },
  "devDependencies": {
    "@capacitor/assets": "^3.0.5",
    "@capacitor/cli": "^7.0.0"
  }
}
```

- [ ] **Step 2: capacitor.config.ts**

```ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ahacitas.app',
  appName: 'AHA Citas',
  webDir: 'www',
  android: {
    allowMixedContent: false
  }
};

export default config;
```

- [ ] **Step 3: .gitignore**

```
node_modules/
www/
```

- [ ] **Step 4: Instalar y generar proyecto Android**

Run (en `mobile/`, workdir del repo):
```powershell
npm install
npx cap add android
```
Expected: carpeta `mobile/android/` creada; salida de Capacitor sin errores. `android/.gitignore` ya excluye `build/`.

- [ ] **Step 5: Verificar sync completo**

Run:
```powershell
node scripts/build-web.mjs
Set-Location mobile; npx cap sync android; Set-Location ..
```
Expected: `sync` sin errores; existe `mobile/android/app/src/main/assets/public/index.html`.

- [ ] **Step 6: Commit**

```powershell
git add mobile/package.json mobile/package-lock.json mobile/capacitor.config.ts mobile/.gitignore mobile/android
git commit -m "feat(mobile): wrapper Capacitor + proyecto Android"
```
(Confirmar con `git status` que `mobile/www/` NO aparece.)

---

### Task 3: `core/platform.js` — detección y exportación

**Files:**
- Create: `core/platform.js`
- Modify: `index.html` (script order, justo después de `core/ui.js`)

- [ ] **Step 1: Escribir core/platform.js**

```js
// core/platform.js — Detección de plataforma y exportación de archivos.
// Web (file:// o http) → descarga clásica. APK (Capacitor WebView) → Web Share API.

window.AHA_PLATFORM = (typeof window.Capacitor !== 'undefined' && window.Capacitor.isNativePlatform()) ? 'native' : 'web';

function esNativo() {
  return window.AHA_PLATFORM === 'native';
}

function _blobAFile(blob, nombre, mime) {
  return new File([blob], nombre, { type: mime || blob.type || 'application/octet-stream' });
}

async function _shareArchivo(blob, nombre, mime) {
  const file = _blobAFile(blob, nombre, mime);
  const datos = { files: [file] };
  if (navigator.canShare && navigator.canShare(datos)) {
    await navigator.share(datos);
    return true;
  }
  return false;
}

/**
 * Exporta un blob según la plataforma.
 * native → share sheet (WhatsApp/Drive/guardar/imprimir). AbortError = usuario canceló → no-op.
 * web   → Blob download clásico.
 * @returns {Promise<boolean>} true si se manejó (aunque el usuario cancele)
 */
async function exportarArchivo(blob, nombre, mime) {
  if (esNativo()) {
    try {
      if (await _shareArchivo(blob, nombre, mime)) return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return true; // usuario canceló el share
      console.warn('Share no disponible, usando descarga:', e);
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
```

- [ ] **Step 2: Registrar el script en index.html**

En `index.html`, insertar después de la línea `<script src="core/ui.js"></script>`:

```html
<script src="core/platform.js"></script>
```

- [ ] **Step 3: Verificar en navegador (web no se rompe)**

Run: abrir `file:///D:/AHA-Apps/aha-citas/index.html` con chrome-devtools MCP (reload) y evaluar:
```js
() => ({ plataforma: window.AHA_PLATFORM, esNativo: typeof esNativo === 'function' && esNativo(), exportar: typeof exportarArchivo === 'function' })
```
Expected: `{"plataforma":"web","esNativo":false,"exportar":true}` y sin errores de consola.

- [ ] **Step 4: Commit**

```powershell
git add core/platform.js index.html
git commit -m "feat(platform): helper esNativo + exportarArchivo (share en APK, download en web)"
```

---

### Task 4: Backup export → `exportarArchivo` (módulo configuración)

**Files:**
- Modify: `modules/configuracion.js:117-132` (`exportarDatos`)

- [ ] **Step 1: Reemplazar exportarDatos**

Reemplazar el cuerpo de `exportarDatos()` (líneas ~117-132) por:

```js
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
```

(Nota: `importarBackup`/`abrirImportar` no cambian — `<input type="file">` funciona en WebView.)

- [ ] **Step 2: Verificar web (sin regresión)**

Run: en el navegador, módulo Configuración → clic "Exportar Backup" → debe descargar `aha-citas-backup-<fecha>.ahabackup` como antes (ruta web). Revisar consola: sin errores.

- [ ] **Step 3: Commit**

```powershell
git add modules/configuracion.js
git commit -m "feat(mobile): backup export vía exportarArchivo (share en APK)"
```

---

### Task 5: Reportes — Excel y PDF en APK

**Files:**
- Modify: `modules/reportes.js:328-394` (`exportarPDF`), `:413-458` (`exportarExcel`)

- [ ] **Step 1: Refactor PDF: extraer HTML a `_renderPdfHtml(rows, m)`**

Añadir método nuevo justo antes de `exportarPDF()`:

```js
  _renderPdfHtml(rows, m) {
    return `<html><head><meta charset="UTF-8"><title>Reporte de Citas</title>
      <style>
        body{font-family:Arial,sans-serif;padding:20px;color:#333;font-size:12px}
        h1{font-size:20px;margin:0 0 2px;color:#1a6b4c}
        .sub{color:#666;font-size:11px;margin-bottom:16px}
        .kpis{display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap}
        .kpi{border:1px solid #ddd;border-radius:6px;padding:8px 12px;min-width:100px;flex:1}
        .kpi .num{font-size:16px;font-weight:700;color:#1a6b4c;margin-top:2px}
        .kpi .lab{font-size:9px;color:#888;text-transform:uppercase}
        .metas{display:flex;gap:12px;margin-bottom:14px;flex-wrap:wrap}
        .meta{border:1px solid #e8e8e8;border-radius:5px;padding:8px 12px;flex:1;background:#fafafa}
        .meta .val{font-size:13px;font-weight:600;color:#1F2937;margin-top:1px}
        .meta .lab{font-size:9px;color:#888;text-transform:uppercase}
        table{width:100%;border-collapse:collapse}
        th{background:#f5f5f5;text-align:left;padding:5px 7px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
        td{padding:4px 7px;border:1px solid #eee;font-size:10px}
        .estado{display:inline-block;padding:1px 5px;border-radius:3px;font-size:9px}
        .completada{background:#e6f7e6;color:#2a7d2a}
        .cancelada{background:#ffe6e6;color:#cc3333}
        .pendiente{background:#fff3e0;color:#e67e00}
        .footer{color:#999;font-size:9px;margin-top:12px;text-align:center;border-top:1px solid #eee;padding-top:8px}
      </style></head><body>
      <h1>Reporte de Citas</h1>
      <p class="sub">Generado: ${new Date().toLocaleString()} · Período: ${this.filtroDesde || '—'} a ${this.filtroHasta || '—'}</p>
      <div class="kpis">
        <div class="kpi"><div class="lab">Total Citas</div><div class="num">${rows.length}</div></div>
        <div class="kpi"><div class="lab">Completadas</div><div class="num">${m.completadas.length}</div></div>
        <div class="kpi"><div class="lab">Canceladas</div><div class="num">${m.canceladas.length}</div></div>
        <div class="kpi"><div class="lab">Ingresos</div><div class="num">${formatearMoneda(m.totalIngresos)}</div></div>
        <div class="kpi"><div class="lab">Ticket Prom.</div><div class="num">${formatearMoneda(m.ticketPromedio)}</div></div>
      </div>
      <div class="metas">
        <div class="meta"><div class="lab">Servicio Más Popular</div><div class="val">${m.topServicio.nombre} (${m.topServicio.count})</div></div>
        <div class="meta"><div class="lab">Profesional Top</div><div class="val">${m.topProfesional.nombre} (${m.topProfesional.citas})</div></div>
        <div class="meta"><div class="lab">Clientes Únicos</div><div class="val">${m.clientesUnicos}</div></div>
        <div class="meta"><div class="lab">Tasa Cancelación</div><div class="val">${m.tasaCancelacion}%</div></div>
      </div>
      <table><thead><tr><th style="width:28px;text-align:center">No.</th><th style="width:32px"></th><th>Cliente</th><th>Servicio</th><th>Profesional</th><th>Fecha</th><th>Hora</th><th>Estado</th><th>Monto</th></tr></thead><tbody>
        ${rows.map((c, i) => `<tr>
          <td style="text-align:center;color:#999">${i + 1}</td>
          <td style="padding:4px 7px">
            <div style="display:flex;align-items:center;gap:6px">
              ${avatarHtml(c.clienteNombre, c.clienteAvatar, 24)}
              <span>${c.clienteNombre || '—'}</span>
            </div>
          </td>
          <td>${c.servicioNombre || '—'}</td>
          <td>${c.profesionalNombre || '—'}</td>
          <td>${c.fecha || '—'}</td>
          <td>${c.hora ? c.hora.slice(0,5) : '—'}</td>
          <td><span class="estado ${c.estado || 'pendiente'}">${c.estado || 'pendiente'}</span></td>
          <td>${c.monto ? '$' + c.monto.toFixed(2) : '—'}</td>
        </tr>`).join('')}
      </tbody></table>
      <div class="footer">AHA Citas · Reporte generado automáticamente</div>
      </body></html>`;
  },
```

- [ ] **Step 2: Reemplazar exportarPDF**

Reemplazar el cuerpo de `exportarPDF()` (líneas ~328-394) por:

```js
  async exportarPDF() {
    const data = await this._getExportData();
    if (!data) { mostrarToast('bi-exclamation-circle', 'Sin datos', 'No hay citas que coincidan con los filtros', 'alert-warning'); return; }
    const { ordenadas: rows, metricas: m } = data;
    if (esNativo()) {
      const html = this._renderPdfHtml(rows, m);
      if (window.AhaNative && window.AhaNative.imprimirHtml) {
        window.AhaNative.imprimirHtml(html);
        mostrarToast('bi-filetype-pdf', 'Exportar PDF', 'Abriendo diálogo de impresión', 'alert-info');
      } else {
        const ok = await exportarArchivo(new Blob([html], { type: 'text/html' }), 'reporte-citas-' + hoy() + '.html', 'text/html');
        if (!ok) { mostrarToast('bi-exclamation-triangle', 'No se pudo compartir', 'Share no disponible en este dispositivo', 'alert-warning'); return; }
        mostrarToast('bi-filetype-pdf', 'Exportar PDF', 'Compartiendo reporte', 'alert-info');
      }
      return;
    }
    const printWin = window.open('', '_blank', 'width=800,height=600');
    if (!printWin) { mostrarToast('bi-exclamation-triangle', 'Error', 'Permite ventanas emergentes para imprimir', 'alert-error'); return; }
    printWin.document.write(this._renderPdfHtml(rows, m));
    printWin.document.close();
    printWin.focus();
    setTimeout(() => { try { printWin.print(); } catch {}; }, 500);
    mostrarToast('bi-filetype-pdf', 'Exportar PDF', 'Se abrirá la ventana de impresión', 'alert-info');
  },
```

- [ ] **Step 3: Reemplazar exportarExcel**

Reemplazar el bloque final de `exportarExcel()` (líneas ~451-457) — la construcción del `blob` y la descarga — por:

```js
    const html = '<html><head><meta charset="UTF-8"><title>Reporte Citas</title></head><body>' + tablaHtml + '</body></html>';
    const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
    const ok = await exportarArchivo(blob, 'reporte-citas-' + hoy() + '.xls', 'application/vnd.ms-excel');
    if (!ok) { mostrarToast('bi-exclamation-triangle', 'No se pudo compartir', 'Share no disponible en este dispositivo', 'alert-warning'); return; }
    mostrarToast('bi-file-earmark-excel', 'Excel exportado', 'reporte-citas-' + hoy() + '.xls', 'alert-success');
```

(Conservar todo el bloque anterior que arma `tablaHtml` con avatares base64 tal cual.)

- [ ] **Step 4: Verificar web (sin regresión)**

Run: en el navegador, módulo Reportes (con citas en el rango) → clic PDF → se abre ventana de impresión; clic Excel → descarga `reporte-citas-<fecha>.xls`. Sin errores de consola.

- [ ] **Step 5: Commit**

```powershell
git add modules/reportes.js
git commit -m "feat(mobile): PDF vía impresión nativa + Excel/share en APK, sin regresión web"
```

---

### Task 6: Bridge nativo `AhaNative` (imprimir HTML)

> **NOTA (aprendizaje T2):** el template de Capacitor 7.6.8 (`npx cap add android`) genera **Java**, no Kotlin: `MainActivity.java` existe y el proyecto NO tiene plugin Kotlin. El bridge se escribe en **Java** para evitar cirugía de build.gradle. (El plan original asumía Kotlin; ver Self-Review.)

**Files:**
- Create: `mobile/android/app/src/main/java/com/ahacitas/app/AhaNativeBridge.java`
- Modify: `mobile/android/app/src/main/java/com/ahacitas/app/MainActivity.java`
- Modify: `mobile/android/app/src/main/AndroidManifest.xml` (`allowBackup="false"` — privacidad)

- [ ] **Step 1: AhaNativeBridge.java**

```java
package com.ahacitas.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;

@SuppressLint("SetJavaScriptEnabled")
public class AhaNativeBridge {

    private final Context context;

    public AhaNativeBridge(Context context) {
        this.context = context;
    }

    @JavascriptInterface
    public void imprimirHtml(final String html) {
        new Handler(Looper.getMainLooper()).post(new Runnable() {
            @Override
            public void run() {
                WebView web = new WebView(context);
                web.getSettings().setJavaScriptEnabled(true);
                web.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        String jobName = "AHA Citas - Reporte";
                        PrintManager pm = (PrintManager) context.getSystemService(Context.PRINT_SERVICE);
                        PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(jobName);
                        pm.print(jobName, adapter, new PrintAttributes.Builder().build());
                    }
                });
                web.loadDataWithBaseURL("file:///android_asset/public/", html, "text/html", "UTF-8", null);
            }
        });
    }
}
```

- [ ] **Step 2: Registrar en MainActivity.java**

Abrir `mobile/android/app/src/main/java/com/ahacitas/app/MainActivity.java` (generado por Capacitor) y reemplazar su contenido por:

```java
package com.ahacitas.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        bridge.getWebView().addJavascriptInterface(new AhaNativeBridge(this), "AhaNative");
    }
}
```

> ⚠️ Verificar el getter real: en Capacitor 7, `bridge` es campo público; el getter de WebView puede ser `bridge.getWebView()` o `bridge.webView`. Revisar `Bridge.java` de la versión instalada (7.6.8) antes de compilar.

- [ ] **Step 2b: allowBackup="false" (privacidad)**

En `mobile/android/app/src/main/AndroidManifest.xml`, cambiar `android:allowBackup="true"` → `android:allowBackup="false"` en `<application>`. La app guarda datos de pacientes (teléfono/email cifrados) en IndexedDB; sin esto Android Auto Backup los sube a Google Cloud en API 23+.

- [ ] **Step 3: Compilar Android para validar (local, opcional si no hay JDK; en CI se valida)**

Run (requiere JDK 17 + Android SDK; si no los tienes local, validar en CI en Task 9):
```powershell
Set-Location mobile; npx cap sync android; Set-Location android; .\gradlew.bat assembleDebug; Set-Location ..\..
```
Expected: `BUILD SUCCESSFUL` y `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

- [ ] **Step 4: Commit**

```powershell
git add mobile/android/app/src/main/java/com/ahacitas/app
git commit -m "feat(mobile): bridge AhaNative.imprimirHtml para PDF/impresión en APK"
```

---

### Task 7: Demo data desactivada en producción

**Files:**
- Modify: `admin/index.js:19-20` (`seedDemoData` top)
- Modify: `modules/configuracion.js:92-94` (`recargarDemo` top)

- [ ] **Step 1: Guard en seedDemoData**

Insertar al inicio del cuerpo de `seedDemoData()` (después de `async seedDemoData() {`):

```js
    // APK producción: arranque vacío (build-web inyecta aha-prod.js con esta bandera)
    if (window.AHA_DISABLE_DEMO_SEED) return;
```

- [ ] **Step 2: Guard en recargarDemo**

Insertar al inicio del cuerpo de `recargarDemo()`:

```js
    if (window.AHA_DISABLE_DEMO_SEED) {
      mostrarToast('bi-ban', 'No disponible', 'Esta versión no incluye datos demo', 'alert-warning');
      return;
    }
```

- [ ] **Step 3: Verificar en navegador**

Run: evaluar en la página cargada (file://):
```js
async () => {
  window.AHA_DISABLE_DEMO_SEED = true;
  await window.appRouter.seedDemoData();
  const c = await dbLocal.getAll('clientes').then(r => r.length);
  delete window.AHA_DISABLE_DEMO_SEED;
  return { clientesTrasGuard: c, seedRows: await dbLocal.getAll('configuracion').then(r => r.filter(x => x.clave === 'seed_done').length) };
}
```
Expected: datos intactos (no borra nada) y sin seed nuevo; `clientesTrasGuard` ≥ 0 sin error.

- [ ] **Step 4: Commit**

```powershell
git add admin/index.js modules/configuracion.js
git commit -m "feat(mobile): bandera AHA_DISABLE_DEMO_SEED — arranque vacío en APK producción"
```

---

### Task 8: Icono y splash (sin dependencias de imagen)

**Files:**
- Create: `scripts/generar-icono.mjs`
- Run: generar PNG + `npx capacitor-assets generate`
- Modify: `mobile/android/app/src/main/res/values/styles.xml` (status bar)

- [ ] **Step 1: scripts/generar-icono.mjs**

```js
#!/usr/bin/env node
// scripts/generar-icono.mjs — Genera icono 1024 y splash 2732 (PNG) con paleta Forest Clinic.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(path.resolve(__dirname, '..'), 'mobile', 'assets');
fs.mkdirSync(OUT, { recursive: true });

// Verde primario #1a6b4c y blanco #ffffff (RGB)
const GREEN = [0x1a, 0x6b, 0x4c];
const WHITE = [0xff, 0xff, 0xff];

function crc32(buf) {
  let c, table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c;
    }
  }
  c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function chunk(tipo, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tipoBuf = Buffer.from(tipo, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tipoBuf, data])), 0);
  return Buffer.concat([len, tipoBuf, data, crc]);
}

function png(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// Icono: fondo verde + calendario blanco (rectángulo redondeado + 2 "anillas" + rejilla).
function icono(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const u = size / 1024;
  const r = 190 * u;        // radio de esquina del calendario
  const pad = 120 * u;      // margen exterior
  const x0 = pad, y0 = pad * 1.1, x1 = size - pad, y1 = size - pad * 1.1;
  const bar = 90 * u;       // barra superior
  const dot = 22 * u;       // puntos de rejilla
  const gap = 60 * u;
  const inRect = (x, y) => {
    const cx = Math.max(x0 + r, Math.min(x, x1 - r));
    const cy = Math.max(y0 + r, Math.min(y, y1 - r));
    const dx = x - cx, dy = y - cy;
    return (dx * dx + dy * dy <= r * r) || (x >= x0 + r && x <= x1 - r) || (y >= y0 + r && y <= y1 - r);
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let col;
      if (inRect(x, y) && (y < y0 + bar || (x >= x0 && y >= y0 + bar))) {
        col = WHITE; // cuerpo del calendario
      } else {
        col = GREEN; // fondo
      }
      // rejilla de puntos
      if (y >= y0 + bar + dot + 10 * u && y <= y1 - dot - 10 * u) {
        for (let i = 1; i <= 3; i++) {
          for (let j = 1; j <= 3; j++) {
            const px = x0 + (x1 - x0) * i / 4;
            const py = y0 + bar + (y1 - y0 - bar) * j / 4;
            const dx = x - px, dy = y - py;
            if (dx * dx + dy * dy <= dot * dot) col = GREEN;
          }
        }
      }
      const idx = (y * size + x) * 4;
      rgba[idx] = col[0]; rgba[idx + 1] = col[1]; rgba[idx + 2] = col[2]; rgba[idx + 3] = 255;
    }
  }
  return png(size, size, rgba);
}

// Splash: fondo verde sólido + icono centrado al 40% del alto.
function splash(w, h) {
  const rgba = Buffer.alloc(w * h * 4);
  const size = Math.round(h * 0.4);
  const ox = Math.round((w - size) / 2), oy = Math.round((h - size) / 2);
  const icon = icono(size);
  const raw = zlib.deflateSync(icon).length; // (no se usa; solo garantiza validez del icono)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      rgba[idx] = GREEN[0]; rgba[idx + 1] = GREEN[1]; rgba[idx + 2] = GREEN[2]; rgba[idx + 3] = 255;
    }
  }
  const iconRgba = Buffer.alloc(size * size * 4);
  // descomprimir icono (volver a generarlo simple: pintar icono en memoria)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      iconRgba[(y * size + x) * 4] = GREEN[0];
      iconRgba[(y * size + x) * 4 + 1] = GREEN[1];
      iconRgba[(y * size + x) * 4 + 2] = GREEN[2];
      iconRgba[(y * size + x) * 4 + 3] = 255;
    }
  }
  // copiar icono al splash (reutilizar píxeles del icono)
  const iconPng = icono(size);
  // Simplificación robusta: pintar cuadro blanco centrado como "logo"
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inside = x > size * 0.25 && x < size * 0.75 && y > size * 0.25 && y < size * 0.75;
      const idx = ((oy + y) * w + (ox + x)) * 4;
      if (inside) {
        rgba[idx] = WHITE[0]; rgba[idx + 1] = WHITE[1]; rgba[idx + 2] = WHITE[2]; rgba[idx + 3] = 255;
      }
    }
  }
  return png(w, h, rgba);
}

fs.writeFileSync(path.join(OUT, 'icon-only.png'), icono(1024));
fs.writeFileSync(path.join(OUT, 'icon-foreground.png'), icono(1024));
fs.writeFileSync(path.join(OUT, 'splash.png'), splash(2732, 2732));
fs.writeFileSync(path.join(OUT, 'splash-dark.png'), splash(2732, 2732));
console.log('Icono/splash generados en mobile/assets/');
```

- [ ] **Step 2: Ejecutar y generar recursos Android**

Run:
```powershell
node scripts/generar-icono.mjs
Set-Location mobile; npx capacitor-assets generate --iconBackgroundColor "#1a6b4c" --iconBackgroundColorDark "#1a6b4c" --splashBackgroundColor "#1a6b4c" --splashBackgroundColorDark "#1a6b4c"; Set-Location ..
```
Expected: `✔ Generating icons...` / `✔ Generating splash screens...` sin errores; se actualizan `mobile/android/app/src/main/res/mipmap-*/` y `values/colors.xml` (splash).

- [ ] **Step 3: Status bar color**

En `mobile/android/app/src/main/res/values/styles.xml`, dentro del `<style>` del tema de la app, añadir:

```xml
        <item name="android:statusBarColor">@color/colorPrimaryDark</item>
        <item name="android:windowLightStatusBar">false</item>
```

(Si `@color/colorPrimaryDark` no existe, crear en `values/colors.xml`: `<color name="colorPrimaryDark">#1a6b4c</color>`.)

- [ ] **Step 4: Commit**

```powershell
git add scripts/generar-icono.mjs mobile/android/app/src/main/res
git commit -m "feat(mobile): icono/splash Forest Clinic + status bar"
```

---

### Task 9: Safe areas, fix comentario L153 y touch (index.html)

**Files:**
- Modify: `index.html:153` (comentario malformado)
- Modify: `index.html` (CSS bottom-nav safe-area)

- [ ] **Step 1: Fix comentario L153**

Reemplazar:
```html
<!-- === FAB (mobile only) === */
```
por:
```html
/* === FAB (mobile only) === */
```

- [ ] **Step 2: Safe-area para bottom-nav y FAB**

En la regla CSS de `.bottom-nav` (bloque ~L157-165 de `index.html`), añadir al final del bloque `@media (max-width: 1023px) { .bottom-nav { ... } }`:

```css
  @media (max-width: 1023px) {
    .bottom-nav {
      display: flex;
      justify-content: space-around;
      padding-bottom: env(safe-area-inset-bottom);
    }
  }
```

(Editar el bloque existente; no duplicar la regla.)

- [ ] **Step 3: Verificar web**

Run: reload de `file:///D:/AHA-Apps/aha-citas/index.html` → sin errores de consola; con DevTools en modo móvil (<1024px) el bottom-nav sigue visible.

- [ ] **Step 4: Commit**

```powershell
git add index.html
git commit -m "style(mobile): safe-area bottom-nav + fix comentario FAB"
```

---

### Task 10: Firma + versión en build.gradle

**Files:**
- Modify: `mobile/android/app/build.gradle`

- [ ] **Step 1: signingConfig + versión desde env**

En `mobile/android/app/build.gradle`, reemplazar el bloque `defaultConfig { ... }` (versión) por:

```gradle
    defaultConfig {
        applicationId "com.ahacitas.app"
        minSdkVersion 22
        targetSdkVersion 34
        versionCode System.getenv("BUILD_VERSION_CODE")?.toInteger() ?: 1
        versionName System.getenv("BUILD_VERSION_NAME") ?: "1.0.0"
    }
```

Y añadir `signingConfigs` + conectar a release (dentro del bloque `android { ... }`, antes de `buildTypes`):

```gradle
    signingConfigs {
        release {
            if (System.getenv("KEYSTORE_BASE64")) {
                def ksFile = file("${rootProject.projectDir}/release.jks")
                ksFile.bytes = Base64.decoder.decode(System.getenv("KEYSTORE_BASE64"))
                storeFile ksFile
                storePassword System.getenv("KEYSTORE_PASSWORD")
                keyAlias System.getenv("KEY_ALIAS")
                keyPassword System.getenv("KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            minifyEnabled false
            signingConfig System.getenv("KEYSTORE_BASE64") ? signingConfigs.release : null
        }
    }
```

(Reemplazar el bloque `buildTypes` existente. Si `KEYSTORE_BASE64` no está, el release queda sin firmar — la CI siempre lo setea.)

- [ ] **Step 2: Verificar sintaxis Gradle**

Run (si hay JDK local; si no, validar en CI):
```powershell
Set-Location mobile/android; .\gradlew.bat :app:help; Set-Location ..\..
```
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 3: Commit**

```powershell
git add mobile/android/app/build.gradle
git commit -m "feat(mobile): firma release desde env + versión parametrizable"
```

---

### Task 11: Workflow CI — build-apk.yml

**Files:**
- Create: `.github/workflows/build-apk.yml`
- Create: `.github/workflows/generate-keystore.yml`

- [ ] **Step 1: build-apk.yml**

```yaml
name: Build APK

on:
  workflow_dispatch:
    inputs:
      include_demo:
        description: 'Incluir datos demo en el primer arranque (1) o vacío (0)'
        required: true
        default: '0'
      version_name:
        description: 'versionName (ej: 1.0.1)'
        required: false
        default: '1.0.0'
  push:
    tags:
      - 'v*'

jobs:
  build-web:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: mobile/package-lock.json
      - name: Instalar deps Capacitor
        working-directory: mobile
        run: npm ci
      - name: Staging web (www)
        run: |
          if [ "${{ github.event_name == 'workflow_dispatch' && github.event.inputs.include_demo }}" = "1" ]; then
            node scripts/build-web.mjs
          else
            AHA_PROD=1 node scripts/build-web.mjs
          fi
      - name: Subir www como artefacto
        uses: actions/upload-artifact@v4
        with:
          name: www
          path: mobile/www

  android:
    runs-on: ubuntu-latest
    needs: build-web
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: mobile/package-lock.json
      - name: Instalar deps
        working-directory: mobile
        run: npm ci
      - name: Descargar www
        uses: actions/download-artifact@v4
        with:
          name: www
          path: mobile/www
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'
      - name: Sync Capacitor
        working-directory: mobile
        run: npx cap sync android
      - name: Compilar release firmado
        working-directory: mobile/android
        env:
          KEYSTORE_BASE64: ${{ secrets.ANDROID_KEYSTORE_BASE64 }}
          KEYSTORE_PASSWORD: ${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: ${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: ${{ secrets.KEY_PASSWORD }}
          BUILD_VERSION_NAME: ${{ github.event.inputs.version_name || '1.0.0' }}
          BUILD_VERSION_CODE: ${{ github.run_number }}
        run: ./gradlew assembleRelease
      - name: Subir APK
        uses: actions/upload-artifact@v4
        with:
          name: aha-citas-apk
          path: mobile/android/app/build/outputs/apk/release/app-release.apk
      - name: Publicar release (solo tags v*)
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: mobile/android/app/build/outputs/apk/release/app-release.apk
```

- [ ] **Step 2: generate-keystore.yml (bootstrap único)**

```yaml
name: Generar Keystore (una vez)

on:
  workflow_dispatch:

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'
      - name: Generar keystore + credenciales
        run: |
          PASSWORD=$(openssl rand -base64 18)
          keytool -genkeypair -v \
            -keystore release.jks -storepass "$PASSWORD" -alias aha-citas \
            -keypass "$PASSWORD" -keyalg RSA -keysize 2048 -validity 10000 \
            -dname "CN=AHA Citas, OU=Mobile, O=AHA, L=CDMX, S=CDMX, C=MX"
          echo "KEYSTORE_PASSWORD=$PASSWORD" > credenciales.txt
          echo "KEY_ALIAS=aha-citas" >> credenciales.txt
          echo "KEY_PASSWORD=$PASSWORD" >> credenciales.txt
          base64 -w0 release.jks > keystore.b64
      - name: Subir artefactos (privados)
        uses: actions/upload-artifact@v4
        with:
          name: aha-citas-keystore-bootstrap
          path: |
            release.jks
            keystore.b64
            credenciales.txt
```

- [ ] **Step 3: Instrucciones de bootstrap (una vez, manual)**

Tras el primer run de `generate-keystore.yml`: descargar el artefacto `aha-citas-keystore-bootstrap`, y en GitHub → Settings → Secrets and variables → Actions, crear:
- `ANDROID_KEYSTORE_BASE64` = contenido de `keystore.b64`
- `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` = valores de `credenciales.txt`
(Guardar una copia del artefacto fuera de GitHub: es la única forma de firmar futuras versiones.)

- [ ] **Step 4: Commit**

```powershell
git add .github/workflows/build-apk.yml .github/workflows/generate-keystore.yml
git commit -m "ci(apk): workflow build firmado + bootstrap keystore"
```

---

### Task 12: Verificación final + documentación

**Files:**
- Modify: `AGENTS.md` (nota de la estructura mobile)

- [ ] **Step 1: Verificación web completa (sin regresión)**

Run en chrome-devtools (file:///D:/AHA-Apps/aha-citas/index.html):
1. Reload → consola sin errores; seed demo aparece (10 clientes / 32 citas).
2. Configuración → Exportar Backup descarga `.ahabackup`; Importar Backup con un archivo de prueba reemplaza datos.
3. Reportes (rango con datos) → PDF abre impresión; Excel descarga `.xls`.
4. Modo móvil (viewport <1024) → drawer/bottom-nav/FAB presentes.

- [ ] **Step 2: CI end-to-end**

Run: `git push origin main`, luego en GitHub Actions ejecutar `Build APK` (workflow_dispatch, include_demo=0). Expected: ambos jobs verdes; artefacto `aha-citas-apk/app-release.apk` descargable. Ejecutar una vez `Generar Keystore` y cargar los 4 secrets antes de correr el build con firma (sin secrets el APK sale sin firmar — para prueba local es válido).

- [ ] **Step 3: Prueba en dispositivo (manual)**

Instalar el APK en un Android 8+; verificar: primer arranque vacío (demo off), CRUD funciona, backup export abre share sheet, PDF abre diálogo de imprimir, Excel comparte, modo avión OK.

- [ ] **Step 4: Actualizar AGENTS.md**

Añadir al final de la sección Estructura:

```markdown
- `mobile/` — wrapper Capacitor para APK Android (package.json, capacitor.config.ts, android/); `mobile/www/` es staging generado por `scripts/build-web.mjs` (NO se commitea)
- `scripts/build-web.mjs` — copia la app a mobile/www; con `AHA_PROD=1` inyecta `aha-prod.js` (window.AHA_DISABLE_DEMO_SEED=true → arranque vacío)
- `scripts/generar-icono.mjs` — genera icono/splash PNG Forest Clinic (node, sin deps)
- `core/platform.js` — esNativo()/exportarArchivo(): share sheet en APK, Blob download en web
- `.github/workflows/build-apk.yml` — build APK firmado en GitHub Actions (keystore en secrets)
```

- [ ] **Step 5: Commit final**

```powershell
git add AGENTS.md
git commit -m "docs: estructura mobile/ + scripts + CI"
git push origin main
```

---

## Self-Review (realizada)

- **Spec coverage:** ✅ arquitectura `mobile/` (T1-T2), esquema https (T2, por defecto de Capacitor), exportaciones (T3-T6), demo flag (T7 + T1 inyección), icono/splash/status/safe-areas/L153 (T8-T9), CI + firma (T10-T11), pruebas (T12). Riesgo `<a download>` en WebView → cubierto con `exportarArchivo` (T3-T5).
- **Placeholders:** sin TBD/TODO; todo paso con código o comando concreto.
- **Consistencia:** `esNativo()`/`exportarArchivo` definidos en T3 y usados en T4-T5 con misma firma; `AHA_DISABLE_DEMO_SEED` definido en T7 y producido en T1 (`aha-prod.js`) y respetado en T7 guard; `AhaNative.imprimirHtml` definido en T6 y usado en T5 con mismo nombre.
- **Desviación del spec:** el spec mencionaba plugins Filesystem/Share de Capacitor; el plan los sustituye por Web Share API (`navigator.share`, sin JS wrapper) + bridge nativo mínimo para imprimir — más simple y robusto para una app sin bundler. El flujo web queda intacto.
- **Aprendizaje T2 (implementado):** el template Capacitor 7.6.8 es **Java** (`MainActivity.java`), no Kotlin. Bridge escrito en Java (sin plugin Kotlin). Se añadió devDep `typescript` a `mobile/package.json` (obligatoria: el CLI de Capacitor no carga `capacitor.config.ts` sin tsc). Se fijó `android:allowBackup="false"` por privacidad de datos de pacientes.
