#!/usr/bin/env node
// scripts/generar-icono.mjs — Genera iconos y splash con paleta Ciruela & Cobre.
// Icono: "Calendario + destello" (calendario crema, check cobre, destello oro).
// Salidas: mobile/assets, mipmaps y splash Android, desktop/src-tauri/icons/icon.ico,
// y SVG canónico en assets/img/icono-calendario.svg. Cero dependencias nativas.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MOBILE_ASSETS = path.join(ROOT, 'mobile', 'assets');
const RES = path.join(ROOT, 'mobile', 'android', 'app', 'src', 'main', 'res');
const ICO = path.join(ROOT, 'desktop', 'src-tauri', 'icons', 'icon.ico');
const SVG_OUT = path.join(ROOT, 'assets', 'img', 'icono-calendario.svg');
fs.mkdirSync(MOBILE_ASSETS, { recursive: true });
fs.mkdirSync(path.dirname(ICO), { recursive: true });
fs.mkdirSync(path.dirname(SVG_OUT), { recursive: true });

// Paleta Ciruela & Cobre
const C = {
  plum: [0x6A, 0x2C, 0x55],
  plumDark: [0x48, 0x1C, 0x3B],
  plumDeep: [0x2B, 0x15, 0x25],
  cream: [0xFF, 0xF7, 0xFA],
  band: [0xF1, 0xDF, 0xEA],
  copper: [0xA6, 0x55, 0x28],
  gold: [0xE9, 0xB6, 0x5B],
};

// ---------- utilidades PNG ----------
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
    raw[y * (stride + 1)] = 0; // filtro none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- geometría del arte (espacio 64×64) ----------
const starPoly = [
  [53, 6], [54.9, 11.1], [60, 13], [54.9, 14.9],
  [53, 20], [51.1, 14.9], [46, 13], [51.1, 11.1],
];

function insidePoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function distSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const len2 = vx * vx + vy * vy;
  let t = len2 ? (wx * vx + wy * vy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const dx = px - (ax + vx * t), dy = py - (ay + vy * t);
  return Math.hypot(dx, dy);
}

// Rectángulo redondeado en rango inclusivo; devuelve true dentro.
function inRoundRect(px, py, x0, y0, x1, y1, r) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2, hh = (y1 - y0) / 2;
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r <= 0;
}

// Color del arte (sin fondo) en coordenadas 64×64; null = transparente.
// Orden de capas: cuerpo + banda → anillas → check cobre → destello oro.
function artAt(x, y) {
  let col = null;
  // Cuerpo del calendario + banda superior
  if (inRoundRect(x, y, 12, 17, 50, 50, 7)) {
    col = y <= 25 ? C.band : C.cream;
  }
  // Anillas
  if (inRoundRect(x, y, 21, 12, 25, 20, 2)) col = C.cream;
  if (inRoundRect(x, y, 37, 12, 41, 20, 2)) col = C.cream;
  // Check cobre (segmentos con extremos redondos, grosor 4 → radio 2)
  if (x >= 19.5 && x <= 39.5 && y >= 25.5 && y <= 41.5) {
    const d = Math.min(
      distSeg(x, y, 22, 34, 27, 39),
      distSeg(x, y, 27, 39, 37, 28)
    );
    if (d <= 2) col = C.copper;
  }
  // Destello oro (arriba a la derecha) por encima del calendario
  if (x >= 45.5 && x <= 60.5 && y >= 5.5 && y <= 20.5 && insidePoly(x, y, starPoly)) col = C.gold;
  return col;
}

function lerp(a, b, t) { return a + (b - a) * t; }
function bgColor(x, y) {
  const t = Math.max(0, Math.min(1, (x + y) / 128));
  return [
    Math.round(lerp(C.plum[0], C.plumDark[0], t)),
    Math.round(lerp(C.plum[1], C.plumDark[1], t)),
    Math.round(lerp(C.plum[2], C.plumDark[2], t)),
  ];
}

// Render base 1024 con supersampling 2×2. mode: full | round | foreground | background
function renderIcon(size, mode) {
  const out = Buffer.alloc(size * size * 4);
  const sub = mode === 'full' || mode === 'round' ? 2 : 2;
  const artScale = mode === 'round' ? 0.86 : 1;
  const fgWindow = 108 / 1.0135; // ventana en espacio 64 para foreground adaptativo
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const fx = (px + (sx + 0.5) / sub) / size;
          const fy = (py + (sy + 0.5) / sub) / size;
          let x64 = fx * 64, y64 = fy * 64;
          if (mode === 'foreground') {
            x64 = 36 + (fx - 0.5) * fgWindow;
            y64 = 28 + (fy - 0.5) * fgWindow;
          } else if (mode === 'round') {
            x64 = 32 + (x64 - 32) / artScale;
            y64 = 32 + (y64 - 32) / artScale;
          }
          let col = null;
          if (mode === 'full' || mode === 'round') {
            let mask = true;
            if (mode === 'full') mask = inRoundRect(x64, y64, 0, 0, 64, 64, 14);
            else mask = Math.hypot(x64 - 32, y64 - 32) <= 32;
            if (mask) {
              col = artAt(x64, y64) || bgColor(x64, y64);
            }
          } else if (mode === 'background') {
            col = bgColor(x64, y64);
          } else if (mode === 'foreground') {
            col = artAt(x64, y64);
          }
          if (col) {
            r += col[0]; g += col[1]; b += col[2]; a += 255;
          }
        }
      }
      const n = sub * sub;
      const idx = (py * size + px) * 4;
      if (a === 0) {
        out[idx] = 0; out[idx + 1] = 0; out[idx + 2] = 0; out[idx + 3] = 0;
      } else {
        // Promedio premultiplicado → despremultiplicar para RGBA recto
        const cov = a / (255 * n);
        out[idx] = Math.round(r / (n * cov));
        out[idx + 1] = Math.round(g / (n * cov));
        out[idx + 2] = Math.round(b / (n * cov));
        out[idx + 3] = Math.round(a / n);
      }
    }
  }
  return out;
}

// Redimensionado por caja (promedio premultiplicado) para calidad en tamaños pequeños.
function resize(src, sw, sh, dw, dh) {
  const dst = Buffer.alloc(dw * dh * 4);
  const sxScale = sw / dw, syScale = sh / dh;
  for (let dy = 0; dy < dh; dy++) {
    const y0 = dy * syScale, y1 = (dy + 1) * syScale;
    const iy0 = Math.floor(y0), iy1 = Math.min(sh, Math.ceil(y1));
    for (let dx = 0; dx < dw; dx++) {
      const x0 = dx * sxScale, x1 = (dx + 1) * sxScale;
      const ix0 = Math.floor(x0), ix1 = Math.min(sw, Math.ceil(x1));
      let sr = 0, sg = 0, sb = 0, sa = 0, wsum = 0;
      for (let y = iy0; y < iy1; y++) {
        const wy = Math.min(y + 1, y1) - Math.max(y, y0);
        if (wy <= 0) continue;
        for (let x = ix0; x < ix1; x++) {
          const wx = Math.min(x + 1, x1) - Math.max(x, x0);
          if (wx <= 0) continue;
          const w = wx * wy;
          const i = (y * sw + x) * 4;
          const a = src[i + 3] / 255;
          sr += src[i] * a * w; sg += src[i + 1] * a * w; sb += src[i + 2] * a * w;
          sa += src[i + 3] * w; wsum += w;
        }
      }
      const o = (dy * dw + dx) * 4;
      if (sa === 0 || wsum === 0) {
        dst[o] = dst[o + 1] = dst[o + 2] = dst[o + 3] = 0;
      } else {
        const aw = sa / wsum; // alpha 0..255
        const af = aw / 255;
        dst[o] = Math.round(sr / (wsum * af));
        dst[o + 1] = Math.round(sg / (wsum * af));
        dst[o + 2] = Math.round(sb / (wsum * af));
        dst[o + 3] = Math.round(aw);
      }
    }
  }
  return dst;
}

// ---------- iconos base 1024 ----------
const icon1024 = renderIcon(1024, 'full');
const round1024 = renderIcon(1024, 'round');
const fg1024 = renderIcon(1024, 'foreground');
const bg1024 = renderIcon(1024, 'background');

// ---------- composición de splash ----------
function splashBg(t) {
  if (t <= 0.5) {
    const k = t / 0.5;
    return [lerp(C.plum[0], 0x43, k), lerp(C.plum[1], 0x20, k), lerp(C.plum[2], 0x3A, k)];
  }
  const k = (t - 0.5) / 0.5;
  return [lerp(0x43, C.plumDeep[0], k), lerp(0x20, C.plumDeep[1], k), lerp(0x3A, C.plumDeep[2], k)];
}

function composeSplash(w, h, iconScaled) {
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ty = y / h;
    for (let x = 0; x < w; x++) {
      const t = Math.max(0, Math.min(1, 0.55 * (x / w) + 0.45 * ty));
      const col = splashBg(t);
      const i = (y * w + x) * 4;
      rgba[i] = Math.round(col[0]); rgba[i + 1] = Math.round(col[1]); rgba[i + 2] = Math.round(col[2]); rgba[i + 3] = 255;
    }
  }
  const isz = iconScaled.size;
  const ox = Math.round((w - isz) / 2), oy = Math.round((h - isz) / 2);
  const src = iconScaled.data;
  for (let y = 0; y < isz; y++) {
    const dy = oy + y;
    if (dy < 0 || dy >= h) continue;
    for (let x = 0; x < isz; x++) {
      const dx = ox + x;
      if (dx < 0 || dx >= w) continue;
      const s = (y * isz + x) * 4;
      const a = src[s + 3] / 255;
      if (a <= 0) continue;
      const d = (dy * w + dx) * 4;
      rgba[d] = Math.round(src[s] * a + rgba[d] * (1 - a));
      rgba[d + 1] = Math.round(src[s + 1] * a + rgba[d + 1] * (1 - a));
      rgba[d + 2] = Math.round(src[s + 2] * a + rgba[d + 2] * (1 - a));
      rgba[d + 3] = 255;
    }
  }
  return png(w, h, rgba);
}

function splashPng(w, h) {
  const isz = Math.max(32, Math.round(Math.min(w, h) * 0.38));
  const iconScaled = { size: isz, data: resize(icon1024, 1024, 1024, isz, isz) };
  return composeSplash(w, h, iconScaled);
}

// ---------- ICO multirresolución (BMP DIB para ≤128, PNG para 256) ----------
function bmpDibEntry(rgba, size) {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // XOR + AND
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16);
  const xorSize = size * size * 4;
  const andRow = Math.ceil(size / 32) * 4;
  const andSize = andRow * size;
  header.writeUInt32LE(xorSize + andSize, 20);
  const xor = Buffer.alloc(xorSize);
  for (let y = 0; y < size; y++) {
    const sy = size - 1 - y;
    for (let x = 0; x < size; x++) {
      const s = (sy * size + x) * 4;
      const d = (y * size + x) * 4;
      xor[d] = rgba[s + 2];     // B
      xor[d + 1] = rgba[s + 1]; // G
      xor[d + 2] = rgba[s];     // R
      xor[d + 3] = rgba[s + 3]; // A
    }
  }
  const andMask = Buffer.alloc(andSize, 0); // alpha decide; máscara 1bpp en cero
  return Buffer.concat([header, xor, andMask]);
}

function buildIco() {
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const images = sizes.map((s) => {
    const rgba = resize(icon1024, 1024, 1024, s, s);
    return { size: s, data: s >= 256 ? png(s, s, rgba) : bmpDibEntry(rgba, s) };
  });
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach((img, idx) => {
    const o = 6 + idx * 16;
    head[o] = img.size >= 256 ? 0 : img.size;
    head[o + 1] = img.size >= 256 ? 0 : img.size;
    head[o + 2] = 0;
    head[o + 3] = 0;
    head.writeUInt16LE(1, o + 4);
    head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(img.data.length, o + 8);
    head.writeUInt32LE(offset, o + 12);
    offset += img.data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

// ---------- SVG canónico ----------
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="AHA Citas: calendario con destello">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6A2C55"/>
      <stop offset="1" stop-color="#481C3B"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="14" fill="url(#bg)"/>
  <rect x="12" y="17" width="38" height="33" rx="7" fill="#FFF7FA"/>
  <path d="M12 24a7 7 0 0 1 7-7h24a7 7 0 0 1 7 7v2H12z" fill="#F1DFEA"/>
  <rect x="21" y="12" width="4" height="8" rx="2" fill="#FFF7FA"/>
  <rect x="37" y="12" width="4" height="8" rx="2" fill="#FFF7FA"/>
  <path d="M22 34l5 5 10-11" fill="none" stroke="#A65528" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M53 6l1.9 5.1L60 13l-5.1 1.9L53 20l-1.9-5.1L46 13l5.1-1.9z" fill="#E9B65B"/>
</svg>
`;

// ---------- escritura de todos los recursos ----------
fs.writeFileSync(SVG_OUT, svg);

// Capacitor mobile/assets
fs.writeFileSync(path.join(MOBILE_ASSETS, 'icon-only.png'), png(1024, 1024, icon1024));
fs.writeFileSync(path.join(MOBILE_ASSETS, 'icon-foreground.png'), png(1024, 1024, fg1024));
fs.writeFileSync(path.join(MOBILE_ASSETS, 'icon-background.png'), png(1024, 1024, bg1024));
const splashLarge = splashPng(2732, 2732);
fs.writeFileSync(path.join(MOBILE_ASSETS, 'splash.png'), splashLarge);
fs.writeFileSync(path.join(MOBILE_ASSETS, 'splash-dark.png'), splashLarge);

// Android mipmaps legacy (por densidad)
const mipmaps = {
  'mipmap-ldpi': 36, 'mipmap-mdpi': 48, 'mipmap-hdpi': 72,
  'mipmap-xhdpi': 96, 'mipmap-xxhdpi': 144, 'mipmap-xxxhdpi': 192,
};
for (const [dir, size] of Object.entries(mipmaps)) {
  const d = path.join(RES, dir);
  if (!fs.existsSync(d)) continue;
  fs.writeFileSync(path.join(d, 'ic_launcher.png'), png(size, size, resize(icon1024, 1024, 1024, size, size)));
  fs.writeFileSync(path.join(d, 'ic_launcher_round.png'), png(size, size, resize(round1024, 1024, 1024, size, size)));
  fs.writeFileSync(path.join(d, 'ic_launcher_background.png'), png(size, size, resize(bg1024, 1024, 1024, size, size)));
  fs.writeFileSync(path.join(d, 'ic_launcher_foreground.png'), png(size, size, resize(fg1024, 1024, 1024, size, size)));
}

// Splash Android por densidad/orientación
const splashSets = {
  'drawable-port-ldpi': [240, 320],
  'drawable-port-mdpi': [320, 480],
  'drawable-port-hdpi': [480, 800],
  'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600],
  'drawable-port-xxxhdpi': [1280, 1920],
  'drawable-port-night-ldpi': [240, 320],
  'drawable-port-night-mdpi': [320, 480],
  'drawable-port-night-hdpi': [480, 800],
  'drawable-port-night-xhdpi': [720, 1280],
  'drawable-port-night-xxhdpi': [960, 1600],
  'drawable-port-night-xxxhdpi': [1280, 1920],
  'drawable-land-ldpi': [320, 240],
  'drawable-land-mdpi': [480, 320],
  'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960],
  'drawable-land-xxxhdpi': [1920, 1280],
  'drawable-land-night-ldpi': [320, 240],
  'drawable-land-night-mdpi': [480, 320],
  'drawable-land-night-hdpi': [800, 480],
  'drawable-land-night-xhdpi': [1280, 720],
  'drawable-land-night-xxhdpi': [1600, 960],
  'drawable-land-night-xxxhdpi': [1920, 1280],
  'drawable': [320, 480],
  'drawable-night': [320, 480],
};
const splashCache = new Map();
for (const [dir, [w, h]] of Object.entries(splashSets)) {
  const d = path.join(RES, dir);
  if (!fs.existsSync(d)) continue;
  const key = w + 'x' + h;
  if (!splashCache.has(key)) splashCache.set(key, splashPng(w, h));
  fs.writeFileSync(path.join(d, 'splash.png'), splashCache.get(key));
}

// Escritorio Tauri (icon.ico multirresolución)
fs.writeFileSync(ICO, buildIco());

console.log('Icono y splash Ciruela & Cobre generados:');
console.log(' - mobile/assets/ (icon-only, icon-foreground, icon-background, splash)');
console.log(' - Android mipmaps legacy y splash por densidad');
console.log(' - desktop/src-tauri/icons/icon.ico');
console.log(' - assets/img/icono-calendario.svg');
