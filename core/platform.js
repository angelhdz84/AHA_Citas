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
 * native → share sheet (WhatsApp/Drive/guardar/imprimir). AbortError = usuario canceló → true (no-op).
 *          Si el share no está disponible/falla → false (NO caer a <a download>: el WebView lo ignora).
 * web   → Blob download clásico.
 * @returns {Promise<boolean>} true si se manejó (aunque el usuario cancele)
 */
async function exportarArchivo(blob, nombre, mime) {
  if (esNativo()) {
    try {
      return await _shareArchivo(blob, nombre, mime);
    } catch (e) {
      if (e && e.name === 'AbortError') return true; // usuario canceló el share
      console.warn('Share no disponible en APK:', e);
      return false;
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

/**
 * Comparte el pase de cita (imagen PNG + mensaje con código y vencimiento).
 * Orden: bridge nativo Android → Web Share API con archivos → descarga + portapapeles.
 * @returns {Promise<'nativo'|'compartido'|'cancelado'|'descargado_texto'|'descargado'|'no_disponible'>}
 */
async function compartirPaseArchivo(texto, dataUrl, nombre) {
  if (esNativo() && window.AHA_NATIVE && typeof window.AHA_NATIVE.compartirPase === 'function') {
    try {
      if (window.AHA_NATIVE.compartirPase(texto, dataUrl, nombre)) return 'nativo';
    } catch (e) {
      console.warn('Share nativo falló:', e);
    }
  }

  let blob;
  try {
    blob = window.AHA_QR.dataUrlABlob(dataUrl);
  } catch (e) {
    console.warn('No se pudo preparar el PNG del pase:', e);
    return 'no_disponible';
  }
  const file = _blobAFile(blob, nombre || 'pase-cita.png', 'image/png');
  let puedeArchivo = false;
  if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    try { puedeArchivo = !!navigator.canShare({ files: [file] }); } catch (e) { puedeArchivo = false; }
  }
  if (puedeArchivo) {
    try {
      await navigator.share({ files: [file], title: 'Pase de cita', text: texto });
      return 'compartido';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelado';
      console.warn('Web Share falló:', e);
    }
  }

  if (esNativo()) return 'no_disponible';

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre || 'pase-cita.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  let copiado = false;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try { await navigator.clipboard.writeText(texto); copiado = true; } catch (e) { /* sin portapapeles */ }
  }
  return copiado ? 'descargado_texto' : 'descargado';
}
