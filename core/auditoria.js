/* ============================================================
 * AHA Citas — Auditoría
 * ------------------------------------------------------------
 * Registro append-only de todo lo que modifica la base.
 * - `registrar()` guarda un evento con el empleado de la sesión.
 * - `_auto()` lo llama dbSql después de cada escritura.
 * - `sinAuto(fn)` agrupa operaciones masivas (backup, seed) y
 *   evita miles de eventos automáticos.
 * - Nunca guarda PINs, hashes, salts ni contraseñas.
 * ============================================================ */
window.AHA_AUDIT = {
  _silenciar: 0,

  /* Claves que nunca deben llegar al detalle. */
  _CLAVES_PROHIBIDAS: new Set([
    'pin', 'pinHash', 'pinSalt', 'password', 'contrasena', 'contraseña',
    'recuperacionHash', 'recuperacionSalt', 'frase', 'fraseRecuperacion',
    'token', 'qrToken', 'secret', 'secreto'
  ]),

  sinAuto(fn) {
    this._silenciar++;
    const terminar = () => { this._silenciar = Math.max(0, this._silenciar - 1); };
    try {
      const r = fn();
      if (r && typeof r.then === 'function') return r.then((v) => { terminar(); return v; }, (e) => { terminar(); throw e; });
      terminar();
      return r;
    } catch (e) {
      terminar();
      throw e;
    }
  },

  _silenciado() {
    return this._silenciar > 0;
  },

  async _registrarSeguro(evt) {
    try {
      return await this.registrar(evt);
    } catch (e) {
      console.warn('No se pudo escribir auditoría:', e);
      return null;
    }
  },

  _limpiar(valor, profundidad) {
    const nivel = profundidad || 0;
    if (valor === null || valor === undefined) return valor;
    if (typeof valor === 'string') return valor.length > 600 ? valor.slice(0, 600) + '…' : valor;
    if (typeof valor === 'number' || typeof valor === 'boolean') return valor;
    if (nivel > 3) return '[…]';
    if (Array.isArray(valor)) return valor.slice(0, 30).map((v) => this._limpiar(v, nivel + 1));
    if (typeof valor === 'object') {
      const out = {};
      for (const clave of Object.keys(valor)) {
        if (this._CLAVES_PROHIBIDAS.has(clave)) continue;
        if (/hash|salt/i.test(clave)) continue;
        out[clave] = this._limpiar(valor[clave], nivel + 1);
      }
      return out;
    }
    return String(valor);
  },

  /* Resumen legible y sin datos sensibles para el log automático. */
  _resumenAuto(tabla, accion, objeto, cambios) {
    const o = objeto || {};
    const resumen = {
      tabla,
      accion,
      cambios: cambios ? Object.keys(cambios).filter((k) => !/hash|salt|pin/i.test(k)) : undefined
    };
    const campos = {
      clientes: ['nombre', 'telefono'],
      servicios: ['nombre', 'categoria', 'precio', 'activo'],
      profesionales: ['nombre', 'especialidad', 'activo'],
      citas: ['clienteNombre', 'servicioNombre', 'fecha', 'hora', 'estado', 'monto', 'montoCentavos'],
      pagos: ['citaId', 'tipo', 'monto', 'montoCentavos', 'metodo', 'fechaOperativa'],
      empleados: ['nombre', 'rol', 'activo'],
      caja_dias: ['fechaOperativa', 'abiertaPorNombre', 'cerradaPorNombre', 'fondo', 'fondoCentavos', 'contado', 'contadoCentavos', 'diferencia', 'diferenciaCentavos'],
      configuracion: ['clave', 'valor'],
      notificaciones: ['tipo', 'titulo', 'leida'],
      historial: ['clienteId', 'tipo', 'descripcion'],
      caja_participacion: ['fechaOperativa', 'empleadoId']
    };
    const lista = campos[tabla] || [];
    const datos = {};
    for (const k of lista) {
      if (o[k] !== undefined && o[k] !== null && o[k] !== '') datos[k] = o[k];
    }
    if (tabla === 'configuracion' && o.clave && /recuperacion|seed_done/i.test(String(o.clave))) {
      delete datos.valor;
    }
    if (Object.keys(datos).length) resumen.datos = this._limpiar(datos);
    return resumen;
  },

  async _auto(accion, tabla, entidadId, extra) {
    if (this._silenciado() || tabla === 'auditoria' || !window.dbSql) return null;
    const detalle = this._resumenAuto(tabla, accion, extra && extra.objeto, extra && extra.cambios);
    if (extra && extra.conteo !== undefined) detalle.registros = extra.conteo;
    return this._registrarSeguro({
      accion: `${tabla}.${accion}`,
      entidad: tabla,
      entidadId,
      detalle
    });
  },

  /* Registro explícito: auth, caja, backup, exportaciones, etc. */
  async registrar(evt) {
    if (!window.dbSql) return null;
    const sesion = window.AHA_SESION || {};
    const detalle = evt.detalle === undefined || evt.detalle === null
      ? null
      : (typeof evt.detalle === 'string' ? evt.detalle : JSON.stringify(this._limpiar(evt.detalle)));
    const row = {
      empleadoId: evt.empleadoId !== undefined ? evt.empleadoId : (sesion.id || null),
      empleadoNombre: evt.empleadoNombre !== undefined ? evt.empleadoNombre : (sesion.nombre || 'Sistema'),
      accion: String(evt.accion || 'evento'),
      entidad: evt.entidad || null,
      entidadId: evt.entidadId !== undefined && evt.entidadId !== null ? String(evt.entidadId) : null,
      detalle: detalle && detalle.length > 4000 ? detalle.slice(0, 4000) + '…' : detalle,
      creadoEn: Date.now()
    };
    return window.dbSql.put('auditoria', row);
  },

  /* Variante que silencia el auto-log interno y guarda un solo evento. */
  async conEvento(meta, fn) {
    const r = await this.sinAuto(fn);
    await this._registrarSeguro(meta);
    return r;
  },

  /* Limpieza opcional por retención (se ejecuta al arrancar). */
  async purgarAntiguos() {
    try {
      const cfg = await window.dbSql.first('configuracion', 'clave', 'auditoria.retenerDias');
      const dias = Math.max(1, parseInt(cfg && cfg.valor, 10) || 180);
      const limite = Date.now() - dias * 86400000;
      const r = await window.dbSql.exec('DELETE FROM auditoria WHERE creadoEn < ?', [limite]);
      if (r && r.changes > 0) {
        await this.sinAuto(() => this.registrar({
          accion: 'auditoria.purgar',
          entidad: 'auditoria',
          detalle: { eliminados: r.changes, retenerDias: dias },
          empleadoNombre: 'Sistema'
        }));
      }
      return r ? r.changes : 0;
    } catch (e) {
      return 0;
    }
  }
};
