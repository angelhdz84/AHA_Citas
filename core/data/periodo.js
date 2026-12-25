/* ============================================================
 * AHA Citas — Día operativo
 * ------------------------------------------------------------
 * El negocio no cierra a medianoche: cierra a la hora de corte
 * configurable (por defecto 16:00). Un cobro a las 17:00 del 15
 * pertenece al día operativo del 15; uno a las 15:59 del 16
 * también.
 *
 * La fecha operativa se graba al cobrar y NO se recalcula: si el
 * admin cambia la hora de corte, los días ya cerrados no se mueven.
 * ============================================================ */
window.AHA_PERIODO = {
  corteCache: null,

  async horaCorte() {
    if (this.corteCache) return this.corteCache;
    try {
      const fila = await window.dbSql.first('configuracion', 'clave', 'negocio.horaCorte');
      this.corteCache = (fila && fila.valor) || '16:00';
    } catch (e) {
      this.corteCache = '16:00';
    }
    return this.corteCache;
  },

  _minutos(hhmm) {
    const [h, m] = String(hhmm || '16:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  },

  _iso(d) {
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  },

  /* Fecha operativa (YYYY-MM-DD) del instante dado. */
  async fechaOperativa(epoch, horaCorte) {
    const corte = horaCorte || (await this.horaCorte());
    const d = new Date(epoch);
    const minutos = d.getHours() * 60 + d.getMinutes();
    if (minutos < this._minutos(corte)) {
      d.setDate(d.getDate() - 1);
    }
    return this._iso(d);
  },

  /* Fecha operativa de hoy, sin esperar a la base. */
  async hoy(horaCorte) {
    return this.fechaOperativa(Date.now(), horaCorte);
  },

  /* Rango [desde, hasta) del día operativo, en epoch ms. */
  async rango(fechaOperativa, horaCorte) {
    const corte = horaCorte || (await this.horaCorte());
    const [a, m, d] = String(fechaOperativa).split('-').map(Number);
    const inicio = new Date(a, (m || 1) - 1, d || 1, 0, 0, 0, 0);
    inicio.setMinutes(inicio.getMinutes() + this._minutos(corte));
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 1);
    return { desde: inicio.getTime(), hasta: fin.getTime() };
  }
};

/* ============================================================
 * AHA Citas — Puerta de caja del día
 * ------------------------------------------------------------
 * La caja debe abrirse antes de operar (agendar, confirmar,
 * reprogramar, cobrar). Consultar clientes, reportes y
 * configuración sigue permitido aunque esté cerrada.
 * ============================================================ */
window.AHA_CAJA = {
  async estado(fecha) {
    const dia = fecha || await window.AHA_PERIODO.hoy();
    const fila = await dbSql.first('caja_dias', 'fechaOperativa', dia);
    return { fecha: dia, fila, abierta: !!(fila && !fila.cerradaEn) };
  },

  async abierta(fecha) {
    return (await this.estado(fecha)).abierta;
  },

  /* Devuelve true si se puede operar. Si no, avisa y lleva al dashboard. */
  async exigir() {
    const est = await this.estado();
    if (est.abierta) return true;
    if (typeof mostrarToast === 'function') {
      mostrarToast(
        'bi-safe2',
        'Abre la caja del día',
        est.fila
          ? 'La caja está cerrada. Reábrela en el Dashboard para continuar.'
          : 'Primero abre la caja del día en el Dashboard para continuar.',
        'alert-warning',
        4500
      );
    }
    if (typeof navegarA === 'function') setTimeout(() => navegarA('dashboard'), 60);
    return false;
  }
};
