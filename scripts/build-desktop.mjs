#!/usr/bin/env node
// scripts/build-desktop.mjs — Copia la app a desktop/ui (staging para Tauri)
// Excluye los binarios de IA (ONNX/ORT/pdf): el módulo de IA se retira y
// esos archivos suman ~130 MB al instalador.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'desktop', 'ui');

const FILES_TOP = ['index.html', 'project.config.js'];
const DIRS_TOP = ['core', 'modules', 'admin', 'assets'];

// Rutas que nunca viajan al escritorio
const EXCLUIR = [
  path.join('assets', 'models'),
  path.join('assets', 'js', 'libs', 'ort.min.js'),
  path.join('assets', 'js', 'libs', 'ort-wasm-simd-threaded.mjs'),
  path.join('assets', 'js', 'libs', 'ort-wasm-simd-threaded.wasm'),
  path.join('assets', 'js', 'libs', 'flexsearch.js'),
  path.join('assets', 'js', 'libs', 'pdf.min.js'),
  path.join('assets', 'js', 'libs', 'pdf.worker.min.js')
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

// Tauri sirve la UI desde su propio origen: se necesita el bridge registrado
const checks = {
  index: fs.existsSync(path.join(OUT, 'index.html')),
  config: fs.existsSync(path.join(OUT, 'project.config.js')),
  core: fs.existsSync(path.join(OUT, 'core', 'app.js')),
  data: fs.existsSync(path.join(OUT, 'core', 'data', 'db.js')),
  modules: fs.existsSync(path.join(OUT, 'modules', 'citas.js'))
};
const fail = Object.entries(checks).filter(([, ok]) => !ok);
if (fail.length) {
  console.error('ERROR build-desktop: faltan archivos:', fail.map(([k]) => k).join(', '));
  process.exit(1);
}

console.log('build-desktop OK → desktop/ui');
