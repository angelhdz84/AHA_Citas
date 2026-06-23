window.appShell = () => ({
  modulo: 'dashboard',
  drawerOpen: false,
  offline: !navigator.onLine,
  syncing: false,
  pendingSync: 0,
  contenido: '',
  modulos: {},

  init() {
    window.addEventListener('online', () => { this.offline = false; });
    window.addEventListener('offline', () => { this.offline = true; });
    document.addEventListener('navegar-a', (e) => { this.navegar(e.detail); });
    document.addEventListener('modulo-refresh', (e) => { this.cargarModulo(e.detail || this.modulo); });
    this.cargarModulo('dashboard');
  },

  toggleDrawer() {
    this.drawerOpen = !this.drawerOpen;
  },

  navegar(mod) {
    this.modulo = mod;
    this.drawerOpen = false;
    this.cargarModulo(mod);
  },

  async cargarModulo(mod) {
    const skeleton = this.generarSkeleton(mod);
    this.contenido = skeleton;
    await this.$nextTick();
    try {
      const modName = 'mod_' + mod.replace(/-/g, '_');
      if (typeof window[modName]?.render === 'function') {
        this.contenido = await window[modName].render();
        await this.$nextTick();
        if (typeof window[modName]?.postRender === 'function') {
          window[modName].postRender();
        }
      }
    } catch (e) {
      console.error('Error cargando módulo:', mod, e);
      this.contenido = `<div class="alert alert-error"><i class="bi bi-exclamation-triangle"></i> Error al cargar ${mod}</div>`;
    }
  },

  generarSkeleton(mod) {
    const skeletons = {
      dashboard: '<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"><div class="sk-el" style="height:100px"></div><div class="sk-el" style="height:100px"></div><div class="sk-el" style="height:100px"></div><div class="sk-el" style="height:100px"></div></div><div class="grid grid-cols-1 lg:grid-cols-5 gap-5 mt-5"><div class="sk-el lg:col-span-2" style="height:300px"></div><div class="sk-el lg:col-span-3" style="height:300px"></div></div><div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5"><div class="sk-el" style="height:200px"></div><div class="sk-el" style="height:200px"></div></div>',
      citas: '<div class="sk-el sk-heading"></div><div class="sk-el" style="height:200px"></div><div class="space-y-3 mt-4"><div class="sk-el sk-row"></div><div class="sk-el sk-row"></div></div>',
      clientes: '<div class="sk-el sk-heading"></div><div class="sk-el sk-row" style="width:60%"></div><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"><div class="sk-el" style="height:140px"></div><div class="sk-el" style="height:140px"></div><div class="sk-el" style="height:140px"></div></div>',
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
