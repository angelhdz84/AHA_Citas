#!/usr/bin/env node
// scripts/dev-server.mjs — Servidor de desarrollo con SQLite real.
// Sirve la app y expone /dev-sql usando el SQLite nativo de Node 24.
// Uso: node scripts/dev-server.mjs   → http://localhost:8899
// La base vive en _dev/aha_citas.db (persistente, ignorada por git).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUERTO = Number(process.env.AHA_PORT || 8899);
const DIR_DATOS = path.join(ROOT, '_dev');
const ARCHIVO_DB = path.join(DIR_DATOS, 'aha_citas.db');

fs.mkdirSync(DIR_DATOS, { recursive: true });
const sqlite = new DatabaseSync(ARCHIVO_DB);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm'
};

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let datos = '';
    req.on('data', (c) => { datos += c; });
    req.on('end', () => resolve(datos));
    req.on('error', reject);
  });
}

async function manejarSql(req, res) {
  try {
    const cuerpo = JSON.parse((await leerCuerpo(req)) || '{}');
    const params = (cuerpo.params || []).map((v) => (v === undefined ? null : v));

    if (cuerpo.kind === 'open') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, archivo: ARCHIVO_DB }));
      return;
    }

    if (cuerpo.kind === 'execMultiple') {
      for (const sql of cuerpo.lista || []) sqlite.exec(sql);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (cuerpo.kind === 'query') {
      const filas = sqlite.prepare(cuerpo.sql).all(...params);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ rows: filas }));
      return;
    }

    const r = sqlite.prepare(cuerpo.sql).run(...params);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ changes: Number(r.changes || 0) }));
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: String(e && e.message ? e.message : e) }));
  }
}

function servirArchivo(req, res) {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = url === '/' ? 'index.html' : url.replace(/^\/+/, '');
  const destino = path.join(ROOT, rel);

  if (!destino.startsWith(ROOT)) {
    res.writeHead(403).end('Prohibido');
    return;
  }
  if (!fs.existsSync(destino) || fs.statSync(destino).isDirectory()) {
    res.writeHead(404).end('No encontrado: ' + rel);
    return;
  }

  const ext = path.extname(destino).toLowerCase();
  let contenido = fs.readFileSync(destino);

  // Marca de desarrollo: activa el driver HTTP antes de que arranque la app
  if (rel === 'index.html') {
    const marca = '<script>window.AHA_DEV_SQL = true;</script>';
    contenido = String(contenido).replace('</head>', marca + '\n</head>');
  }

  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(contenido);
}

const servidor = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/dev-sql') {
    manejarSql(req, res);
    return;
  }
  servirArchivo(req, res);
});

servidor.listen(PUERTO, () => {
  console.log(`AHA Citas (dev) → http://localhost:${PUERTO}`);
  console.log(`Base: ${ARCHIVO_DB}`);
  console.log('SQLite: node:sqlite (el mismo motor de Android, sin emulador)');
});
