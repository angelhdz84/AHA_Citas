function mostrarToast(icono, titulo, mensaje = '', tipo = 'alert-info', duracion = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) {
    const div = document.createElement('div');
    div.id = 'toast-container';
    div.className = 'toast toast-top toast-end z-50';
    document.body.appendChild(div);
  }
  // APK: haptic en feedback de éxito/error
  if (window.AHA_NATIVE && window.AHA_NATIVE.esNativo()) {
    if (tipo === 'alert-success') window.AHA_NATIVE.hapticOk().catch(() => {});
    else if (tipo === 'alert-error') window.AHA_NATIVE.hapticError().catch(() => {});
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
  if (window.AHA_NATIVE && window.AHA_NATIVE.esNativo()) window.AHA_NATIVE.hapticOk().catch(() => {});
}

function cerrarModal(id) {
  document.getElementById(id)?.close();
}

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
    totalMonto += c.monto || 0;
  }

  document.getElementById('citas-prof-header').innerHTML = `
    ${avatarHtml(profesional.nombre, profesional.avatar, 40)}
    <div><p class="text-sm font-semibold" style="color:#1F2937">${profesional.nombre}</p><p class="text-xs" style="color:#6B7280">${profesional.especialidad || '—'}</p></div>
  `;

  const tabPeriodo = diaFiltro && diaFiltro.length === 10 ? null : periodo;
  document.querySelectorAll('#tab-cp-today, #tab-cp-week, #tab-cp-month').forEach(b => {
    if (!b) return;
    const isActive = (b.id === 'tab-cp-today' && tabPeriodo === 'today') ||
                     (b.id === 'tab-cp-week' && tabPeriodo === 'week') ||
                     (b.id === 'tab-cp-month' && (!tabPeriodo || tabPeriodo === 'month'));
    b.style.background = isActive ? '#1a6b4c' : 'transparent';
    b.style.color = isActive ? '#fff' : '#6B7280';
    if (diaFiltro && diaFiltro.length === 10) {
      document.getElementById('tab-cp-today').style.background = 'transparent';
      document.getElementById('tab-cp-today').style.color = '#6B7280';
      document.getElementById('tab-cp-week').style.background = 'transparent';
      document.getElementById('tab-cp-week').style.color = '#6B7280';
      document.getElementById('tab-cp-month').style.background = '#1a6b4c';
      document.getElementById('tab-cp-month').style.color = '#fff';
    }
  });

  const elList = document.getElementById('citas-prof-list');
  const fechas = Object.keys(agrupadas).sort();
  if (fechas.length === 0) {
    elList.innerHTML = '<div class="text-center py-8"><i class="bi bi-calendar-check" style="font-size:28px;color:#D1D5DB;display:block;margin-bottom:6px"></i><p class="text-sm" style="color:#9CA3AF">Sin citas en este periodo</p></div>';
  } else {
    elList.innerHTML = fechas.map(f => `
      <div class="mb-3">
        <p class="text-xs font-semibold" style="color:#6B7280;margin-bottom:4px;padding-left:2px"><i class="bi bi-calendar3" style="margin-right:4px"></i> ${formatearFecha(f)}</p>
        ${agrupadas[f].map((c, i) => `
          <div class="flex items-center justify-between p-2 rounded-lg" style="background:#F9FAFB;margin-bottom:2px">
            <div class="flex items-center gap-2.5">
              ${avatarHtml(c.clienteNombre, c.clienteAvatar, 26)}
              <div><p class="text-sm font-medium" style="color:#1F2937">${c.clienteNombre || '—'}</p><p class="text-xs" style="color:#6B7280">${(c.hora || '').slice(0,5)} · ${c.servicioNombre || ''}</p></div>
            </div>
            <span class="text-xs font-medium px-2 py-0.5 rounded-full ${c.estado === 'completada' ? 'bg-success/10 text-success' : c.estado === 'cancelada' ? 'bg-error/10 text-error' : 'bg-warning/10 text-warning'}">${c.estado || 'pendiente'}</span>
          </div>
        `).join('')}
      </div>
    `).join('');
  }

  document.getElementById('citas-prof-total').innerHTML = `
    <span style="color:#6B7280;font-size:12px">${citasFiltradas.length} cita${citasFiltradas.length !== 1 ? 's' : ''}</span>
    <span style="color:#1a6b4c;font-size:13px;font-weight:700">${formatearMoneda(totalMonto)}</span>
  `;

  modal.showModal();
}

function cambiarPeriodoCitasProf(periodo) {
  window._citasProfPeriodo = periodo;
  abrirModalCitasProfesional(window._citasProfActualId);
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
