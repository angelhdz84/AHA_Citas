window.mod_notificaciones = {
  filtro: 'todas',

  async render() {
    const notis = await dbLocal.getAll('notificaciones');
    return `
      <div class="space-y-6">
        <header class="page-head">
          <div class="page-head-main">
            <h2 class="page-head-title"><i class="bi bi-bell-fill" style="color:#A06A1A"></i> Notificaciones</h2>
            <p class="page-head-sub">Alertas de citas y pagos</p>
          </div>
          <div class="page-head-actions">
            <button class="btn-ds btn-ds-ghost" onclick="window.mod_notificaciones.marcarTodasLeidas()">
              <i class="bi bi-check-all"></i> Marcar todas le\u00eddas
            </button>
          </div>
        </header>

        <div class="flex gap-1 p-1 rounded-lg" style="background:#F3EDF0">
          <button class="noti-tab${this.filtro === 'todas' ? ' active' : ''}" data-tab="todas" onclick="window.mod_notificaciones.filtrar('todas')">Todas</button>
          <button class="noti-tab${this.filtro === 'noleidas' ? ' active' : ''}" data-tab="noleidas" onclick="window.mod_notificaciones.filtrar('noleidas')">No le\u00eddas</button>
          <button class="noti-tab${this.filtro === 'leidas' ? ' active' : ''}" data-tab="leidas" onclick="window.mod_notificaciones.filtrar('leidas')">Le\u00eddas</button>
        </div>

        <div id="noti-list" class="space-y-3">
          ${this._renderLista(notis)}
        </div>
      </div>`;
  },

  _renderLista(notis) {
    const filtradas = this.filtro === 'todas' ? notis : notis.filter(n => this.filtro === 'noleidas' ? !n.leida : n.leida);
    if (filtradas.length === 0) {
      const msgs = { 'todas': 'No hay notificaciones.\nLas alertas de citas y pagos aparecerán aquí.', 'noleidas': 'No tienes notificaciones pendientes.', 'leidas': 'No hay notificaciones leídas aún.' };
      return `<div class="empty-state">
        <div class="empty-state-icon" style="background:rgba(160,106,26,0.12)">
          <i class="bi bi-bell-slash" style="color:#A06A1A"></i>
        </div>
        <p class="empty-state-title" style="font-size:14px">${this.filtro === 'noleidas' ? 'Todo al día' : this.filtro === 'leidas' ? 'Sin historial' : 'Todo tranquilo'}</p>
        <p class="empty-state-desc" style="font-size:12px">${msgs[this.filtro]}</p>
      </div>`;
    }
    return filtradas.sort((a, b) => (b.creadoEn || 0) - (a.creadoEn || 0)).map((n, i) => `
      <div class="card-ds p-4 flex items-start gap-3 stagger-item" id="noti-card-${n.id}" style="animation-delay:${i*50}ms;${!n.leida ? 'border-left:3px solid #6A2C55' : ''}">
        <div class="flex items-center justify-center w-9 h-9 rounded-full flex-shrink-0" style="${n.tipo === 'cita' ? 'background:rgba(106,44,85,0.12);color:#6A2C55' : n.tipo === 'pago' ? 'background:rgba(16,185,129,0.12);color:#10B981' : 'background:rgba(160,106,26,0.12);color:#A06A1A'}">
          <i class="bi ${n.tipo === 'cita' ? 'bi-calendar' : n.tipo === 'pago' ? 'bi-cash' : 'bi-info-circle'}" style="font-size:14px"></i>
        </div>
        <div class="flex-1">
          <p class="text-sm noti-titulo" style="font-weight:${n.leida ? '400' : '600'};color:#2B2228" id="noti-tit-${n.id}">${n.titulo || ''}</p>
          <p class="text-xs" style="color:#574A53;margin-top:2px">${n.mensaje || ''}</p>
          <p class="text-xs" style="color:#9A8F97;margin-top:4px">${n.creadoEn ? formatearFecha(n.creadoEn) : ''}</p>
        </div>
        ${!n.leida ? '<button class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors" style="color:#6A2C55;background:rgba(106,44,85,0.08)" onclick="window.mod_notificaciones.marcarLeida(' + n.id + ')"><i class="bi bi-check" style="font-size:14px"></i></button>' : ''}
      </div>
    `).join('');
  },

  async filtrar(f) {
    this.filtro = f;
    document.querySelectorAll('.noti-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === f));
    const notiList = document.getElementById('noti-list');
    if (notiList) {
      const filtradas = window._notisCache || await dbLocal.getAll('notificaciones');
      if (!window._notisCache) window._notisCache = filtradas;
      notiList.innerHTML = this._renderLista(filtradas);
    }
  },

  async marcarLeida(id) {
    const n = await dbLocal.get('notificaciones', id);
    if (!n || n.leida) return;
    n.leida = true;
    await db.notificaciones.put(n);
    if (window._notisCache) {
      const idx = window._notisCache.findIndex(x => x.id === id);
      if (idx !== -1) window._notisCache[idx].leida = true;
    }
    const card = document.getElementById('noti-card-' + id);
    const tit = document.getElementById('noti-tit-' + id);
    if (card) {
      card.style.borderLeft = 'none';
      const btn = card.querySelector('button');
      if (btn) btn.remove();
    }
    if (tit) tit.style.fontWeight = '400';
    window.dispatchEvent(new CustomEvent('badge-refresh'));
  },

  async marcarTodasLeidas() {
    const notis = await dbLocal.getAll('notificaciones');
    for (const n of notis) {
      if (!n.leida) {
        n.leida = true;
        await db.notificaciones.put(n);
      }
    }
    if (window._notisCache) window._notisCache.forEach(n => n.leida = true);
    document.querySelectorAll('[id^="noti-card-"]').forEach(card => {
      card.style.borderLeft = 'none';
      const btn = card.querySelector('button');
      if (btn) btn.remove();
      const tit = document.getElementById('noti-tit-' + (card.id.split('-')[2]));
      if (tit) tit.style.fontWeight = '400';
    });
    mostrarToast('bi-check-all', 'Todas marcadas como leídas', '', 'alert-success');
    window.dispatchEvent(new CustomEvent('badge-refresh'));
  },

  postRender() {
    dbLocal.getAll('notificaciones').then(notis => {
      window._notisCache = notis;
    });
  }
};
