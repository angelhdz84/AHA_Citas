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

// El módulo de IA se retiró: sus binarios (148 MB) no viajan al APK
const EXCLUIR = [
  path.join('assets', 'models'),
  path.join('assets', 'js', 'libs', 'ort.min.js'),
  path.join('assets', 'js', 'libs', 'ort-wasm-simd-threaded.mjs'),
  path.join('assets', 'js', 'libs', 'ort-wasm-simd-threaded.wasm'),
  path.join('assets', 'js', 'libs', 'flexsearch.js')
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const f of FILES_TOP) {
  fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
}
for (const d of DIRS_TOP) {
  fs.cpSync(path.join(ROOT, d), path.join(OUT, d), {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(ROOT, src);
      return !EXCLUIR.some((ex) => rel === ex);
    }
  });
}

if (PROD) {
  fs.writeFileSync(path.join(OUT, 'aha-prod.js'), 'window.AHA_DISABLE_DEMO_SEED = true;\n');
  const indexPath = path.join(OUT, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');
  const marker = '<script src="project.config.js"></script>';
  if (!html.includes(marker)) {
    console.error('ERROR build-web: marker project.config.js no encontrado en mobile/www/index.html');
    process.exit(1);
  }
  if (!html.includes('aha-prod.js')) {
    html = html.replace(marker, marker + '\n<script src="aha-prod.js"></script>');
    fs.writeFileSync(indexPath, html);
  }
  if (!html.includes('aha-prod.js')) {
    console.error('ERROR build-web: no se pudo inyectar aha-prod.js en mobile/www/index.html');
    process.exit(1);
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
