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
