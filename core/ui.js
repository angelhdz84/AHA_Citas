/* ============================================================
   UI helpers: toasts, modales, formato, avatares.
   Reglas de motion (ver docs/DESIGN.md):
   - una sola curva de salida para la UI (--ease-out)
   - el toast entra desde el borde y se puede interrumpir
   - hover solo con puntero fino; press con :active
   - prefers-reduced-motion desactiva desplazamientos
   ============================================================ */

/* Parámetros de navegación contextual (dashboard → módulo).
   Se consumen una sola vez; en refrescos del mismo módulo no hay nav. */
function consumirNavParams() {
  const nav = window.AHA_NAV || null;
  window.AHA_NAV = null;
  return nav;
}

const TOAST_TIPOS = {
  'alert-success': 'toast-success',
  'alert-error': 'toast-error',
  'alert-warning': 'toast-warning',
  'alert-info': 'toast-info',
  success: 'toast-success',
  error: 'toast-error',
  warning: 'toast-warning',
  info: 'toast-info'
};

function _toastTipo(tipo) {
  return TOAST_TIPOS[tipo] || 'toast-info';
}

function _toastContainer() {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  return container;
}

function _toastHaptic(tipo) {
  if (!window.AHA_NATIVE || !window.AHA_NATIVE.esNativo()) return;
  if (tipo === 'alert-success') window.AHA_NATIVE.hapticOk().catch(() => {});
  else if (tipo === 'alert-error') window.AHA_NATIVE.hapticError().catch(() => {});
}

function _toastIcono(icono) {
  return icono ? `<i class="bi ${icono}"></i>` : '<i class="bi bi-info-circle"></i>';
}

/* Crea el nodo del toast, lo inserta y programa su salida.
   Devuelve el nodo para que el llamador pueda cancelarlo. */
function _toastCrear({ icono, titulo, mensaje, tipo, duracion, onDeshacer }) {
  const container = _toastContainer();
  const tipoClase = _toastTipo(tipo);
  const toast = document.createElement('div');
  toast.className = `toast-item ${tipoClase}`;
  toast.innerHTML = `
    <span class="toast-icon">${_toastIcono(icono)}</span>
    <div class="toast-body">
      <span class="toast-title">${titulo || ''}</span>
      ${mensaje ? `<span class="toast-msg">${mensaje}</span>` : ''}
    </div>
    ${typeof onDeshacer === 'function' ? '<button type="button" class="toast-undo-btn">Deshacer</button>' : ''}
    <button type="button" class="toast-close" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button>
  `;
  container.appendChild(toast);

  // La pila no crece sin límite: el más viejo sale primero.
  const sobrantes = [...container.children].slice(0, -3);
  sobrantes.forEach(el => el.remove());

  // Entrada en el siguiente frame para que la transición corra.
  requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('is-in')));

  let restante = duracion;
  let inicio = Date.now();
  let timer = null;
  let pausado = false;

  const salir = () => {
    if (!toast.parentNode || toast.classList.contains('is-out')) return;
    clearTimeout(timer);
    toast.classList.remove('is-in');
    toast.classList.add('is-out');
    toast.addEventListener('transitionend', () => toast.remove(), { once: true });
    // Respaldo por si transitionend no dispara (reduced motion).
    setTimeout(() => toast.remove(), 420);
  };

  const programar = () => {
    clearTimeout(timer);
    inicio = Date.now();
    timer = setTimeout(salir, Math.max(600, restante));
  };

  const pausar = () => {
    if (pausado) return;
    pausado = true;
    restante -= Date.now() - inicio;
    clearTimeout(timer);
  };

  const reanudar = () => {
    if (!pausado) return;
    pausado = false;
    programar();
  };

  toast.addEventListener('mouseenter', pausar);
  toast.addEventListener('mouseleave', reanudar);
  toast.addEventListener('focusin', pausar);
  toast.addEventListener('focusout', reanudar);
  toast.querySelector('.toast-close')?.addEventListener('click', salir);
  if (typeof onDeshacer === 'function') {
    toast.querySelector('.toast-undo-btn')?.addEventListener('click', () => {
      salir();
      try { onDeshacer(); } catch (e) { console.error('undo:', e); }
    });
  }

  programar();
  return toast;
}

function mostrarToast(icono, titulo, mensaje = '', tipo = 'alert-info', duracion = 3000) {
  _toastHaptic(tipo);
  return _toastCrear({ icono, titulo, mensaje, tipo, duracion });
}

function mostrarToastDeshacer(icono, titulo, mensaje, tipo, duracion, onDeshacer) {
  _toastHaptic(tipo);
  return _toastCrear({ icono, titulo, mensaje, tipo, duracion: duracion || 5000, onDeshacer });
}

/* --- Modales -------------------------------------------------
   DaisyUI anima la apertura. El cierre se anima aquí para que no
   desaparezca de golpe; el dialog real se cierra al terminar. */

function _cerrarDialogo(dialog) {
  if (!dialog || !dialog.open) return;
  dialog.classList.add('modal-closing');
  const terminar = () => {
    dialog.classList.remove('modal-closing');
    dialog.close();
  };
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    terminar();
    return;
  }
  let hecho = false;
  const unaVez = () => { if (!hecho) { hecho = true; terminar(); } };
  dialog.querySelector('.modal-box')?.addEventListener('transitionend', unaVez, { once: true });
  setTimeout(unaVez, 220);
}

/* Teclado virtual: ajusta la altura del modal al viewport visible y mantiene
   el campo con foco dentro del área libre. Android usa adjustResize, pero
   dvh no siempre refleja el teclado en WebView. */
if (window.visualViewport) {
  const _ajustarTeclado = () => {
    const vv = window.visualViewport;
    document.documentElement.style.setProperty('--modal-vh', Math.round(vv.height) + 'px');
    const activo = document.activeElement;
    if (activo && activo.closest && activo.closest('dialog[open] .modal-box')) {
      activo.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };
  window.visualViewport.addEventListener('resize', _ajustarTeclado);
  window.visualViewport.addEventListener('scroll', _ajustarTeclado);
  document.addEventListener('focusin', () => {
    if (document.querySelector('dialog[open]')) _ajustarTeclado();
  });
  window._ahaAjustarTeclado = _ajustarTeclado;
}

function mostrarModal(id) {
  const dialog = document.getElementById(id);
  if (!dialog) return;
  dialog.classList.remove('modal-closing');
  if (!dialog.open) dialog.showModal();
  if (window._ahaAjustarTeclado) window._ahaAjustarTeclado();
  if (window.AHA_NATIVE && window.AHA_NATIVE.esNativo()) window.AHA_NATIVE.hapticOk().catch(() => {});
}

function cerrarModal(id) {
  _cerrarDialogo(document.getElementById(id));
}

// Cualquier cierre nativo (backdrop, Esc, form method=dialog) limpia la clase.
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('dialog.modal').forEach(dialog => {
    dialog.addEventListener('close', () => dialog.classList.remove('modal-closing'));
  });
});

// Resalta las coincidencias de una búsqueda con <span class="search-highlight">
function resaltarCoincidencia(texto, q) {
  if (!texto || !q || q.length < 2) return texto || '';
  const escaped = String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escaped) return texto || '';
  const regex = new RegExp('(' + escaped + ')', 'ig');
  return String(texto).replace(regex, '<span class="search-highlight">$1</span>');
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

/* --- Citas por profesional ---------------------------------- */

function _montoCita(c) {
  if (Number.isFinite(c.montoCentavos)) return c.montoCentavos / 100;
  return Number(c.monto) || 0;
}

const _ETIQUETAS_ESTADO = {
  pendiente: 'Pendiente', confirmada: 'Confirmada', completada: 'Completada',
  cancelada: 'Cancelada', no_asistio: 'No asistió'
};

function _etiquetaEstado(estado) {
  return _ETIQUETAS_ESTADO[estado] || 'Pendiente';
}

function _badgeClase(estado) {
  if (estado === 'completada') return 'badge-ok';
  if (estado === 'cancelada' || estado === 'no_asistio') return 'badge-err';
  if (estado === 'confirmada') return 'badge-info';
  return 'badge-warn';
}

function _badgeHtml(texto, tono) {
  return `<span class="badge-ds badge-${tono || 'muted'}">${texto || ''}</span>`;
}

function _badgeEstado(estado, etiqueta) {
  return `<span class="badge-ds ${_badgeClase(estado)}">${etiqueta || _etiquetaEstado(estado)}</span>`;
}

async function abrirModalCitasProfesional(profId, diaFiltro) {
  window._citasProfActualId = profId;
  const profesional = await dbLocal.get('profesionales', profId);
  if (!profesional) return;
  const citas = await dbLocal.getAll('citas');
  const citasProf = citas.filter(c => String(c.profesionalId) === String(profId));

  const modal = document.getElementById('modal-citas-profesional');
  if (!modal) return;
  const periodo = window._citasProfPeriodo || 'month';

  const today = new Date();
  const dayOfWeek = today.getDay();
  const mon = new Date(today);
  mon.setDate(today.getDate() - ((dayOfWeek + 6) % 7));
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);

  let filtroFecha;
  if (diaFiltro && diaFiltro.length === 10) {
    filtroFecha = diaFiltro;
  } else if (periodo === 'today') {
    filtroFecha = hoy();
  } else if (periodo === 'week') {
    filtroFecha = null;
  }
  let citasFiltradas;
  if (filtroFecha) {
    citasFiltradas = citasProf.filter(c => c.fecha === filtroFecha);
  } else if (periodo === 'week') {
    citasFiltradas = citasProf.filter(c => c.fecha >= mon.toISOString().split('T')[0] && c.fecha <= sun.toISOString().split('T')[0]);
  } else {
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1).toISOString().split('T')[0];
    citasFiltradas = citasProf.filter(c => c.fecha >= monthStart && c.fecha < monthEnd);
  }

  citasFiltradas.sort((a, b) => a.fecha !== b.fecha ? a.fecha.localeCompare(b.fecha) : (a.hora || '').localeCompare(b.hora || ''));

  const agrupadas = {};
  let totalMonto = 0;
  for (const c of citasFiltradas) {
    if (!agrupadas[c.fecha]) agrupadas[c.fecha] = [];
    agrupadas[c.fecha].push(c);
    totalMonto += _montoCita(c);
  }

  document.getElementById('citas-prof-header').innerHTML = `
    ${avatarHtml(profesional.nombre, profesional.avatar, 40)}
    <div><p class="text-sm font-semibold" style="color:#2B2228">${profesional.nombre}</p><p class="text-xs" style="color:#6E6470">${profesional.especialidad || '—'}</p></div>
  `;

  // Pestañas de periodo: una sola activa, sin estilos en línea.
  const tabPeriodo = diaFiltro && diaFiltro.length === 10 ? 'month' : periodo;
  document.querySelectorAll('#tab-cp-today, #tab-cp-week, #tab-cp-month').forEach(b => {
    const clave = b.id.replace('tab-cp-', '');
    b.classList.toggle('active', clave === tabPeriodo);
  });

  const elList = document.getElementById('citas-prof-list');
  const fechas = Object.keys(agrupadas).sort();
  if (fechas.length === 0) {
    elList.innerHTML = '<div class="text-center py-8"><i class="bi bi-calendar-check" style="font-size:28px;color:#D8CCD3;display:block;margin-bottom:6px"></i><p class="text-sm" style="color:#9A8F97">Sin citas en este periodo</p></div>';
  } else {
    elList.innerHTML = fechas.map(f => `
      <div class="mb-3">
        <p class="text-xs font-semibold" style="color:#6E6470;margin-bottom:4px;padding-left:2px"><i class="bi bi-calendar3" style="margin-right:4px"></i> ${formatearFecha(f)}</p>
        ${agrupadas[f].map(c => `
          <div class="cite-row" style="margin-bottom:2px">
            <div class="flex items-center gap-2.5 min-w-0">
              ${avatarHtml(c.clienteNombre, c.clienteAvatar, 26)}
              <div class="min-w-0"><p class="text-sm font-medium truncate" style="color:#2B2228">${c.clienteNombre || '—'}</p><p class="text-xs truncate" style="color:#6E6470">${(c.hora || '').slice(0,5)} · ${c.servicioNombre || ''}</p></div>
            </div>
            ${_badgeEstado(c.estado)}
          </div>
        `).join('')}
      </div>
    `).join('');
  }

  document.getElementById('citas-prof-total').innerHTML = `
    <span style="color:#6E6470;font-size:12px">${citasFiltradas.length} cita${citasFiltradas.length !== 1 ? 's' : ''}</span>
    <span style="color:#6A2C55;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums">${formatearMoneda(totalMonto)}</span>
  `;

  mostrarModal('modal-citas-profesional');
}

function cambiarPeriodoCitasProf(periodo) {
  window._citasProfPeriodo = periodo;
  abrirModalCitasProfesional(window._citasProfActualId);
}

function confirmarPersonalizado(titulo, mensaje, tipo, onConfirm, textoBoton, opciones) {
  const modal = document.getElementById('modal-confirmar');
  if (!modal) return;
  document.getElementById('confirm-titulo').textContent = titulo;
  document.getElementById('confirm-mensaje').textContent = mensaje;
  const icono = document.getElementById('confirm-icon');
  const iconWrap = document.getElementById('confirm-icon-wrap');
  const btn = document.getElementById('btn-confirmar-accion');
  const danger = tipo === 'danger';
  icono.className = danger ? 'bi bi-exclamation-triangle-fill' : 'bi bi-info-circle-fill';
  icono.style.color = danger ? '#EF4444' : '#F59E0B';
  iconWrap.style.background = danger ? 'rgba(239,68,68,0.10)' : 'rgba(245,158,11,0.10)';
  btn.className = 'btn-ds ' + (danger ? 'btn-ds-danger' : 'btn-ds-primary');
  btn.style.background = '';
  btn.style.color = '';
  btn.textContent = textoBoton || (danger ? 'Eliminar' : 'Confirmar');
  const extra = document.getElementById('confirm-extra');
  const motivoInput = document.getElementById('confirm-motivo');
  const pideMotivo = !!(opciones && opciones.motivo);
  if (extra) extra.style.display = pideMotivo ? 'block' : 'none';
  if (motivoInput) {
    motivoInput.value = '';
    motivoInput.placeholder = (opciones && opciones.placeholder) || 'Ej. Cliente insatisfecho';
  }
  window.__confirmCallback = function() {
    const motivo = pideMotivo && motivoInput ? motivoInput.value.trim() : '';
    if (typeof onConfirm === 'function') onConfirm(motivo);
    _cerrarDialogo(modal);
    window.__confirmCallback = null;
  };
  mostrarModal('modal-confirmar');
}
