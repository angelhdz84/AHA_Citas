# Diseño: AHA Citas APK (Capacitor + GitHub Actions)

Fecha: 2026-08-09
Estado: Aprobado por el usuario (brainstorming)

## Objetivo

Empaquetar la app **AHA Citas** (SPA 100% offline, file://, sin tooling) como **APK Android** para distribución directa (WhatsApp/correo), manteniendo el repositorio principal intacto y compilando en la nube con GitHub Actions.

## Contexto actual (verificado)

- App offline-first: `index.html` + `core/` + `modules/` + `assets/` + `admin/` + `project.config.js`, sin package.json/build/lint/CI.
- Stack: Alpine 3.14.1, Dexie 4.0.8, CryptoJS AES, Chart.js v4.4.7, FlexSearch v0.6.30, JSZip 3.10.1, Bootstrap Icons, DaisyUI 3.9.4 — todo vendoreado en `assets/`.
- Almacenamiento: IndexedDB (`AHA_Citas_DB`, 7 tablas), seed automático vía flag `seed_done` en `configuracion`.
- Ya es responsive para móvil: drawer + hamburguesa, bottom-nav (<1024px), FAB, tablas con `.hide-mobile`.
- Exportaciones actuales: backup `.ahabackup` (JSZip), Excel (base64), PDF (`window.open('', '_blank')`) — dependen de Blob download / ventana hija.
- Repo en GitHub: `github.com/angelhdz84/AHA_Citas`.
- Entorno local: Node v24.14.0 + npm 11.9.0 disponibles; **sin** Java, Android SDK ni Android Studio.

## Decisiones (consensuadas)

1. **Enfoque**: Capacitor (Ionic) — envoltorio WebView moderno con plugins.
2. **Datos**: 100% locales por dispositivo. Sin backend, sin sync. La app se mantiene offline-first.
3. **Distribución**: APK directa (firmada), no Play Store (al menos por ahora).
4. **Build**: GitHub Actions en la nube (los runners traen Android SDK). No se instala toolchain Android localmente.
5. **Demo data en primer arranque** (default propuesto): demo en builds de desarrollo; **arranque vacío** en el APK de producción (decisión configurable por variable de entorno de build).

## Arquitectura de empaquetado

### Estructura de carpetas (nueva, no toca la app)

```
aha-citas/
├── mobile/                      # Wrapper Capacitor (nuevo, autocontenido)
│   ├── package.json             # @capacitor/core, @capacitor/cli, @capacitor/android
│   ├── package-lock.json
│   ├── capacitor.config.ts      # appId, appName, webDir: 'www', androidScheme: 'https'
│   ├── www/                     # STAGING: copia de la app (generada, no se commitea)
│   └── android/                 # Proyecto Android (generado por cap add android; se commitea)
├── scripts/
│   └── build-web.mjs            # Copia la app a mobile/www (Node, sin dependencias)
└── .github/
    └── workflows/
        └── build-apk.yml        # Build + firma + artefacto APK
```

### Flujo de build

1. `node scripts/build-web.mjs` → copia a `mobile/www/`: `index.html`, `core/`, `modules/`, `assets/`, `admin/`, `project.config.js` (excluye `node_modules`, `mobile/`, `scripts/`, docs, `.git`).
2. `npx cap sync android` (en `mobile/`) → copia `www/` a `android/app/src/main/assets/public/`.
3. `cd mobile/android && ./gradlew assembleRelease` → `app-release.apk` firmado.

### Origen de la app en el WebView

Capacitor Android sirve el contenido desde `https://localhost` (esquema seguro, config `androidScheme`). Consecuencias:

- Desaparecen los problemas `file://` (incluido el error benigno "Unsafe attempt to load URL file://...").
- IndexedDB/localStorage arrancan con **origen limpio** → en primer arranque el seed actual poblaría datos demo. Se controla con la variable de build (ver sección Demo data).
- Las rutas relativas (`assets/fonts/`, avatares) siguen funcionando igual.

### Demo data

- Build web local / desarrollo: seed automático normal (como hoy).
- Build APK de producción: se añade un pequeño hook de build que define `window.AHA_DISABLE_DEMO_SEED = true` (p. ej. vía archivo inyectado en `www/` o `project.config.js` con variable de entorno) y `seedDemoData()` respeta esa bandera: si está presente y no hay datos, arranca vacío.
- No se altera la lógica existente de `seed_done`; la bandera solo se evalúa ANTES de sembrar.

## Capa de exportaciones móviles

El trabajo técnico principal. Hoy: Blob download (backup/Excel) y `window.open('', '_blank')` (PDF) — no funcionan igual en WebView.

### Plugins

- `@capacitor/filesystem` — escribir blobs en `CACHE` (export) y leer/restaurar (import).
- `@capacitor/share` — share sheet (WhatsApp, Drive, correo, imprimir PDF).

### Estrategia

- Detección: `window.Capacitor && window.Capacitor.isNativePlatform()` → `window.AHA_NATIVE = true`.
- **Backup export** (`core/backup.js`): si nativo → blob → Filesystem.writeFile (CACHE) → Share.share; si web → flujo actual (Blob download).
- **Backup import** (`core/backup.js`): en nativo, `<input type="file">` funciona en WebView; los avatares restaurados como Object URLs siguen funcionando. Evaluar Filesystem para leer archivos desde `Documents/` si el picker del WebView no basta.
- **Excel** (reportes): si nativo → escribir/leer blob y compartir (misma ruta que backup).
- **PDF** (reportes): reemplazar `window.open('', '_blank')` en nativo por generación del blob → Share.share (el share sheet permite imprimir/guardar). El flujo web actual se conserva.

### Comunicación web ↔ nativo

Se añade un pequeño helper `core/platform.js` (o se extiende `core/ui.js`) con `esNativo()` y `exportarArchivo(blob, nombre, mime)` que enruta según plataforma. Los módulos llaman al helper; no tocan Capacitor directamente.

## GitHub Actions (build en la nube)

Workflow `.github/workflows/build-apk.yml`:

- **Triggers**: `workflow_dispatch` (manual, con input de versión) y push de tags `v*` / rama `main` (opcional).
- **Jobs**:
  1. `build-web`: checkout → setup-node (20) → `node scripts/build-web.mjs`.
  2. `android`: necesita `build-web` → setup-java (temurin 17) → `npx cap sync android` → `gradle assembleRelease` con firma.
- **Firma**:
  - Keystore generado una vez (`keytool`), subido a GitHub Secrets como base64 (`ANDROID_KEYSTORE_BASE64`) + `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.
  - En el runner: decodificar a archivo temporal → configurar `signingConfigs.release` en `build.gradle` (leyendo de env vars) → el APK sale firmado listo para instalar.
- **Salida**: `actions/upload-artifact` (APK) + opcional release en GitHub Releases con `softprops/action-gh-release`.

### Datos de versión

- `versionName` y `versionCode` desde una variable (input del workflow o `package.json`). Default: `1.0.0` / `1`.

## Marca y pulido móvil

- **Icono**: generar icono 1024×1024 con paleta Forest Clinic (`#1a6b4c`), reemplazando los defaults de Capacitor (`@mdi/...` no aplica; usar `@capacitor/assets` con un PNG fuente).
- **Splash**: fondo `#1a6b4c` + logo, vía `@capacitor/assets` (o configuración nativa en `styles.xml`).
- **Status bar**: color acorde al tema (default claro; valor `#1a6b4c` para emerald/oscuro es decisión menor del plan).
- **Safe areas**: revisar padding de bottom-nav/FAB con `env(safe-area-inset-bottom)`.
- **Touch targets**: verificar ≥44px en acciones de citas/listas (mayormente ya cumplido).
- **Teclado**: confirmar scroll-into-view al enfocar inputs en WebView.
- **Limpieza**: corregir comentario malformado en `index.html` L153 (`<!-- === FAB (mobile only) === */` — abre con `<!--`, cierra con `*/`).

## Pruebas

- **Emulador sin Android Studio**: el runner de CI puede ejecutar `assembleRelease` (compila). Para pruebas funcionales en dispositivo, el usuario instala el APK en su teléfono (Android 8+ recomendado; minSdk default Capacitor = 22).
- Cheat-list funcional en el APK:
  1. Primer arranque (vacío si bandera demo off; con demo si on).
  2. CRUD clientes/citas/servicios/profesionales.
  3. Backup export/import vía share sheet.
  4. Excel y PDF vía share sheet.
  5. Offline total (modo avión): todo funciona.
  6. Drawer/bottom-nav en pantalla de teléfono.

## Riesgos y consideraciones

- **Índices/almacenamiento**: IndexedDB persiste mientras no se desinstale; si un cliente actualiza de versión, el origen `https://localhost` no cambia → datos conservados.
- **`<a download>` en WebView**: no confiar en él; siempre enrutar por Filesystem/Share en nativo.
- **Cifrado**: la clave AES hardcodeada se mantiene igual en el APK (mismo nivel de seguridad que hoy; aceptado).
- **Actualizaciones**: al no haber Play Store, cada versión es un APK nuevo; el usuario lo distribuye manualmente (aceptado).
- **Archivos generados**: `mobile/www/` no se commitea; `mobile/android/` SÍ se commitea (estándar Capacitor) para builds reproducibles desde CI.

## Fuera de alcance (YAGNI)

- Sync/backend (decisión A del brainstorming).
- Play Store, push notifications, autenticación, multi-usuario.
- Neutralino desktop (ya contemplado en AGENTS.md, tarea separada).
- Rediseño UI móvil (la app ya es responsive; solo pulido).

## Archivos afectados / nuevos

| Archivo | Acción |
|---|---|
| `mobile/` (package.json, capacitor.config, android/) | Nuevo (wrapper Capacitor) |
| `scripts/build-web.mjs` | Nuevo (staging www) |
| `.github/workflows/build-apk.yml` | Nuevo (CI) |
| `core/platform.js` (o ext. `core/ui.js`) | Nuevo helper `esNativo()`/`exportarArchivo()` |
| `core/backup.js` | Modificar export/import para nativo |
| `modules/reportes.js` | Modificar Excel/PDF para nativo |
| `admin/index.js` (`seedDemoData`) | Respetar bandera `AHA_DISABLE_DEMO_SEED` |
| `index.html` | Fix comentario L153; meta/splash menores |
| `project.config.js` | (si aplica) leer bandera de demo |
