const PROJECT_CONFIG = {
  nombre: 'AHA Citas',
  version: '1.0.0',
  tipo: 'Agenda de Citas offline para negocios de servicios',
  perfil: 'professional',   // Professional: APK Capacitor (Android) — ver AGENTS.md
  iaJutia: 'full',          // Full: knowledge base (SQLite FTS5 en APK / Dexie+FlexSearch web)
  modulo: 'citas',
  modulosActivos: [
    'dashboard',
    'clientes',
    'citas',
    'servicios',
    'profesionales',
    'reportes',
    'configuracion',
    'notificaciones',
    'ia-jutia'
  ],
  tema: {
    indice: 2,
    nombre: 'Forest Clinic',
    colorPrimario: '#1a6b4c',
    colorSecundario: '#2d8a6a',
    colorAcento: '#1a6b4c',
    colorFondo: '#f8faf8',
    colorSuperficie: '#FFFFFF',
    colorTexto: '#1a2e2a',
    colorTextoSuave: '#5c7368',
    colorSidebar: '#1a2e2a',
    colorSidebarTexto: '#a8c5b8',
    colorSidebarActivo: '#FFFFFF',
    colorExito: '#10B981',
    colorError: '#EF4444',
    colorWarning: '#F59E0B',
    esquina: 'rounded-xl',
    sombra: '0 1px 3px rgba(0,0,0,0.05), 0 1px 2px rgba(0,0,0,0.03)',
    transicion: 'transition-all duration-200'
  },
  cifrado: {
    campos: ['telefono', 'email', 'direccion'],
    algoritmo: 'AES'
  },
  db: {
    name: 'AHA_Citas_DB',
    version: 1,
    tables: ['clientes', 'citas', 'servicios', 'profesionales', 'configuracion', 'notificaciones', 'historial']
  }
};
