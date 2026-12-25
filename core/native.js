// core/native.js — Puente con plugins nativos Capacitor (APK) SIN bundler.
// La app corre con scripts globales (no ES modules): se accede a los plugins
// vía Capacitor.registerPlugin() que crea un proxy al bridge nativo.
// En web (file:// navegador) window.Capacitor no existe → todo es no-op.
//
// Expone: window.AHA_NATIVE = {
//   esNativo(), registrarBackButton(), setStatusBar(tema), hapticOk(), hapticError(),
//   agendarRecordatoriosCitas(), cancelarRecordatorios()
// }

(function () {
  const NATIVO = typeof window.Capacitor !== 'undefined' && window.Capacitor.isNativePlatform();

  let App = null, StatusBar = null, Haptics = null, LocalNotifications = null;

  // Capacitor inyecta los plugins en window.Capacitor.Plugins (sin registerPlugin).
  function _plugin(nombre) {
    const cap = window.Capacitor;
    if (!cap) return null;
    if (cap.Plugins && cap.Plugins[nombre]) return cap.Plugins[nombre];
    if (typeof cap.registerPlugin === 'function') {
      if (!cap.Plugins) cap.Plugins = {};
      if (!cap.Plugins[nombre]) cap.Plugins[nombre] = cap.registerPlugin(nombre);
      return cap.Plugins[nombre] || null;
    }
    return null;
  }

  function _registrarPlugins() {
    if (!NATIVO || !window.Capacitor) return;
    try {
      App = _plugin('App');
      StatusBar = _plugin('StatusBar');
      Haptics = _plugin('Haptics');
      LocalNotifications = _plugin('LocalNotifications');
    } catch (e) {
      console.warn('AHA_NATIVE: no se pudieron registrar plugins:', e);
    }
  }

  // Espera a que Alpine exista (los scripts core corren antes de alpine.js) antes de atar el back button.
  function _cuandoAlpine(cb, intentos) {
    if (typeof window.Alpine !== 'undefined' && window.Alpine.$data) { cb(); return; }
    if ((intentos || 0) > 100) return;
    setTimeout(function () { _cuandoAlpine(cb, (intentos || 0) + 1); }, 50);
  }

  // Back button Android: cierra menú Más → drawer → modal → sale de la app.
  // (Registrar el listener desactiva el comportamiento por defecto; exitApp() cierra.)
  function registrarBackButton() {
    if (!NATIVO || !App) return;
    App.addListener('backButton', async function (ev) {
      const datos = _datosAlpine();
      if (datos && datos.menuMasAbierto) {
        datos.menuMasAbierto = false;
        return;
      }
      if (datos && datos.drawerOpen) {
        if (typeof datos.toggleDrawer === 'function') { datos.toggleDrawer(); }
        else { datos.drawerOpen = false; }
        return;
      }
      const modalAbierto = document.querySelector('dialog[open]');
      if (modalAbierto) {
        try { modalAbierto.close(); } catch (e) { /* dialog ya cerrado */ }
        return;
      }
      if (ev && typeof ev.canGoBack === 'boolean' && ev.canGoBack) {
        // Sin historial web real en la SPA; navegar al dashboard sería otra opción.
        return;
      }
      try { await App.exitApp(); } catch (e) { console.warn('exitApp:', e); }
    });
  }

  function _datosAlpine() {
    try {
      const el = document.getElementById('app');
      if (el && window.Alpine && window.Alpine.$data) return window.Alpine.$data(el);
    } catch (e) { /* ignore */ }
    return null;
  }

  // Status bar según el tema activo de la app ([data-theme] en <html>).
  async function setStatusBar(tema) {
    if (!NATIVO || !StatusBar) return;
    const t = tema || document.documentElement.getAttribute('data-theme') || 'light';
    const oscuro = (t === 'dark' || t === 'emerald' || t === 'autumn');
    try {
      await StatusBar.setStyle({ style: oscuro ? 'DARK' : 'LIGHT' });
      const fondo = oscuro ? '#1a2e2a' : '#FFFFFF';
      await StatusBar.setBackgroundColor({ color: fondo });
    } catch (e) { console.warn('setStatusBar:', e); }
  }

  async function hapticOk() {
    if (!NATIVO || !Haptics) return;
    try { await Haptics.impact({ style: 'LIGHT' }); } catch (e) { /* ignore */ }
  }

  async function hapticError() {
    if (!NATIVO || !Haptics) return;
    try { await Haptics.notification({ type: 'ERROR' }); } catch (e) { /* ignore */ }
  }

  // Hoja de compartir Android con pase PNG + texto (WhatsApp, etc.).
  function compartirPase(texto, dataUrl, nombre) {
    if (!NATIVO || !window.AhaNative || typeof window.AhaNative.compartir !== 'function') return false;
    try {
      const partes = String(dataUrl || '').split(',');
      const base64 = partes.length > 1 ? partes[1] : '';
      window.AhaNative.compartir(String(texto || ''), base64, String(nombre || 'pase-cita.png'));
      return true;
    } catch (e) {
      console.warn('compartirPase:', e);
      return false;
    }
  }

  // Recordatorios locales: agendar notificación para cada cita de HOY (hora futura)
  // y MAÑANA (a las 8:00). Se re-agenda cada vez que la app arranca (idempotente:
  // se cancelan las previas y se re-crean). 100% offline, sin backend.
  async function agendarRecordatoriosCitas() {
    if (!NATIVO || !LocalNotifications) return false;
    try {
      let perm = await LocalNotifications.checkPermissions();
      if (perm && perm.display === 'prompt') {
        perm = await LocalNotifications.requestPermissions();
      }
      if (!perm || perm.display !== 'granted') return false;

      const citas = await dbLocal.getAll('citas');
      const ahora = new Date();
      const hoyStr = hoy();                       // helper global core/ui.js
      const manana = new Date(ahora.getTime() + 864e5);
      const mananaStr = manana.toISOString().split('T')[0];

      const notifs = [];
      for (const c of citas) {
        if (!c || c.estado !== 'pendiente') continue;
        if (c.fecha === hoyStr) {
          // Cita hoy: notificar a la hora de la cita (si aún no pasó)
          const [hh, mm] = (c.hora || '09:00').split(':').map(Number);
          const fechaHora = new Date();
          fechaHora.setHours(hh, mm, 0, 0);
          if (fechaHora > ahora) {
            notifs.push(_notif(c, fechaHora, 'Cita hoy', c.hora));
          }
        } else if (c.fecha === mananaStr) {
          // Cita mañana: recordatorio a las 8:00
          const fechaHora = new Date(ahora.getTime() + 864e5);
          fechaHora.setHours(8, 0, 0, 0);
          notifs.push(_notif(c, fechaHora, 'Cita mañana', c.hora));
        }
      }

      if (notifs.length === 0) return true;
      await LocalNotifications.cancel({ notifications: [{ id: 1000 }] }); // limpiar lotes viejos no aplica; cancel por id
      // Cancelar anteriores del lote (idempotencia por id único por cita)
      const ids = notifs.map(n => n.id);
      await LocalNotifications.cancel({ notifications: ids.map(id => ({ id })) });
      await LocalNotifications.schedule({ notifications: notifs });
      return true;
    } catch (e) {
      console.warn('agendarRecordatoriosCitas:', e);
      return false;
    }
  }

  function _notif(cita, fecha, titulo, hora) {
    const id = _hashId(cita.id);
    const nombreCliente = cita.clienteNombre || 'Cliente';
    const servicio = cita.servicioNombre ? ' · ' + cita.servicioNombre : '';
    return {
      id: id,
      title: titulo,
      body: nombreCliente + servicio + ' — ' + (hora || ''),
      schedule: { at: fecha },
      smallIcon: 'ic_stat_icon_sample',
      iconColor: '#1a6b4c',
      sound: null
    };
  }

  // Hash determinista id cita (string) → número 32 bits para LocalNotifications.id
  function _hashId(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h) % 1000000;
  }

  async function cancelarRecordatorios() {
    if (!NATIVO || !LocalNotifications) return;
    try { await LocalNotifications.cancel({ notifications: [] }); } catch (e) { /* ignore */ }
  }

  window.AHA_NATIVE = {
    esNativo: function () { return NATIVO; },
    registrarBackButton: registrarBackButton,
    setStatusBar: setStatusBar,
    hapticOk: hapticOk,
    hapticError: hapticError,
    compartirPase: compartirPase,
    agendarRecordatoriosCitas: agendarRecordatoriosCitas,
    cancelarRecordatorios: cancelarRecordatorios
  };

  _registrarPlugins();
  if (NATIVO) {
    _cuandoAlpine(function () {
      registrarBackButton();
      setStatusBar();
    });
  }
})();