window.commandPalette = {
  abierta: false,
  query: '',
  resultados: [],
  modulos: [
    { id: 'dashboard', nombre: 'Dashboard', icono: 'bi-grid-fill' },
    { id: 'citas', nombre: 'Agenda', icono: 'bi-calendar-event-fill' },
    { id: 'clientes', nombre: 'Clientes', icono: 'bi-people-fill' },
    { id: 'servicios', nombre: 'Servicios', icono: 'bi-tags-fill' },
    { id: 'profesionales', nombre: 'Profesionales', icono: 'bi-person-badge-fill' },
    { id: 'reportes', nombre: 'Reportes', icono: 'bi-bar-chart-fill' },
    { id: 'notificaciones', nombre: 'Notificaciones', icono: 'bi-bell-fill' },
    { id: 'ia-jutia', nombre: 'IA Jutía', icono: 'bi-robot' },
    { id: 'configuracion', nombre: 'Configuración', icono: 'bi-gear-fill' }
  ],

  init() {
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        this.toggle();
      }
      if (this.abierta && e.key === 'Escape') this.cerrar();
    });
  },

  toggle() {
    this.abierta ? this.cerrar() : this.abrir();
  },

  abrir() {
    this.abierta = true;
    this.query = '';
    this.resultados = this.modulos;
    this.render();
    setTimeout(() => document.getElementById('cmd-palette-input')?.focus(), 100);
  },

  cerrar() {
    this.abierta = false;
    const el = document.getElementById('cmd-palette-overlay');
    if (el) { el.style.opacity = '0'; setTimeout(() => el.remove(), 150); }
  },

  buscar(q) {
    this.query = q;
    if (!q || q.length < 1) { this.resultados = this.modulos; this.render(); return; }
    const ql = q.toLowerCase();
    this.resultados = this.modulos.filter(m =>
      m.nombre.toLowerCase().includes(ql) || m.id.includes(ql)
    );
    this.render();
  },

  render() {
    const existing = document.getElementById('cmd-palette-overlay');
    if (existing) existing.remove();
    const overlay = document.createElement('div');
    overlay.id = 'cmd-palette-overlay';
    overlay.innerHTML = `
      <div style="position:fixed;inset:0;z-index:999;background:rgba(0,0,0,0.4);display:flex;align-items:flex-start;justify-content:center;padding-top:10vh"
           onclick="if(event.target===this)window.commandPalette.cerrar()">
        <div style="background:#fff;border-radius:16px;width:480px;max-width:90vw;box-shadow:0 25px 50px rgba(0,0,0,0.2);overflow:hidden;animation:scaleIn 0.15s cubic-bezier(0.34,1.56,0.64,1)">
          <div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid #E5E7EB">
            <i class="bi bi-search" style="color:#9CA3AF;font-size:16px"></i>
            <input id="cmd-palette-input" type="text" placeholder="Buscar módulos..."
                   style="flex:1;border:none;outline:none;font-size:14px;color:#1F2937;background:transparent"
                   oninput="window.commandPalette.buscar(this.value)"
                   onkeydown="if(event.key==='Escape')window.commandPalette.cerrar()">
            <span style="font-size:10px;color:#9CA3AF;background:#F3F4F6;padding:2px 6px;border-radius:4px">ESC</span>
          </div>
          <div style="max-height:320px;overflow-y:auto;padding:8px">
            ${this.resultados.map(m => `
              <a href="#${m.id}" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:8px;color:#374151;text-decoration:none;font-size:14px;cursor:pointer"
                 onmouseover="this.style.background='#F3F4F6'" onmouseout="this.style.background=''"
                 onclick="window.commandPalette.cerrar();setTimeout(()=>navegarA('${m.id}'),50)">
                <i class="bi ${m.icono}" style="color:#1a6b4c;font-size:16px;width:20px;text-align:center"></i>
                <span>${m.nombre}</span>
                <span style="margin-left:auto;font-size:11px;color:#9CA3AF">Ir a módulo</span>
              </a>
            `).join('')}
            ${this.resultados.length === 0 ? '<div style="text-align:center;padding:24px;color:#9CA3AF;font-size:14px">Sin resultados</div>' : ''}
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);
  }
};