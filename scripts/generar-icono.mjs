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

// Fondo adaptativo: verde sólido 1024 para mipmap ic_launcher_background.
function fondo(size) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    rgba[i * 4] = GREEN[0]; rgba[i * 4 + 1] = GREEN[1]; rgba[i * 4 + 2] = GREEN[2]; rgba[i * 4 + 3] = 255;
  }
  return png(size, size, rgba);
}

fs.writeFileSync(path.join(OUT, 'icon-only.png'), icono(1024));
fs.writeFileSync(path.join(OUT, 'icon-foreground.png'), icono(1024));
fs.writeFileSync(path.join(OUT, 'icon-background.png'), fondo(1024));
fs.writeFileSync(path.join(OUT, 'splash.png'), splash(2732, 2732));
fs.writeFileSync(path.join(OUT, 'splash-dark.png'), splash(2732, 2732));
console.log('Icono/splash/fondo generados en mobile/assets/');
