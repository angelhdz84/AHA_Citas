window.commandPalette = {
  abierta: false,
  query: '',
  resultados: [],
  seleccionado: 0,
  _timerCierre: null,
  modulos: [
    { id: 'dashboard', nombre: 'Dashboard', icono: 'bi-grid-fill' },
    { id: 'citas', nombre: 'Agenda', icono: 'bi-calendar-event-fill' },
    { id: 'clientes', nombre: 'Clientes', icono: 'bi-people-fill' },
    { id: 'servicios', nombre: 'Servicios', icono: 'bi-tags-fill' },
    { id: 'profesionales', nombre: 'Profesionales', icono: 'bi-person-badge-fill' },
    { id: 'reportes', nombre: 'Reportes', icono: 'bi-bar-chart-fill' },
    { id: 'notificaciones', nombre: 'Notificaciones', icono: 'bi-bell-fill' },
    { id: 'auditoria', nombre: 'Auditoría', icono: 'bi-shield-check', soloAdmin: true },
    { id: 'configuracion', nombre: 'Configuración', icono: 'bi-gear-fill' }
  ],

  _modulosVisibles() {
    const admin = !!(window.AHA_SESION && window.AHA_SESION.rol === 'admin');
    return this.modulos.filter((m) => !m.soloAdmin || admin);
  },

  _acciones() {
    const admin = !!(window.AHA_SESION && window.AHA_SESION.rol === 'admin');
    const lista = [
      {
        id: 'accion-nueva-cita', nombre: 'Nueva cita', icono: 'bi-calendar-plus', tipo: 'accion', label: 'Acción',
        accion: () => { window.accionPendiente = 'nuevaCita'; navegarA('citas'); }
      },
      {
        id: 'accion-reporte-hoy', nombre: 'Reporte de hoy', icono: 'bi-graph-up-arrow', tipo: 'accion', label: 'Acción',
        accion: () => navegarA('reportes', { fecha: hoy() })
      }
    ];
    if (admin) {
      lista.push({
        id: 'accion-auditoria', nombre: 'Ver auditoría', icono: 'bi-shield-check', tipo: 'accion', label: 'Acción',
        accion: () => navegarA('auditoria')
      });
    }
    return lista;
  },

  _baseResultados() {
    return [
      ...this._modulosVisibles().map((m) => ({ ...m, tipo: 'modulo', label: 'Ir a módulo' })),
      ...this._acciones()
    ];
  },

  init() {
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.toggle();
        return;
      }
      if (!this.abierta) return;
      if (e.key === 'Escape') { e.preventDefault(); this.cerrar(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); this.mover(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.mover(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); this._ejecutar(this.seleccionado); }
    });
  },

  toggle() {
    this.abierta ? this.cerrar() : this.abrir();
  },

  abrir() {
    clearTimeout(this._timerCierre);
    this.abierta = true;
    this.query = '';
    this.seleccionado = 0;
    this.resultados = this._baseResultados();
    this.render();
    setTimeout(() => document.getElementById('cmd-palette-input')?.focus(), 60);
  },

  cerrar() {
    this.abierta = false;
    const el = document.getElementById('cmd-palette-overlay');
    if (!el) return;
    el.style.opacity = '0';
    el.querySelector('.cmd-panel').style.transform = 'translateY(-4px) scale(0.98)';
    this._timerCierre = setTimeout(() => el.remove(), 130);
  },

  mover(dir) {
    const n = this.resultados.length;
    if (!n) return;
    this.seleccionado = (this.seleccionado + dir + n) % n;
    this.render();
    document.querySelector('.cmd-item.is-selected')?.scrollIntoView({ block: 'nearest' });
  },

  async buscar(q) {
    this.query = q;
    this.seleccionado = 0;
    if (!q || q.length < 1) {
      this.resultados = this._baseResultados();
      this.render();
      document.getElementById('cmd-palette-input')?.focus();
      return;
    }
    const ql = q.toLowerCase();

    const modResults = this._modulosVisibles().filter(m =>
      m.nombre.toLowerCase().includes(ql) || m.id.includes(ql)
    ).map(m => ({ ...m, tipo: 'modulo', label: 'Ir a módulo' }));

    const accionResults = this._acciones().filter(a =>
      a.nombre.toLowerCase().includes(ql)
    );

    const [clientes, servicios, profesionales] = await Promise.all([
      dbLocal.getAll('clientes'),
      dbLocal.getAll('servicios'),
      dbLocal.getAll('profesionales')
    ]);

    const clienteResults = clientes
      .filter(c => (c.nombre || '').toLowerCase().includes(ql) || (c.telefono || '').toLowerCase().includes(ql))
      .slice(0, 5)
      .map(c => ({
        id: 'clientes', nombre: c.nombre || 'Sin nombre', icono: 'bi-person-fill',
        tipo: 'cliente', dataId: c.id, sub: c.telefono || '',
        label: 'Ver cliente', accion: () => { navegarA('clientes'); setTimeout(() => window.mod_clientes?.verDetalle?.(c.id), 200); }
      }));

    const servicioResults = servicios
      .filter(s => (s.nombre || '').toLowerCase().includes(ql) || (s.categoria || '').toLowerCase().includes(ql))
      .slice(0, 5)
      .map(s => ({
        id: 'servicios', nombre: s.nombre || 'Sin nombre', icono: 'bi-tag-fill',
        tipo: 'servicio', sub: s.categoria || '',
        label: 'Ver servicio', accion: () => { navegarA('servicios'); setTimeout(() => window.mod_servicios?.editar?.(s.id), 200); }
      }));

    const profesionalResults = profesionales
      .filter(p => (p.nombre || '').toLowerCase().includes(ql) || (p.especialidad || '').toLowerCase().includes(ql))
      .slice(0, 5)
      .map(p => ({
        id: 'profesionales', nombre: p.nombre || 'Sin nombre', icono: 'bi-person-badge-fill',
        tipo: 'profesional', sub: p.especialidad || '',
        label: 'Ver profesional', accion: () => { navegarA('profesionales'); setTimeout(() => window.mod_profesionales?.editar?.(p.id), 200); }
      }));

    this.resultados = [...modResults, ...accionResults, ...clienteResults, ...servicioResults, ...profesionalResults];
    // Si el usuario siguió escribiendo, la búsqueda vieja no debe repintar.
    const activo = document.getElementById('cmd-palette-input');
    if (activo && activo.value !== q) return;
    this.render();
    document.getElementById('cmd-palette-input')?.focus();
  },

  render() {
    let overlay = document.getElementById('cmd-palette-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'cmd-palette-overlay';
      overlay.className = 'cmd-overlay';
      overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) this.cerrar(); });
      document.body.appendChild(overlay);
    }
    const filas = this.resultados.map((m, i) => `
      <a href="#${m.id}" class="cmd-item ${i === this.seleccionado ? 'is-selected' : ''}"
         onclick="event.preventDefault();window.commandPalette._ejecutar(${i})">
        <i class="bi ${m.icono}" style="font-size:16px;width:20px;text-align:center;color:${m.tipo === 'accion' ? '#7C3AED' : m.tipo === 'modulo' ? 'var(--brand)' : m.tipo === 'profesional' ? '#8B5CF6' : m.tipo === 'cliente' ? '#0284C7' : '#D97706'}"></i>
        <div class="cmd-item-main">
          <div class="cmd-item-name">${m.nombre}</div>
          ${m.sub ? `<div class="cmd-item-sub">${m.sub}</div>` : ''}
        </div>
        <span class="cmd-item-label">${m.label || 'Ir a módulo'}</span>
      </a>
    `).join('');
    overlay.innerHTML = `
      <div class="cmd-panel" style="transition:transform 140ms var(--ease-out), opacity 140ms ease;transform:${overlay.dataset.abierto ? 'none' : 'translateY(4px) scale(0.98)'};opacity:${overlay.dataset.abierto ? '1' : '0'}">
        <div class="cmd-search">
          <i class="bi bi-search"></i>
          <input id="cmd-palette-input" class="cmd-input" type="text" autocomplete="off"
                 placeholder="Buscar módulos, clientes, servicios..."
                 value="${(this.query || '').replace(/"/g, '&quot;')}"
                 oninput="window.commandPalette.buscar(this.value)">
          <span class="cmd-kbd">ESC</span>
        </div>
        <div class="cmd-list">
          ${filas || '<div class="cmd-empty">Sin resultados</div>'}
        </div>
      </div>`;
    if (!overlay.dataset.abierto) {
      requestAnimationFrame(() => requestAnimationFrame(() => { overlay.dataset.abierto = '1'; this._animarPanel(overlay); }));
    }
  },

  _animarPanel(overlay) {
    const panel = overlay.querySelector('.cmd-panel');
    if (!panel) return;
    panel.style.transform = 'none';
    panel.style.opacity = '1';
  },

  _ejecutar(idx) {
    const r = this.resultados[idx];
    if (!r) return;
    this.cerrar();
    if (typeof r.accion === 'function') {
      setTimeout(r.accion, 50);
    } else {
      setTimeout(() => navegarA(r.id), 50);
    }
  }
};
