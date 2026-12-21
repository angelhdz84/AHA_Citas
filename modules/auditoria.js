/* ============================================================
 * AHA Citas — Auditoría (solo administradores)
 * ------------------------------------------------------------
 * Lista append-only de todo lo que pasa en la base:
 * - Escrituras automáticas (dbSql) y eventos semánticos.
 * - Filtros SQL con paginación LIMIT/OFFSET.
 * - Exporta CSV/JSON para revisión externa.
 * ============================================================ */
window.mod_auditoria = {
  desde: '',
  hasta: '',
  empleado: '',
  entidad: '',
  accion: '',
  texto: '',
  pagina: 0,
  _porPagina: 25,
  _total: 0,
  _init: false,

  _esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  _isoLocal(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },

  async _fechasBase() {
    const ahora = new Date();
    const hoy = this._isoLocal(ahora);
    const base = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const hace7 = new Date(base);
    hace7.setDate(base.getDate() - 6);
    return { hoy, hace7: this._isoLocal(hace7) };
  },

  async _inicializarFiltros() {
    if (this._init) return;
    this._init = true;
    const { hoy, hace7 } = await this._fechasBase();
    this.desde = hace7;
    this.hasta = hoy;
  },

  _rangoMs() {
    const desde = this.desde ? new Date(this.desde + 'T00:00:00').getTime() : null;
    let hasta = null;
    if (this.hasta) {
      const h = new Date(this.hasta + 'T00:00:00');
      h.setDate(h.getDate() + 1);
      hasta = h.getTime();
    }
    return { desde, hasta };
  },

  _where() {
    const { desde, hasta } = this._rangoMs();
    const cond = [];
    const params = [];
    if (desde !== null && !Number.isNaN(desde)) { cond.push('creadoEn >= ?'); params.push(desde); }
    if (hasta !== null && !Number.isNaN(hasta)) { cond.push('creadoEn < ?'); params.push(hasta); }
    if (this.empleado) { cond.push('empleadoNombre = ?'); params.push(this.empleado); }
    if (this.entidad) { cond.push('entidad = ?'); params.push(this.entidad); }
    if (this.accion) { cond.push('accion = ?'); params.push(this.accion); }
    if (this.texto) {
      const q = '%' + this.texto.replace(/[%_]/g, '') + '%';
      cond.push('(accion LIKE ? OR empleadoNombre LIKE ? OR entidadId LIKE ? OR detalle LIKE ?)');
      params.push(q, q, q, q);
    }
    return { sql: cond.length ? ' WHERE ' + cond.join(' AND ') : '', params };
  },

  _icono(accion) {
    const a = String(accion || '');
    if (a.startsWith('auth.login') || a.startsWith('auth.setup')) return { i: 'bi-box-arrow-in-right', c: '#047857', bg: '#ECFDF5' };
    if (a.startsWith('auth.fallo') || a.startsWith('auth.bloqueo') || a.startsWith('auth.recuperacion_fallida')) return { i: 'bi-shield-exclamation', c: '#B91C1C', bg: '#FEF2F2' };
    if (a.startsWith('auth.')) return { i: 'bi-box-arrow-right', c: '#B45309', bg: '#FFFBEB' };
    if (a.startsWith('citas.')) return { i: 'bi-calendar-event-fill', c: '#0284C7', bg: '#EFF6FF' };
    if (a.startsWith('pagos.')) return { i: 'bi-cash-coin', c: '#047857', bg: '#ECFDF5' };
    if (a.startsWith('caja_dias.') || a.startsWith('caja_participacion.')) return { i: 'bi-safe2', c: '#B45309', bg: '#FFFBEB' };
    if (a.startsWith('clientes.')) return { i: 'bi-people-fill', c: '#7C3AED', bg: '#F5F3FF' };
    if (a.startsWith('servicios.')) return { i: 'bi-tags-fill', c: '#B45309', bg: '#FFFBEB' };
    if (a.startsWith('profesionales.')) return { i: 'bi-person-badge-fill', c: '#7C3AED', bg: '#F5F3FF' };
    if (a.startsWith('empleados.') || a.startsWith('empleado.')) return { i: 'bi-person-badge', c: '#7C3AED', bg: '#F5F3FF' };
    if (a.startsWith('backup.')) return { i: 'bi-archive-fill', c: '#0284C7', bg: '#EFF6FF' };
    if (a.startsWith('auditoria.')) return { i: 'bi-shield-check', c: '#7C3AED', bg: '#F5F3FF' };
    if (a.startsWith('configuracion.') || a.startsWith('datos.')) return { i: 'bi-gear-fill', c: '#6B7280', bg: '#F3F4F6' };
    if (a.startsWith('notificaciones.') || a.startsWith('historial.')) return { i: 'bi-bell-fill', c: '#B45309', bg: '#FFFBEB' };
    return { i: 'bi-activity', c: '#6B7280', bg: '#F3F4F6' };
  },

  _titulo(accion) {
    const mapa = {
      'auth.login': 'Inicio de sesión',
      'auth.logout': 'Cierre de sesión',
      'auth.expiro': 'Sesión expirada por inactividad',
      'auth.fallo': 'Intento de PIN fallido',
      'auth.bloqueo': 'Cuenta bloqueada por intentos',
      'auth.recuperar': 'PIN restablecido con recuperación',
      'auth.recuperacion_fallida': 'Frase de recuperación inválida',
      'empleado.actualizar': 'Empleado actualizado',
      'empleado.reset_pin': 'PIN de empleado restablecido',
      'empleado.desbloquear': 'Empleado desbloqueado',
      'empleados.guardar': 'Empleado guardado',
      'empleados.actualizar': 'Empleado actualizado',
      'empleados.eliminar': 'Empleado eliminado',
      'backup.exportar': 'Backup exportado',
      'backup.importar': 'Backup importado',
      'datos.limpiar': 'Datos limpiados',
      'datos.recargar_demo': 'Datos demo recargados',
      'auditoria.exportar': 'Auditoría exportada',
      'auditoria.purgar': 'Auditoría depurada por retención',
      'citas.guardar': 'Cita guardada',
      'citas.actualizar': 'Cita actualizada',
      'citas.eliminar': 'Cita eliminada',
      'citas.limpiar': 'Citas limpiadas',
      'pagos.guardar': 'Pago registrado',
      'pagos.actualizar': 'Pago actualizado',
      'pagos.eliminar': 'Pago eliminado',
      'caja_dias.guardar': 'Caja guardada',
      'caja_dias.actualizar': 'Caja actualizada',
      'clientes.guardar': 'Cliente guardado',
      'clientes.actualizar': 'Cliente actualizado',
      'clientes.eliminar': 'Cliente eliminado',
      'servicios.guardar': 'Servicio guardado',
      'servicios.actualizar': 'Servicio actualizado',
      'servicios.eliminar': 'Servicio eliminado',
      'profesionales.guardar': 'Profesional guardado',
      'profesionales.actualizar': 'Profesional actualizado',
      'profesionales.eliminar': 'Profesional eliminado',
      'configuracion.guardar': 'Configuración guardada',
      'configuracion.limpiar': 'Configuración limpiada'
    };
    if (mapa[accion]) return mapa[accion];
    const partes = String(accion || 'evento').split('.');
    if (partes.length === 2) {
      const verbo = {
        guardar: 'guardado', actualizar: 'actualizado', eliminar: 'eliminado', limpiar: 'limpiado'
      }[partes[1]] || partes[1];
      return partes[0] + ' ' + verbo;
    }
    return accion || 'Evento';
  },

  async _catalogos() {
    const [emps, ents, accs] = await Promise.all([
      dbSql.query("SELECT DISTINCT empleadoNombre AS v FROM auditoria WHERE empleadoNombre IS NOT NULL AND empleadoNombre != '' ORDER BY empleadoNombre", []),
      dbSql.query("SELECT DISTINCT entidad AS v FROM auditoria WHERE entidad IS NOT NULL AND entidad != '' ORDER BY entidad", []),
      dbSql.query("SELECT DISTINCT accion AS v FROM auditoria ORDER BY accion", [])
    ]);
    return {
      empleados: emps.map((r) => r.v),
      entidades: ents.map((r) => r.v),
      acciones: accs.map((r) => r.v)
    };
  },

  async _kpis() {
    const hoy = this._isoLocal(new Date());
    const [y, m, d] = hoy.split('-').map(Number);
    const inicio = new Date(y, (m || 1) - 1, d || 1).getTime();
    const fin = new Date(y, (m || 1) - 1, (d || 1) + 1).getTime();
    const { sql, params } = this._where();
    const [hoyRow, fallosRow, periodoRow, ultimoRow] = await Promise.all([
      dbSql.query('SELECT COUNT(*) AS n FROM auditoria WHERE creadoEn >= ? AND creadoEn < ?', [inicio, fin]),
      dbSql.query("SELECT COUNT(*) AS n FROM auditoria WHERE creadoEn >= ? AND creadoEn < ? AND (accion LIKE 'auth.fallo%' OR accion LIKE 'auth.bloqueo%' OR accion LIKE 'auth.recuperacion_fallida%')", [inicio, fin]),
      dbSql.query('SELECT COUNT(*) AS n FROM auditoria' + sql, params),
      dbSql.query('SELECT MAX(creadoEn) AS t FROM auditoria', [])
    ]);
    return {
      hoy: Number(hoyRow[0]?.n || 0),
      fallos: Number(fallosRow[0]?.n || 0),
      periodo: Number(periodoRow[0]?.n || 0),
      ultimo: Number(ultimoRow[0]?.t || 0)
    };
  },

  async render() {
    if (!window.AHA_SESION || window.AHA_SESION.rol !== 'admin') {
      return `<div class="card-ds p-8 text-center">
        <i class="bi bi-shield-lock" style="font-size:32px;color:#9CA3AF;display:block;margin-bottom:8px"></i>
        <p class="text-sm font-semibold" style="color:#374151">Solo administradores</p>
        <p class="text-xs mt-1" style="color:#6B7280">La auditoría está disponible para cuentas con rol de administrador.</p>
      </div>`;
    }
    await this._inicializarFiltros();
    const { sql, params } = this._where();
    const [{ empleados, entidades, acciones }, kpis] = await Promise.all([this._catalogos(), this._kpis()]);
    const total = kpis.periodo;
    this._total = total;
    const maxPag = Math.max(0, Math.ceil(total / this._porPagina) - 1);
    if (this.pagina > maxPag) this.pagina = maxPag;
    const offset = this.pagina * this._porPagina;
    const filas = await dbSql.query(
      'SELECT * FROM auditoria' + sql + ' ORDER BY creadoEn DESC, id DESC LIMIT ? OFFSET ?',
      params.concat([this._porPagina, offset])
    );

    const opt = (lista, actual) => lista.map((v) => `<option value="${this._esc(v)}" ${v === actual ? 'selected' : ''}>${this._esc(v)}</option>`).join('');

    let listaHtml = '';
    if (!filas.length) {
      listaHtml = `<div class="empty-state">
        <div class="empty-state-icon" style="background:#F3F4F6"><i class="bi bi-shield-check" style="color:#9CA3AF"></i></div>
        <p class="empty-state-title">Sin eventos</p>
        <p class="empty-state-desc">No hay registros de auditoría con estos filtros.</p>
      </div>`;
    } else {
      let diaActual = '';
      const bloques = [];
      for (const f of filas) {
        const fecha = new Date(Number(f.creadoEn) || 0);
        const dia = this._isoLocal(fecha);
        if (dia !== diaActual) {
          diaActual = dia;
          const etiqueta = fecha.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
          bloques.push(`<div class="aud-day">${this._esc(etiqueta)}</div>`);
        }
        const meta = this._icono(f.accion);
        const hora = fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
        let detalle = '';
        if (f.detalle) {
          let pretty = f.detalle;
          try { pretty = JSON.stringify(JSON.parse(f.detalle), null, 2); } catch (e) { /* texto plano */ }
          detalle = `<details style="margin-top:6px">
            <summary style="font-size:11px;font-weight:600;color:#1a6b4c;cursor:pointer">Ver detalle</summary>
            <div class="aud-detail">${this._esc(pretty)}</div>
          </details>`;
        }
        const entidadRef = f.entidad ? `${this._esc(f.entidad)}${f.entidadId ? ' #' + this._esc(f.entidadId) : ''}` : '';
        bloques.push(`<div class="aud-row">
          <span class="aud-icon" style="background:${meta.bg};color:${meta.c}"><i class="bi ${meta.i}"></i></span>
          <div class="aud-main">
            <div class="aud-title">${this._esc(this._titulo(f.accion))}</div>
            <div class="aud-meta">
              <span><i class="bi bi-clock" style="margin-right:3px"></i>${hora}</span>
              <span><i class="bi bi-person" style="margin-right:3px"></i>${this._esc(f.empleadoNombre || 'Sistema')}</span>
              ${entidadRef ? `<span><i class="bi bi-hash" style="margin-right:2px"></i>${entidadRef}</span>` : ''}
              <span style="font-family:ui-monospace,monospace;color:#9CA3AF">${this._esc(f.accion)}</span>
            </div>
            ${detalle}
          </div>
        </div>`);
      }
      listaHtml = bloques.join('');
    }

    const fmtUltimo = kpis.ultimo
      ? new Date(kpis.ultimo).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
      : '—';

    return `
      <style>
        .aud-kpi-grid { display:grid; grid-template-columns:repeat(4, 1fr); gap:12px; }
        @media (max-width: 760px) { .aud-kpi-grid { grid-template-columns:repeat(2, 1fr); } }
      </style>
      <div class="space-y-5">
        <header class="page-head">
          <div class="page-head-main">
            <h2 class="page-head-title"><i class="bi bi-shield-check" style="color:#7C3AED"></i> Auditoría</h2>
            <p class="page-head-sub">Historial de acciones del negocio. Solo administradores.</p>
          </div>
          <div class="page-head-actions">
            <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_auditoria.exportar('csv')">
              <i class="bi bi-filetype-csv"></i> CSV
            </button>
            <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_auditoria.exportar('json')">
              <i class="bi bi-filetype-json"></i> JSON
            </button>
          </div>
        </header>

        <section class="aud-kpi-grid">
          <div class="card-ds kpi-mini p-3 text-center">
            <span class="kpi-mini-value block" style="color:#1a6b4c">${kpis.hoy}</span>
            <span class="kpi-mini-label">Eventos hoy</span>
          </div>
          <div class="card-ds kpi-mini p-3 text-center">
            <span class="kpi-mini-value block" style="color:${kpis.fallos > 0 ? '#B91C1C' : '#6B7280'}">${kpis.fallos}</span>
            <span class="kpi-mini-label">Fallos de PIN hoy</span>
          </div>
          <div class="card-ds kpi-mini p-3 text-center">
            <span class="kpi-mini-value block" style="color:#7C3AED">${kpis.periodo}</span>
            <span class="kpi-mini-label">En el período</span>
          </div>
          <div class="card-ds kpi-mini p-3 text-center" style="display:flex;flex-direction:column;justify-content:center">
            <span class="text-xs font-semibold" style="color:#374151">${this._esc(fmtUltimo)}</span>
            <span class="kpi-mini-label">Último evento</span>
          </div>
        </section>

        <section class="card-ds p-4 space-y-3">
          <div class="aud-toolbar">
            <div class="aud-field">
              <label for="aud-desde">Desde</label>
              <input type="date" id="aud-desde" class="input-ds" value="${this._esc(this.desde)}">
            </div>
            <div class="aud-field">
              <label for="aud-hasta">Hasta</label>
              <input type="date" id="aud-hasta" class="input-ds" value="${this._esc(this.hasta)}">
            </div>
            <div class="aud-field">
              <label for="aud-emp">Empleado</label>
              <select id="aud-emp" class="input-ds">
                <option value="">Todos</option>
                ${opt(empleados, this.empleado)}
              </select>
            </div>
            <div class="aud-field">
              <label for="aud-ent">Entidad</label>
              <select id="aud-ent" class="input-ds">
                <option value="">Todas</option>
                ${opt(entidades, this.entidad)}
              </select>
            </div>
            <div class="aud-field">
              <label for="aud-acc">Acción</label>
              <select id="aud-acc" class="input-ds">
                <option value="">Todas</option>
                ${opt(acciones, this.accion)}
              </select>
            </div>
            <div class="aud-field" style="flex:2 1 200px">
              <label for="aud-texto">Texto</label>
              <input type="search" id="aud-texto" class="input-ds" placeholder="Cliente, folio, detalle..." value="${this._esc(this.texto)}"
                     onkeydown="if(event.key==='Enter')window.mod_auditoria.aplicar()">
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" class="btn-ds btn-ds-primary btn-ds-sm" onclick="window.mod_auditoria.aplicar()">
              <i class="bi bi-funnel"></i> Filtrar
            </button>
            <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_auditoria.rango('hoy')">Hoy</button>
            <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_auditoria.rango('7d')">7 días</button>
            <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_auditoria.limpiar()">Limpiar filtros</button>
          </div>
        </section>

        <section class="space-y-2">${listaHtml}</section>

        <div class="aud-pager">
          <span class="text-xs" style="color:#6B7280">
            ${total === 0 ? 'Sin resultados' : `${offset + 1}–${Math.min(offset + this._porPagina, total)} de ${total}`}
          </span>
          <div class="flex items-center gap-2">
            <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_auditoria.paginaAnterior()" ${this.pagina <= 0 ? 'disabled' : ''}>
              <i class="bi bi-chevron-left"></i> Anterior
            </button>
            <span class="text-xs" style="color:#6B7280">${this.pagina + 1} / ${maxPag + 1}</span>
            <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm" onclick="window.mod_auditoria.paginaSiguiente(${maxPag})" ${this.pagina >= maxPag ? 'disabled' : ''}>
              Siguiente <i class="bi bi-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>`;
  },

  _refrescar() {
    document.dispatchEvent(new CustomEvent('modulo-refresh', { detail: 'auditoria' }));
  },

  aplicar() {
    this.desde = document.getElementById('aud-desde')?.value || '';
    this.hasta = document.getElementById('aud-hasta')?.value || '';
    this.empleado = document.getElementById('aud-emp')?.value || '';
    this.entidad = document.getElementById('aud-ent')?.value || '';
    this.accion = document.getElementById('aud-acc')?.value || '';
    this.texto = (document.getElementById('aud-texto')?.value || '').trim();
    this.pagina = 0;
    this._refrescar();
  },

  async rango(tipo) {
    const { hoy, hace7 } = await this._fechasBase();
    this.desde = tipo === 'hoy' ? hoy : hace7;
    this.hasta = hoy;
    this.pagina = 0;
    this._refrescar();
  },

  async limpiar() {
    this.empleado = '';
    this.entidad = '';
    this.accion = '';
    this.texto = '';
    this.pagina = 0;
    await this.rango('7d');
  },

  paginaAnterior() {
    if (this.pagina > 0) { this.pagina--; this._refrescar(); }
  },

  paginaSiguiente(max) {
    if (this.pagina < max) { this.pagina++; this._refrescar(); }
  },

  async exportar(formato) {
    try {
      const { sql, params } = this._where();
      const filas = await dbSql.query('SELECT * FROM auditoria' + sql + ' ORDER BY creadoEn DESC, id DESC', params);
      const stamp = await window.AHA_PERIODO.hoy();
      let blob;
      let nombre;
      if (formato === 'csv') {
        const esc = (v) => '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"';
        const enc = ['ID', 'Fecha', 'Hora', 'Empleado', 'Accion', 'Entidad', 'EntidadId', 'Detalle'];
        const lineas = [enc.join(',')];
        for (const f of filas) {
          const d = new Date(Number(f.creadoEn) || 0);
          lineas.push([
            f.id,
            this._isoLocal(d),
            d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
            f.empleadoNombre || 'Sistema',
            f.accion,
            f.entidad || '',
            f.entidadId || '',
            f.detalle || ''
          ].map(esc).join(','));
        }
        blob = new Blob(['\ufeff' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        nombre = `auditoria-${stamp}.csv`;
      } else {
        const datos = filas.map((f) => ({
          id: f.id,
          fecha: new Date(Number(f.creadoEn) || 0).toISOString(),
          empleadoId: f.empleadoId,
          empleadoNombre: f.empleadoNombre || 'Sistema',
          accion: f.accion,
          entidad: f.entidad,
          entidadId: f.entidadId,
          detalle: f.detalle
        }));
        blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
        nombre = `auditoria-${stamp}.json`;
      }
      const ok = await exportarArchivo(blob, nombre, formato === 'csv' ? 'text/csv' : 'application/json');
      if (!ok) { mostrarToast('bi-exclamation-triangle', 'No se pudo exportar', 'Compartir no disponible', 'alert-warning'); return; }
      await AHA_AUDIT._registrarSeguro({
        accion: 'auditoria.exportar',
        entidad: 'auditoria',
        detalle: { formato, registros: filas.length }
      });
      mostrarToast('bi-download', 'Auditoría exportada', `${filas.length} evento(s) · ${nombre}`, 'alert-success');
    } catch (e) {
      console.error('Error exportando auditoría:', e);
      mostrarToast('bi-exclamation-triangle', 'Error al exportar', '', 'alert-error');
    }
  },

  async postRender() {
    // Nada extra: filtros usan controles nativos y botones.
  }
};
