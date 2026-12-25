/* ============================================================
 * AHA Citas — Autenticación local
 * ------------------------------------------------------------
 * Login por empleado + PIN de 4 dígitos (PBKDF2-SHA256 + salt).
 * - Empleados comparten el dispositivo; la sesión vive en memoria.
 * - 3 intentos fallidos bloquean la cuenta 5 min (configurable).
 * - 30 min de inactividad bloquean la sesión (configurable).
 * - Primer arranque: 2 administradores + frase de recuperación.
 * ============================================================ */
window.AHA_AUTH = {
  _overlay: null,
  _resolver: null,
  _modo: 'login',
  _empleados: [],
  _seleccionado: null,
  _pin: '',
  _error: '',
  _ok: '',
  _procesando: false,
  _ultimaActividad: 0,
  _vigilancia: null,
  _desbloqueoTimer: null,
  _setup: null,
  _listenersListos: false,

  /* ---------- Cifrado ---------- */
  _HASH_ITER: 10000,

  _nuevoSalt() {
    return CryptoJS.lib.WordArray.random(16).toString(CryptoJS.enc.Hex);
  },

  _hashPin(pin, saltHex) {
    return CryptoJS.PBKDF2(String(pin), CryptoJS.enc.Hex.parse(saltHex), {
      keySize: 128 / 32,
      iterations: this._HASH_ITER,
      hasher: CryptoJS.algo.SHA256
    }).toString();
  },

  /* ---------- Configuración ---------- */
  async _cfg(clave, def) {
    try {
      const row = await dbSql.first('configuracion', 'clave', clave);
      return row && row.valor !== undefined && row.valor !== null && row.valor !== '' ? row.valor : def;
    } catch (e) { return def; }
  },

  async _minutosSesion() {
    const n = parseInt(await this._cfg('seguridad.sesionMinutos', '30'), 10);
    return Number.isFinite(n) && n > 0 ? n : 30;
  },

  async _intentosMax() {
    const n = parseInt(await this._cfg('seguridad.intentosMax', '3'), 10);
    return Number.isFinite(n) && n > 0 ? n : 3;
  },

  async _minutosBloqueo() {
    const n = parseInt(await this._cfg('seguridad.bloqueoMinutos', '5'), 10);
    return Number.isFinite(n) && n > 0 ? n : 5;
  },

  /* ---------- Empleados ---------- */
  _norm(texto) {
    return String(texto || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  },

  _validarPin(pin) {
    return /^\d{4}$/.test(String(pin || ''));
  },

  async crearEmpleado({ nombre, pin, rol = 'empleado', activo = true }) {
    const nom = String(nombre || '').trim();
    if (!nom) throw new Error('Nombre requerido');
    if (!this._validarPin(pin)) throw new Error('El PIN debe tener 4 dígitos');
    const salt = this._nuevoSalt();
    const now = Date.now();
    return dbSql.put('empleados', {
      nombre: nom,
      nombreNorm: this._norm(nom),
      pinHash: this._hashPin(pin, salt),
      pinSalt: salt,
      rol: rol === 'admin' ? 'admin' : 'empleado',
      activo: activo !== false,
      intentosFallidos: 0,
      bloqueadoHasta: null,
      ultimoAcceso: null,
      creadoEn: now,
      actualizadoEn: now
    });
  },

  async actualizarEmpleado(id, datos) {
    const emp = await dbSql.get('empleados', id);
    if (!emp) throw new Error('Empleado no encontrado');
    const cambios = { actualizadoEn: Date.now() };
    if (datos.nombre !== undefined) {
      const nom = String(datos.nombre).trim();
      if (!nom) throw new Error('Nombre requerido');
      cambios.nombre = nom;
      cambios.nombreNorm = this._norm(nom);
    }
    if (datos.rol !== undefined) cambios.rol = datos.rol === 'admin' ? 'admin' : 'empleado';
    if (datos.activo !== undefined) cambios.activo = !!datos.activo;
    await AHA_AUDIT.sinAuto(() => dbSql.update('empleados', id, cambios));
    await AHA_AUDIT.registrar({
      accion: 'empleado.actualizar',
      entidad: 'empleados',
      entidadId: id,
      detalle: { nombre: cambios.nombre || emp.nombre, rol: cambios.rol || emp.rol, activo: cambios.activo !== undefined ? cambios.activo : emp.activo }
    });
  },

  async resetPin(id, nuevoPin) {
    if (!this._validarPin(nuevoPin)) throw new Error('El PIN debe tener 4 dígitos');
    const emp = await dbSql.get('empleados', id);
    if (!emp) throw new Error('Empleado no encontrado');
    const salt = this._nuevoSalt();
    await AHA_AUDIT.sinAuto(() => dbSql.update('empleados', id, {
      pinHash: this._hashPin(nuevoPin, salt),
      pinSalt: salt,
      intentosFallidos: 0,
      bloqueadoHasta: null,
      actualizadoEn: Date.now()
    }));
    await AHA_AUDIT.registrar({
      accion: 'empleado.reset_pin',
      entidad: 'empleados',
      entidadId: id,
      detalle: { nombre: emp.nombre }
    });
  },

  async desbloquear(id) {
    const emp = await dbSql.get('empleados', id);
    if (!emp) return;
    await AHA_AUDIT.sinAuto(() => dbSql.update('empleados', id, {
      intentosFallidos: 0, bloqueadoHasta: null, actualizadoEn: Date.now()
    }));
    await AHA_AUDIT.registrar({ accion: 'empleado.desbloquear', entidad: 'empleados', entidadId: id, detalle: { nombre: emp.nombre } });
  },

  async _guardarRecuperacion(frase) {
    const salt = this._nuevoSalt();
    const hash = this._hashPin(String(frase || '').trim(), salt);
    await dbSql.put('configuracion', { clave: 'seguridad.recuperacionHash', valor: hash });
    await dbSql.put('configuracion', { clave: 'seguridad.recuperacionSalt', valor: salt });
  },

  _sugerirFraseTexto() {
    const palabras = ['faro', 'luna', 'cobre', 'olivo', 'brisa', 'sauce', 'cactus', 'perla', 'tigre', 'nube', 'roble', 'coral', 'miel', 'pino', 'cobalto', 'trigo'];
    const pick = () => palabras[Math.floor(Math.random() * palabras.length)];
    const n = 1000 + Math.floor(Math.random() * 9000);
    return `${pick()}-${pick()}-${pick()}-${n}`;
  },

  async sembrarDemo() {
    try {
      const existentes = await dbSql.getAll('empleados');
      if (existentes.length > 0) return;
      await this.crearEmpleado({ nombre: 'Ana García', pin: '1234', rol: 'admin' });
      await this.crearEmpleado({ nombre: 'Luis Pérez', pin: '5678', rol: 'admin' });
      await this.crearEmpleado({ nombre: 'Sofía Ramírez', pin: '2468', rol: 'empleado' });
      await this._guardarRecuperacion('AHA Citas demo recuperacion 2026');
    } catch (e) {
      console.warn('No se pudieron crear empleados demo:', e);
    }
  },

  esAdmin() {
    return !!(window.AHA_SESION && window.AHA_SESION.rol === 'admin');
  },

  /* ---------- Arranque / overlay ---------- */
  async iniciar() {
    this._inyectarOverlay();
    this._mostrarOverlay();
    await this._recargarEmpleados();
    this._modo = this._empleados.length ? 'login' : 'setup';
    this._render();
    this._iniciarVigilancia();
    const promesa = new Promise((resolve) => { this._resolver = resolve; });
    return promesa;
  },

  _inyectarOverlay() {
    if (!this._overlay) {
      this._overlay = document.createElement('div');
      this._overlay.id = 'auth-overlay';
      this._overlay.className = 'auth-overlay';
      this._overlay.setAttribute('role', 'dialog');
      this._overlay.setAttribute('aria-modal', 'true');
      this._overlay.setAttribute('aria-label', 'Inicio de sesión');
      document.body.appendChild(this._overlay);
    }
    if (!this._listenersListos) {
      this._listenersListos = true;
      document.addEventListener('keydown', (e) => this._onKeydown(e));
      const actividad = () => {
        if (window.AHA_SESION) this._ultimaActividad = Date.now();
      };
      ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach((ev) => {
        document.addEventListener(ev, actividad, { passive: true, capture: true });
      });
    }
  },

  _mostrarOverlay() {
    if (!this._overlay) return;
    this._overlay.style.display = 'flex';
    const app = document.getElementById('app');
    if (app) { app.style.visibility = 'hidden'; app.setAttribute('aria-hidden', 'true'); }
  },

  _ocultarOverlay() {
    if (this._overlay) this._overlay.style.display = 'none';
    const app = document.getElementById('app');
    if (app) { app.style.visibility = ''; app.removeAttribute('aria-hidden'); }
  },

  _e(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  async _recargarEmpleados() {
    try { this._empleados = await dbSql.getAll('empleados'); } catch (e) { this._empleados = []; }
    this._empleados.sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || '')));
    return this._empleados;
  },

  _empPorId(id) {
    return this._empleados.find((e) => Number(e.id) === Number(id));
  },

  _render() {
    if (!this._overlay) return;
    if (this._desbloqueoTimer) { clearTimeout(this._desbloqueoTimer); this._desbloqueoTimer = null; }
    const modo = this._modo;
    let html = '';
    if (modo === 'setup') html = this._htmlSetup();
    else if (modo === 'setup-listo') html = this._htmlSetupListo();
    else if (modo === 'recuperar') html = this._htmlRecuperar();
    else html = this._htmlLogin();
    this._overlay.innerHTML = html;
    if (modo === 'login' && this._seleccionado) {
      const emp = this._empPorId(this._seleccionado);
      if (emp && emp.bloqueadoHasta && Number(emp.bloqueadoHasta) > Date.now()) {
        const restante = Number(emp.bloqueadoHasta) - Date.now();
        this._desbloqueoTimer = setTimeout(async () => {
          await this._recargarEmpleados();
          if (this._modo === 'login' && Number(this._seleccionado) === Number(emp.id)) this._render();
        }, Math.max(500, restante + 80));
      }
    }
  },

  _htmlLogin() {
    const activos = this._empleados.filter((e) => e.activo !== false && e.activo !== 0);
    const sel = this._seleccionado ? this._empPorId(this._seleccionado) : null;
    const msgs = `${this._error ? `<div class="auth-msg auth-msg-error" role="alert"><i class="bi bi-exclamation-circle-fill"></i><span>${this._e(this._error)}</span></div>` : ''}
      ${this._ok ? `<div class="auth-msg auth-msg-ok" role="status"><i class="bi bi-check-circle-fill"></i><span>${this._e(this._ok)}</span></div>` : ''}`;
    if (!activos.length) {
      return `<div class="auth-card">
        <div class="auth-brand"><svg class="auth-logo" role="img" aria-label="AHA Citas"><use href="#aha-mark"></use></svg><div><strong>AHA Citas</strong><span>Agenda local</span></div></div>
        <h1>Sin empleados activos</h1>
        <p class="auth-sub">Activa o crea un empleado desde Configuración con una cuenta administradora.</p>
        ${msgs}
      </div>`;
    }
    const lista = activos.map((e) => {
      const bloqueado = e.bloqueadoHasta && Number(e.bloqueadoHasta) > Date.now();
      return `<button type="button" class="auth-emp${Number(e.id) === Number(this._seleccionado) ? ' is-selected' : ''}" onclick="AHA_AUTH.seleccionarEmpleado(${Number(e.id)})" aria-pressed="${Number(e.id) === Number(this._seleccionado)}">
        ${avatarHtml(e.nombre, null, 42)}
        <span class="auth-emp-info">
          <strong>${this._e(e.nombre)}</strong>
          <small>${e.rol === 'admin' ? 'Administrador' : 'Empleado'}${bloqueado ? ' · Bloqueado' : ''}</small>
        </span>
        ${bloqueado ? '<i class="bi bi-lock-fill auth-emp-lock"></i>' : ''}
      </button>`;
    }).join('');

    let panel = '';
    if (sel) {
      const bloqueado = sel.bloqueadoHasta && Number(sel.bloqueadoHasta) > Date.now();
      if (bloqueado) {
        const min = Math.max(1, Math.ceil((Number(sel.bloqueadoHasta) - Date.now()) / 60000));
        panel = `<div class="auth-lock" role="status">
          <i class="bi bi-shield-lock-fill"></i>
          <strong>Cuenta bloqueada temporalmente</strong>
          <span>Demasiados intentos fallidos. Vuelve a intentar en ${min} min.</span>
        </div>`;
      } else {
        const dots = [0, 1, 2, 3].map((i) => `<span class="auth-dot${i < this._pin.length ? ' is-filled' : ''}"></span>`).join('');
        const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) =>
          `<button type="button" class="auth-key" onclick="AHA_AUTH._digito('${d}')">${d}</button>`).join('');
        panel = `<div class="auth-pin-panel">
          <div class="auth-pin-title">PIN de ${this._e(sel.nombre)}</div>
          <div class="auth-pin-dots" id="auth-pin-dots" aria-label="${this._pin.length} de 4 dígitos">${dots}</div>
          <div class="auth-keypad">
            ${teclas}
            <button type="button" class="auth-key auth-key-ghost" onclick="AHA_AUTH._limpiarPin()" aria-label="Borrar todo"><i class="bi bi-x-lg"></i></button>
            <button type="button" class="auth-key" onclick="AHA_AUTH._digito('0')">0</button>
            <button type="button" class="auth-key auth-key-ghost" onclick="AHA_AUTH._borrarPin()" aria-label="Borrar último dígito"><i class="bi bi-backspace"></i></button>
          </div>
        </div>`;
      }
    }

    return `<div class="auth-card">
      <div class="auth-brand"><svg class="auth-logo" role="img" aria-label="AHA Citas"><use href="#aha-mark"></use></svg><div><strong>AHA Citas</strong><span>Acceso local · sin internet</span></div></div>
      <h1>${sel ? 'Ingresa tu PIN' : '¿Quién eres?'}</h1>
      <p class="auth-sub">${sel ? 'Tu sesión se bloquea por inactividad para proteger la caja.' : 'Selecciona tu perfil para continuar.'}</p>
      ${msgs}
      <div class="auth-employees" role="group" aria-label="Empleados">${lista}</div>
      ${panel}
      <div class="auth-foot">
        ${sel ? '<button type="button" class="auth-link" onclick="AHA_AUTH.seleccionarEmpleado(null)"><i class="bi bi-arrow-left"></i> Cambiar usuario</button>' : ''}
        <button type="button" class="auth-link" onclick="AHA_AUTH.abrirRecuperacion()"><i class="bi bi-key"></i> Recuperar administrador</button>
      </div>
    </div>`;
  },

  _htmlSetup() {
    const frase = this._sugerirFraseTexto();
    return `<div class="auth-card auth-card-wide">
      <div class="auth-brand"><svg class="auth-logo" role="img" aria-label="AHA Citas"><use href="#aha-mark"></use></svg><div><strong>AHA Citas</strong><span>Configuración inicial</span></div></div>
      <h1>Configura tu negocio</h1>
      <p class="auth-sub">Crea los dos administradores obligatorios y una frase de recuperación de al menos 20 caracteres.</p>
      <div id="auth-error" class="auth-msg auth-msg-error" role="alert" style="${this._error ? '' : 'display:none'}"><i class="bi bi-exclamation-circle-fill"></i><span>${this._e(this._error)}</span></div>
      <form class="auth-form" onsubmit="event.preventDefault(); AHA_AUTH.crearSetup()">
        <div class="auth-form-grid">
          <fieldset class="auth-fieldset">
            <legend>Administrador 1</legend>
            <label for="auth-a1-nombre">Nombre</label>
            <input id="auth-a1-nombre" class="input-ds w-full" type="text" autocomplete="off" placeholder="Ej. Ana García">
            <label for="auth-a1-pin">PIN (4 dígitos)</label>
            <input id="auth-a1-pin" class="input-ds w-full" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" autocomplete="new-password" placeholder="••••">
          </fieldset>
          <fieldset class="auth-fieldset">
            <legend>Administrador 2</legend>
            <label for="auth-a2-nombre">Nombre</label>
            <input id="auth-a2-nombre" class="input-ds w-full" type="text" autocomplete="off" placeholder="Ej. Luis Pérez">
            <label for="auth-a2-pin">PIN (4 dígitos)</label>
            <input id="auth-a2-pin" class="input-ds w-full" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" autocomplete="new-password" placeholder="••••">
          </fieldset>
        </div>
        <label for="auth-frase">Frase de recuperación (mín. 20 caracteres)</label>
        <div class="auth-phrase-row">
          <input id="auth-frase" class="input-ds w-full" type="text" autocomplete="off" value="${this._e(frase)}" minlength="20">
          <button type="button" class="btn-ds btn-ds-ghost" onclick="AHA_AUTH._sugerirFrase()"><i class="bi bi-shuffle"></i> Sugerir</button>
        </div>
        <p class="auth-hint">Guárdala en un lugar seguro. Solo se guarda su hash; sin ella no podrás recuperar a los administradores.</p>
        <button type="submit" class="btn-ds btn-ds-primary auth-submit" ${this._procesando ? 'disabled' : ''}><i class="bi bi-shield-check"></i> Crear administradores</button>
      </form>
    </div>`;
  },

  _htmlSetupListo() {
    const s = this._setup || {};
    return `<div class="auth-card">
      <div class="auth-brand"><svg class="auth-logo" role="img" aria-label="AHA Citas"><use href="#aha-mark"></use></svg><div><strong>AHA Citas</strong><span>Todo listo</span></div></div>
      <h1>Guarda tu frase</h1>
      <p class="auth-sub">Esta es la única vez que se muestra. Anótala en un lugar seguro.</p>
      <div class="auth-phrase-box" id="auth-frase-final">${this._e(s.frase || '')}</div>
      <p class="auth-hint">Se crearon los administradores ${this._e(s.nombre1 || '')} y ${this._e(s.nombre2 || '')}. Entrarás como ${this._e(s.nombre1 || '')}.</p>
      <button type="button" class="btn-ds btn-ds-primary auth-submit" onclick="AHA_AUTH.activarSetup()"><i class="bi bi-box-arrow-in-right"></i> Ya la guardé, entrar</button>
    </div>`;
  },

  _htmlRecuperar() {
    const admins = this._empleados.filter((e) => e.rol === 'admin' && e.activo !== false && e.activo !== 0);
    return `<div class="auth-card">
      <div class="auth-brand"><svg class="auth-logo" role="img" aria-label="AHA Citas"><use href="#aha-mark"></use></svg><div><strong>AHA Citas</strong><span>Recuperación</span></div></div>
      <h1>Recuperar administrador</h1>
      <p class="auth-sub">Usa la frase de recuperación para restablecer el PIN de una cuenta administradora.</p>
      <div id="auth-error" class="auth-msg auth-msg-error" role="alert" style="${this._error ? '' : 'display:none'}"><i class="bi bi-exclamation-circle-fill"></i><span>${this._e(this._error)}</span></div>
      <form class="auth-form" onsubmit="event.preventDefault(); AHA_AUTH.recuperar()">
        <label for="auth-rec-emp">Administrador</label>
        <select id="auth-rec-emp" class="input-ds w-full">
          ${admins.map((e) => `<option value="${Number(e.id)}">${this._e(e.nombre)}</option>`).join('')}
        </select>
        <label for="auth-rec-frase">Frase de recuperación</label>
        <input id="auth-rec-frase" class="input-ds w-full" type="text" autocomplete="off">
        <label for="auth-rec-pin">Nuevo PIN (4 dígitos)</label>
        <input id="auth-rec-pin" class="input-ds w-full" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" placeholder="••••">
        <button type="submit" class="btn-ds btn-ds-primary auth-submit" ${this._procesando ? 'disabled' : ''}><i class="bi bi-key-fill"></i> Restablecer PIN</button>
        <button type="button" class="btn-ds btn-ds-ghost auth-submit" onclick="AHA_AUTH.volverLogin()">Volver al inicio</button>
      </form>
    </div>`;
  },

  /* ---------- Interacción login ---------- */
  async seleccionarEmpleado(id) {
    this._seleccionado = id ? Number(id) : null;
    this._pin = '';
    this._error = '';
    this._ok = '';
    await this._recargarEmpleados();
    this._render();
  },

  _pintarDots() {
    const cont = document.getElementById('auth-pin-dots');
    if (!cont) return;
    cont.setAttribute('aria-label', `${this._pin.length} de 4 dígitos`);
    cont.querySelectorAll('.auth-dot').forEach((d, i) => d.classList.toggle('is-filled', i < this._pin.length));
  },

  _digito(d) {
    if (this._procesando || !this._seleccionado) return;
    if (this._pin.length >= 4) return;
    this._pin += String(d);
    this._pintarDots();
    if (this._pin.length === 4) this._enviarPin();
  },

  _borrarPin() {
    if (this._procesando) return;
    this._pin = this._pin.slice(0, -1);
    this._pintarDots();
  },

  _limpiarPin() {
    if (this._procesando) return;
    this._pin = '';
    this._pintarDots();
  },

  _onKeydown(e) {
    if (!this._overlay || this._overlay.style.display === 'none') return;
    if (this._modo !== 'login' || !this._seleccionado) return;
    const tag = (e.target && e.target.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); this._digito(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); this._borrarPin(); }
    else if (e.key === 'Escape') { e.preventDefault(); this._limpiarPin(); }
  },

  async _enviarPin() {
    if (this._procesando) return;
    this._procesando = true;
    const empId = this._seleccionado;
    const pin = this._pin;
    const res = await this.iniciarSesion(empId, pin);
    this._procesando = false;
    this._pin = '';
    if (res.ok) return;
    this._error = res.mensaje || 'No se pudo iniciar sesión';
    await this._recargarEmpleados();
    this._render();
  },

  async iniciarSesion(empleadoId, pin) {
    if (!this._validarPin(pin)) return { ok: false, mensaje: 'Ingresa un PIN de 4 dígitos' };
    const emp = await dbSql.get('empleados', empleadoId);
    if (!emp || emp.activo === false || emp.activo === 0) return { ok: false, mensaje: 'Empleado inactivo o inexistente' };
    const now = Date.now();
    if (emp.bloqueadoHasta && Number(emp.bloqueadoHasta) > now) {
      const min = Math.max(1, Math.ceil((Number(emp.bloqueadoHasta) - now) / 60000));
      return { ok: false, mensaje: `Cuenta bloqueada. Intenta en ${min} min.` };
    }
    const hash = this._hashPin(pin, emp.pinSalt || '');
    if (hash !== emp.pinHash) {
      const max = await this._intentosMax();
      const fallos = (Number(emp.intentosFallidos) || 0) + 1;
      if (fallos >= max) {
        const minBloqueo = await this._minutosBloqueo();
        const hasta = now + minBloqueo * 60000;
        await AHA_AUDIT.sinAuto(() => dbSql.update('empleados', emp.id, {
          intentosFallidos: fallos, bloqueadoHasta: hasta, actualizadoEn: now
        }));
        await AHA_AUDIT.registrar({
          empleadoId: emp.id, empleadoNombre: emp.nombre,
          accion: 'auth.bloqueo', entidad: 'empleados', entidadId: emp.id,
          detalle: { intentos: fallos, bloqueadoMinutos: minBloqueo }
        });
        return { ok: false, mensaje: `PIN incorrecto. Cuenta bloqueada por ${minBloqueo} min.` };
      }
      await AHA_AUDIT.sinAuto(() => dbSql.update('empleados', emp.id, {
        intentosFallidos: fallos, actualizadoEn: now
      }));
      await AHA_AUDIT.registrar({
        empleadoId: emp.id, empleadoNombre: emp.nombre,
        accion: 'auth.fallo', entidad: 'empleados', entidadId: emp.id,
        detalle: { intentos: fallos, restantes: max - fallos }
      });
      return { ok: false, mensaje: `PIN incorrecto. Te ${max - fallos === 1 ? 'queda 1 intento' : 'quedan ' + (max - fallos) + ' intentos'}.` };
    }

    await AHA_AUDIT.sinAuto(() => dbSql.update('empleados', emp.id, {
      intentosFallidos: 0, bloqueadoHasta: null, ultimoAcceso: now, actualizadoEn: now
    }));
    await this._activarSesion(emp, { via: 'pin' });
    return { ok: true };
  },

  async _activarSesion(emp, detalle) {
    window.AHA_SESION = { id: emp.id, nombre: emp.nombre, rol: emp.rol || 'empleado' };
    this._ultimaActividad = Date.now();
    this._pin = '';
    this._error = '';
    this._ok = '';
    this._seleccionado = null;
    this._modo = 'login';
    await AHA_AUDIT.registrar({
      accion: 'auth.login', entidad: 'empleados', entidadId: emp.id,
      detalle: Object.assign({ nombre: emp.nombre, rol: emp.rol || 'empleado' }, detalle || {})
    });
    this._ocultarOverlay();
    document.dispatchEvent(new CustomEvent('sesion-cambiada'));
    this._resolverListo();
  },

  _resolverListo() {
    if (typeof this._resolver === 'function') {
      const r = this._resolver;
      this._resolver = null;
      r(true);
    }
  },

  /* ---------- Setup inicial ---------- */
  _sugerirFrase() {
    const el = document.getElementById('auth-frase');
    if (el) { el.value = this._sugerirFraseTexto(); el.focus(); }
  },

  _mostrarError(mensaje) {
    this._error = mensaje || '';
    const el = document.getElementById('auth-error');
    if (el) {
      el.style.display = mensaje ? '' : 'none';
      const span = el.querySelector('span');
      if (span) span.textContent = mensaje || '';
    }
  },

  async crearSetup() {
    if (this._procesando) return;
    const n1 = document.getElementById('auth-a1-nombre')?.value.trim() || '';
    const p1 = document.getElementById('auth-a1-pin')?.value.trim() || '';
    const n2 = document.getElementById('auth-a2-nombre')?.value.trim() || '';
    const p2 = document.getElementById('auth-a2-pin')?.value.trim() || '';
    const frase = document.getElementById('auth-frase')?.value.trim() || '';
    if (!n1 || !n2) return this._mostrarError('Escribe el nombre de los dos administradores.');
    if (this._norm(n1) === this._norm(n2)) return this._mostrarError('Los administradores deben ser personas distintas.');
    if (!this._validarPin(p1) || !this._validarPin(p2)) return this._mostrarError('Cada PIN debe tener exactamente 4 dígitos.');
    if (p1 === p2) return this._mostrarError('Usa un PIN distinto para cada administrador.');
    if (frase.length < 20) return this._mostrarError('La frase de recuperación debe tener al menos 20 caracteres.');
    this._procesando = true;
    this._mostrarError('');
    try {
      const ids = await AHA_AUDIT.sinAuto(async () => {
        const a = await this.crearEmpleado({ nombre: n1, pin: p1, rol: 'admin' });
        const b = await this.crearEmpleado({ nombre: n2, pin: p2, rol: 'admin' });
        await this._guardarRecuperacion(frase);
        return { a, b };
      });
      this._setup = { id1: ids.a, nombre1: n1, nombre2: n2, frase };
      await AHA_AUDIT.registrar({
        accion: 'auth.setup_inicial',
        entidad: 'empleados',
        entidadId: ids.a,
        detalle: { administradores: [n1, n2] }
      });
      this._modo = 'setup-listo';
      this._error = '';
      await this._recargarEmpleados();
      this._procesando = false;
      this._render();
    } catch (e) {
      this._procesando = false;
      this._mostrarError(e.message || 'No se pudo completar la configuración.');
    }
  },

  async activarSetup() {
    if (!this._setup) return;
    const emp = await dbSql.get('empleados', this._setup.id1);
    if (!emp) { this._modo = 'login'; this._render(); return; }
    await AHA_AUDIT.sinAuto(() => dbSql.update('empleados', emp.id, { ultimoAcceso: Date.now() }));
    await this._activarSesion(emp, { via: 'setup_inicial', primerArranque: true });
    this._setup = null;
  },

  /* ---------- Recuperación ---------- */
  abrirRecuperacion() {
    this._modo = 'recuperar';
    this._error = '';
    this._ok = '';
    this._render();
  },

  volverLogin() {
    this._modo = 'login';
    this._error = '';
    this._render();
  },

  async recuperar() {
    if (this._procesando) return;
    const empId = Number(document.getElementById('auth-rec-emp')?.value);
    const frase = document.getElementById('auth-rec-frase')?.value.trim() || '';
    const pin = document.getElementById('auth-rec-pin')?.value.trim() || '';
    if (!empId) return this._mostrarError('Selecciona un administrador.');
    if (!frase) return this._mostrarError('Escribe la frase de recuperación.');
    if (!this._validarPin(pin)) return this._mostrarError('El nuevo PIN debe tener 4 dígitos.');
    const hashGuardado = await this._cfg('seguridad.recuperacionHash', '');
    const saltGuardado = await this._cfg('seguridad.recuperacionSalt', '');
    if (!hashGuardado || !saltGuardado || this._hashPin(frase, saltGuardado) !== hashGuardado) {
      await AHA_AUDIT.registrar({
        empleadoId: empId, empleadoNombre: 'Sistema', accion: 'auth.recuperacion_fallida',
        entidad: 'empleados', entidadId: empId, detalle: {}
      });
      return this._mostrarError('La frase de recuperación no coincide.');
    }
    this._procesando = true;
    try {
      const emp = await dbSql.get('empleados', empId);
      if (!emp || emp.rol !== 'admin') throw new Error('La cuenta no es administradora.');
      const salt = this._nuevoSalt();
      await AHA_AUDIT.sinAuto(() => dbSql.update('empleados', empId, {
        pinHash: this._hashPin(pin, salt), pinSalt: salt,
        intentosFallidos: 0, bloqueadoHasta: null, actualizadoEn: Date.now()
      }));
      await AHA_AUDIT.registrar({
        empleadoId: empId, empleadoNombre: 'Sistema', accion: 'auth.recuperar',
        entidad: 'empleados', entidadId: empId, detalle: { nombre: emp.nombre }
      });
      this._procesando = false;
      await this._recargarEmpleados();
      this._modo = 'login';
      this._seleccionado = empId;
      this._pin = '';
      this._error = '';
      this._ok = 'PIN restablecido. Ya puedes entrar.';
      this._render();
    } catch (e) {
      this._procesando = false;
      this._mostrarError(e.message || 'No se pudo restablecer el PIN.');
    }
  },

  /* ---------- Sesión / bloqueo ---------- */
  _iniciarVigilancia() {
    if (this._vigilancia) return;
    this._vigilancia = setInterval(() => this._revisarInactividad(), 5000);
  },

  async _revisarInactividad() {
    if (!window.AHA_SESION) return;
    const min = await this._minutosSesion();
    if (Date.now() - this._ultimaActividad > min * 60000) {
      this.bloquear('expiracion');
    }
  },

  async cerrarSesion() {
    await this.bloquear('manual');
  },

  async bloquear(motivo) {
    if (!window.AHA_SESION) return;
    const sesion = window.AHA_SESION;
    try {
      await AHA_AUDIT.registrar({
        empleadoId: sesion.id, empleadoNombre: sesion.nombre,
        accion: motivo === 'expiracion' ? 'auth.expiro' : 'auth.logout',
        entidad: 'empleados', entidadId: sesion.id,
        detalle: { motivo: motivo || 'manual' }
      });
    } catch (e) { /* no bloquear el cierre por auditoría */ }
    window.AHA_SESION = null;
    this._pin = '';
    this._seleccionado = null;
    this._modo = 'login';
    this._error = motivo === 'expiracion' ? 'Sesión bloqueada por inactividad. Ingresa tu PIN para continuar.' : '';
    this._ok = motivo === 'manual' ? 'Sesión cerrada. Otro empleado puede ingresar.' : '';
    document.dispatchEvent(new CustomEvent('sesion-cambiada'));
    this._mostrarOverlay();
    await this._recargarEmpleados();
    this._render();
  }
};
