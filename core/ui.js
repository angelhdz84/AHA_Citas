function mostrarToast(icono, titulo, mensaje = '', tipo = 'alert-info', duracion = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) {
    const div = document.createElement('div');
    div.id = 'toast-container';
    div.className = 'toast toast-top toast-end z-50';
    document.body.appendChild(div);
  }
  const toast = document.createElement('div');
  toast.className = `alert ${tipo} shadow-lg animate__animated animate__fadeInRight flex items-center gap-2`;
  toast.innerHTML = `<i class="bi ${icono}"></i><div><strong>${titulo}</strong>${mensaje ? '<br><span class="text-sm">' + mensaje + '</span>' : ''}</div>`;
  document.getElementById('toast-container').appendChild(toast);
  setTimeout(() => {
    toast.classList.remove('animate__fadeInRight');
    toast.classList.add('animate__fadeOutRight');
    setTimeout(() => toast.remove(), 500);
  }, duracion);
}

function mostrarToastDeshacer(icono, titulo, mensaje, tipo, duracion, onDeshacer) {
  const container = document.getElementById('toast-container');
  if (!container) {
    const div = document.createElement('div');
    div.id = 'toast-container';
    div.className = 'toast toast-top toast-end z-50';
    document.body.appendChild(div);
  }
  const toast = document.createElement('div');
  toast.className = `alert ${tipo || 'alert-info'} shadow-lg animate__animated animate__fadeInRight flex items-center gap-2`;
  const undoHtml = typeof onDeshacer === 'function' ? '<button class="toast-undo-btn" onclick="this._doUndo()">Deshacer</button>' : '';
  toast.innerHTML = `<i class="bi ${icono}"></i><div class="flex-1"><strong>${titulo}</strong>${mensaje ? '<br><span class="text-sm">' + mensaje + '</span>' : ''}</div>${undoHtml}`;
  if (typeof onDeshacer === 'function') {
    const btn = toast.querySelector('.toast-undo-btn');
    if (btn) { btn._doUndo = () => { onDeshacer(); toast.remove(); }; }
  }
  document.getElementById('toast-container').appendChild(toast);
  const dur = duracion || 5000;
  setTimeout(() => {
    if (!toast.parentNode) return;
    toast.classList.remove('animate__fadeInRight');
    toast.classList.add('animate__fadeOutRight');
    setTimeout(() => toast.remove(), 500);
  }, dur);
}

function mostrarModal(id) {
  document.getElementById(id)?.showModal();
}

function cerrarModal(id) {
  document.getElementById(id)?.close();
}

function formatearFecha(fecha) {
  return new Date(fecha).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatearHora(hora) {
  if (!hora) return '';
  const [h, m] = hora.split(':');
  return `${h}:${m}`;
}

function formatearMoneda(cantidad) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(cantidad || 0);
}

function hoy() {
  return new Date().toISOString().split('T')[0];
}

function ahora() {
  return new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function generarId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function agruparPor(array, key) {
  return array.reduce((acc, item) => {
    (acc[item[key]] = acc[item[key]] || []).push(item);
    return acc;
  }, {});
}

function avatarHtml(nombre, avatar, size) {
  const s = size || 44;
  if (avatar) {
    return `<img src="${avatar}" alt="${nombre || ''}" class="avatar-img" style="width:${s}px;height:${s}px">`;
  }
  const inicial = (nombre || '?')[0].toUpperCase();
  return `<div class="avatar-placeholder" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.4)}px">${inicial}</div>`;
}

function diasSemana() {
  return ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
}

function mostrarErrorCampo(inputId, errorId, mensaje) {
  const input = document.getElementById(inputId);
  const error = document.getElementById(errorId);
  if (input) input.classList.add('input-error');
  if (error) { error.textContent = mensaje; error.style.display = 'block'; }
}

function limpiarErrores(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.querySelectorAll('.field-error').forEach(e => e.style.display = 'none');
  container.querySelectorAll('.input-error').forEach(e => e.classList.remove('input-error'));
}

function cargarBtn(btnId, cargando) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  if (cargando) {
    btn._origHtml = btn.innerHTML;
    btn.innerHTML = '<i class="bi bi-arrow-repeat animate-spin"></i> Guardando...';
    btn.disabled = true;
    btn.style.opacity = '0.8';
    btn.style.pointerEvents = 'none';
  } else {
    btn.innerHTML = btn._origHtml || btn.innerHTML;
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.pointerEvents = '';
  }
}

function confirmarPersonalizado(titulo, mensaje, tipo, onConfirm, textoBoton) {
  const modal = document.getElementById('modal-confirmar');
  if (!modal) return;
  document.getElementById('confirm-titulo').textContent = titulo;
  document.getElementById('confirm-mensaje').textContent = mensaje;
  const icono = document.getElementById('confirm-icon');
  const iconWrap = document.getElementById('confirm-icon-wrap');
  const btn = document.getElementById('btn-confirmar-accion');
  if (tipo === 'danger') {
    icono.className = 'bi bi-exclamation-triangle-fill';
    icono.style.color = '#EF4444';
    iconWrap.style.background = 'rgba(239,68,68,0.1)';
    btn.style.background = '#EF4444';
  } else {
    icono.className = 'bi bi-info-circle-fill';
    icono.style.color = '#F59E0B';
    iconWrap.style.background = 'rgba(245,158,11,0.1)';
    btn.style.background = '#F59E0B';
  }
  btn.style.color = '#fff';
  btn.textContent = textoBoton || (tipo === 'danger' ? 'Eliminar' : 'Confirmar');
  window.__confirmCallback = function() {
    if (typeof onConfirm === 'function') onConfirm();
    modal.close();
    window.__confirmCallback = null;
  };
  modal.showModal();
}
