window.appShell = () => ({
  modulo: 'dashboard',
  drawerOpen: false,
  menuMasAbierto: false,
  offline: !navigator.onLine,
  syncing: false,
  pendingSync: 0,
  contenido: '',
  modulos: {},
  badgeCitasHoy: 0,
  badgeNoLeidas: 0,
  usuario: null,
  usuarioInicial: '',
  esAdmin: false,
  userMenuOpen: false,
  moduloLabels: {
    dashboard: 'Dashboard',
    citas: 'Agenda',
    clientes: 'Clientes',
    servicios: 'Servicios',
    profesionales: 'Profesionales',
    reportes: 'Reportes',
    auditoria: 'Auditoría',
    notificaciones: 'Notificaciones',
    configuracion: 'Configuración'
  },

  init() {
    window.addEventListener('online', () => { this.offline = false; });
    window.addEventListener('offline', () => { this.offline = true; });
    document.addEventListener('navegar-a', (e) => {
      const d = e.detail;
      if (d && typeof d === 'object') this.navegar(d.modulo, d.params);
      else this.navegar(d);
    });
    document.addEventListener('modulo-refresh', (e) => {
      const target = e.detail;
      if (target && target === this.modulo) this.cargarModulo(target);
      this.actualizarBadges();
    });
    document.addEventListener('badge-refresh', () => this.actualizarBadges());
    document.addEventListener('sesion-cambiada', () => {
      this._syncSesion();
      if (this.modulo === 'auditoria' && !this.esAdmin) this.navegar('dashboard');
    });
    // Restaurar último módulo visitado (persistido en localStorage)
    const ultimo = this._ultimoModulo();
    this.modulo = ultimo;
    this._esperarListo().then(() => {
      this._syncSesion();
      if (this.modulo === 'auditoria' && !this.esAdmin) { this.navegar('dashboard'); return; }
      this.cargarModulo(this.modulo);
      this.actualizarBadges();
    });
    setInterval(() => this.actualizarBadges(), 60000);
  },

  async _esperarListo() {
    if (!window.AHA_LISTO) {
      await new Promise((resolve) => {
        const t = setInterval(() => {
          if (window.AHA_LISTO) { clearInterval(t); resolve(); }
        }, 15);
        setTimeout(() => { clearInterval(t); resolve(); }, 8000);
      });
    }
    if (window.AHA_LISTO) {
      try { await window.AHA_LISTO; } catch (e) { /* el boot ya registró el error */ }
    }
  },

  _syncSesion() {
    const s = window.AHA_SESION || null;
    this.usuario = s ? { id: s.id, nombre: s.nombre, rol: s.rol } : null;
    this.usuarioInicial = s && s.nombre ? String(s.nombre).trim().charAt(0).toUpperCase() : '?';
    this.esAdmin = !!(s && s.rol === 'admin');
    if (!s) this.userMenuOpen = false;
  },

  _ultimoModulo() {
    try {
      const m = localStorage.getItem('aha_ultimo_modulo');
      if (m && PROJECT_CONFIG.modulosActivos.includes(m)) return m;
    } catch (e) { /* silent */ }
    return 'dashboard';
  },

  async actualizarBadges() {
    try {
      const fh = window.AHA_PERIODO ? await window.AHA_PERIODO.hoy() : new Date().toISOString().split('T')[0];
      const citasHoy = await dbLocal.where('citas', 'fecha', fh);
      this.badgeCitasHoy = citasHoy.filter(c => c.estado !== 'cancelada').length;
      const notis = await dbLocal.getAll('notificaciones');
      this.badgeNoLeidas = notis.filter(n => !n.leida).length;
    } catch (e) { /* silent */ }
  },

  toggleDrawer() {
    this.drawerOpen = !this.drawerOpen;
  },

  cambiarUsuario() {
    this.userMenuOpen = false;
    if (window.AHA_AUTH) window.AHA_AUTH.bloquear('cambio');
  },

  cerrarSesion() {
    this.userMenuOpen = false;
    if (window.AHA_AUTH) window.AHA_AUTH.cerrarSesion();
  },

  navegar(mod, params) {
    if (mod === 'auditoria' && !this.esAdmin) mod = 'dashboard';
    this.modulo = mod;
    this.drawerOpen = false;
    this.menuMasAbierto = false;
    this.userMenuOpen = false;
    window.AHA_NAV = params ? Object.assign({}, params) : { _limpio: true };
    this._navParams = window.AHA_NAV;
    try { localStorage.setItem('aha_ultimo_modulo', mod); } catch (e) { /* silent */ }
    this.cargarModulo(mod);
  },

  async cargarModulo(mod) {
    // Ningún módulo consulta la base antes de que el arranque (y el login) terminen
    await this._esperarListo();
    const skeleton = this.generarSkeleton(mod);
    this.contenido = skeleton;
    await this.$nextTick();
    try {
      const modName = 'mod_' + mod.replace(/-/g, '_');
      if (typeof window[modName]?.render !== 'function') {
        await new Promise(resolve => {
          const check = () => {
            if (typeof window[modName]?.render === 'function') return resolve();
            requestAnimationFrame(check);
          };
          check();
        });
      }
      this.contenido = await window[modName].render();
      await this.$nextTick();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (typeof window[modName]?.postRender === 'function') {
        window[modName].postRender();
      }
      if (mod === 'notificaciones' || mod === 'citas' || mod === 'dashboard') {
        this.actualizarBadges();
      }
    } catch (e) {
      console.error('Error cargando módulo:', mod, e);
      const msg = String((e && e.message) || e || 'Error desconocido').replace(/[<>]/g, '');
      const pila = String((e && e.stack) || '').split('\n').slice(0, 4).join('\n').replace(/[<>]/g, '');
      const proyecto = typeof PROJECT_CONFIG !== 'undefined' ? PROJECT_CONFIG : (window.PROJECT_CONFIG || {});
      const env = 'v' + (proyecto.version || '?') +
        ' · driver=' + (window.dbSql?.driver?.tipo || 'sin abrir') +
        ' · esquema=' + (window.AHA_SCHEMA?.version || '?') +
        ' · nativo=' + !!(window.AHA_NATIVE && window.AHA_NATIVE.esNativo());
      this.contenido = `<div class="alert alert-error" role="alert">
        <div><i class="bi bi-exclamation-triangle"></i> <strong>Error al cargar ${mod}</strong></div>
        <div style="font-size:12px;margin-top:6px">${msg}</div>
        <details style="font-size:11px;margin-top:8px;white-space:pre-wrap">
          <summary style="cursor:pointer">Detalles técnicos</summary>
          <div style="margin-top:6px">${env}</div>
          <div style="margin-top:4px">${pila}</div>
        </details>
      </div>`;
    }
  },

  generarSkeleton(mod) {
    const skeletons = {
      dashboard: `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div class="sk-el" style="height:100px"></div><div class="sk-el" style="height:100px"></div><div class="sk-el" style="height:100px"></div><div class="sk-el" style="height:100px"></div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-5 gap-5 mt-5">
        <div class="sk-el lg:col-span-2" style="height:300px"></div>
        <div class="sk-el lg:col-span-3" style="height:300px"></div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5">
        <div class="sk-el" style="height:200px"></div><div class="sk-el" style="height:200px"></div>
      </div>`,
      citas: `<div class="flex items-center justify-between mb-4">
        <div class="sk-el sk-heading" style="margin:0;width:120px;height:20px"></div>
        <div class="sk-el sk-badge"></div>
      </div>
      <div class="sk-el" style="height:220px;border-radius:12px"></div>
      <div class="space-y-3 mt-4">
        <div class="sk-el sk-row"></div><div class="sk-el sk-row"></div><div class="sk-el sk-row"></div>
      </div>`,
      clientes: `<div class="flex items-center justify-between mb-4">
        <div class="sk-el sk-heading" style="margin:0;width:100px;height:20px"></div>
        <div class="sk-el sk-badge"></div>
      </div>
      <div class="sk-el sk-row" style="width:50%;margin-bottom:16px"></div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <div class="sk-el" style="height:140px"></div><div class="sk-el" style="height:140px"></div><div class="sk-el" style="height:140px"></div>
      </div>`,
      servicios: `<div class="flex items-center justify-between mb-4">
        <div class="sk-el sk-heading" style="margin:0;width:110px;height:20px"></div>
        <div class="sk-el sk-badge"></div>
      </div>
      <div class="space-y-4">
        <div class="sk-el" style="height:16px;width:80px;border-radius:4px"></div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div class="sk-el" style="height:60px"></div><div class="sk-el" style="height:60px"></div><div class="sk-el" style="height:60px"></div>
        </div>
      </div>`,
      profesionales: `<div class="flex items-center justify-between mb-4">
        <div class="sk-el sk-heading" style="margin:0;width:150px;height:20px"></div>
        <div class="sk-el sk-badge"></div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <div class="sk-el" style="height:120px"></div><div class="sk-el" style="height:120px"></div><div class="sk-el" style="height:120px"></div>
      </div>`,
      reportes: `<div class="flex items-center justify-between mb-4">
        <div class="sk-el sk-heading" style="margin:0;width:100px;height:20px"></div>
        <div class="flex gap-2"><div class="sk-el sk-badge"></div><div class="sk-el sk-badge"></div></div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
        <div class="sk-el" style="height:80px"></div><div class="sk-el" style="height:80px"></div><div class="sk-el" style="height:80px"></div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="sk-el" style="height:260px"></div><div class="sk-el" style="height:260px"></div>
      </div>`,
      configuracion: `<div class="sk-el sk-heading" style="margin-bottom:20px"></div>
      <div class="space-y-4">
        <div class="sk-el sk-row"></div><div class="sk-el sk-row"></div><div class="sk-el sk-row"></div>
        <div class="sk-el" style="height:60px"></div>
      </div>`,
      notificaciones: `<div class="flex items-center justify-between mb-4">
        <div class="sk-el sk-heading" style="margin:0;width:160px;height:20px"></div>
        <div class="sk-el sk-badge"></div>
      </div>
      <div class="space-y-3">
        <div class="sk-el sk-row"></div><div class="sk-el sk-row"></div><div class="sk-el sk-row"></div>
      </div>`,
      auditoria: `<div class="flex items-center justify-between mb-4">
        <div class="sk-el sk-heading" style="margin:0;width:140px;height:20px"></div>
        <div class="sk-el sk-badge"></div>
      </div>
      <div class="sk-el" style="height:70px;border-radius:12px;margin-bottom:12px"></div>
      <div class="space-y-3">
        <div class="sk-el sk-row"></div><div class="sk-el sk-row"></div><div class="sk-el sk-row"></div><div class="sk-el sk-row"></div>
      </div>`,
      default: '<div class="sk-el sk-heading"></div><div class="space-y-3"><div class="sk-el sk-row"></div><div class="sk-el sk-row"></div><div class="sk-el sk-row"></div></div>'
    };
    return `<div class="space-y-4">${skeletons[mod] || skeletons.default}</div>`;
  },

  async syncData() {
    if (this.syncing) return;
    this.syncing = true;
    this.pendingSync = 0;
    await new Promise(r => setTimeout(r, 1500));
    this.syncing = false;
  }
});
