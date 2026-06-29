window.mod_notificaciones = {
  async render() {
    const notis = await dbLocal.getAll('notificaciones');
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-bell-fill" style="color:#F59E0B;margin-right:8px"></i> Notificaciones</h2>
          <button class="btn-ds btn-ds-ghost" onclick="window.mod_notificaciones.marcarTodasLeidas()">
            <i class="bi bi-check-all"></i> Marcar todas le\u00eddas
          </button>
        </div>

        <div class="space-y-3">
          ${notis.length === 0 ? `<div class="empty-state">
            <div class="empty-state-icon" style="background:rgba(245,158,11,0.12)">
              <i class="bi bi-bell-slash" style="color:#F59E0B"></i>
            </div>
            <p class="empty-state-title">Todo tranquilo</p>
            <p class="empty-state-desc">No hay notificaciones nuevas.<br>Las alertas de citas y pagos aparecerán aquí.</p>
          </div>` :
            notis.sort((a, b) => (b.creadoEn || '').localeCompare(a.creadoEn || '')).map((n, i) => `
              <div class="card-ds p-4 flex items-start gap-3 stagger-item" style="animation-delay:${i*50}ms;${!n.leida ? 'border-left:3px solid #1a6b4c' : ''}">
                <div class="flex items-center justify-center w-9 h-9 rounded-full flex-shrink-0" style="${n.tipo === 'cita' ? 'background:rgba(26,107,76,0.12);color:#1a6b4c' : n.tipo === 'pago' ? 'background:rgba(16,185,129,0.12);color:#10B981' : 'background:rgba(245,158,11,0.12);color:#F59E0B'}">
                  <i class="bi ${n.tipo === 'cita' ? 'bi-calendar' : n.tipo === 'pago' ? 'bi-cash' : 'bi-info-circle'}" style="font-size:14px"></i>
                </div>
                <div class="flex-1">
                  <p class="text-sm" style="font-weight:${n.leida ? '400' : '600'};color:#1F2937">${n.titulo || ''}</p>
                  <p class="text-xs" style="color:#6B7280;margin-top:2px">${n.mensaje || ''}</p>
                  <p class="text-xs" style="color:#9CA3AF;margin-top:4px">${n.creadoEn ? formatearFecha(n.creadoEn) : ''}</p>
                </div>
                ${!n.leida ? '<button class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors" style="color:#1a6b4c;background:rgba(26,107,76,0.08)" onclick="window.mod_notificaciones.marcarLeida(' + n.id + ')"><i class="bi bi-check" style="font-size:14px"></i></button>' : ''}
              </div>
            `).join('')}
        </div>
      </div>`;
  },

  async marcarLeida(id) {
    const n = await dbLocal.get('notificaciones', id);
    if (!n) return;
    n.leida = true;
    await db.notificaciones.put(n);
    window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'notificaciones' }));
  },

  async marcarTodasLeidas() {
    const notis = await dbLocal.getAll('notificaciones');
    for (const n of notis) { n.leida = true; await db.notificaciones.put(n); }
    mostrarToast('bi-check-all', 'Todas marcadas como leídas', '', 'alert-success');
    window.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'notificaciones' }));
  }
};
