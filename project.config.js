const PROJECT_CONFIG = {
  nombre: 'AHA Citas',
  version: '1.0.5',
  tipo: 'Agenda de Citas offline para negocios de servicios',
  perfil: 'professional',   // Professional: APK Capacitor (Android) — ver AGENTS.md
  modulo: 'citas',
  modulosActivos: [
    'dashboard',
    'clientes',
    'citas',
    'servicios',
    'profesionales',
    'reportes',
    'auditoria',
    'configuracion',
    'notificaciones'
  ],
  tema: {
    indice: 2,
    nombre: 'Ciruela & Cobre',
    colorPrimario: '#6A2C55',
    colorSecundario: '#A65528',
    colorAcento: '#A06A1A',
    colorFondo: '#F8F5F7',
    colorSuperficie: '#FFFFFF',
    colorTexto: '#2B2228',
    colorTextoSuave: '#6E6470',
    colorSidebar: '#241A22',
    colorSidebarTexto: '#D6C8D1',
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
    tables: ['clientes', 'citas', 'servicios', 'profesionales', 'configuracion', 'notificaciones', 'historial', 'pagos', 'empleados', 'caja_dias', 'caja_participacion', 'auditoria']
  }
};
