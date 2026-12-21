/* ============================================================
 * AHA Citas — QR de cita
 * ------------------------------------------------------------
 * Un QR identifica UNA cita. No autoriza pagos.
 * - Token largo (16 chars) dentro del QR: `AHACITA:<token>`
 * - Código corto (6 chars) para dictar o teclear a mano
 * - Un solo uso: el UPDATE condiciona qrUsadoEn IS NULL
 * - Expira en la fecha/hora grabada en qrExpira
 * - Reemitir invalida el anterior
 *
 * Alfabeto sin caracteres ambiguos (sin 0/O/1/I).
 * ============================================================ */
window.AHA_QR = {
  ALFABETO: '23456789ABCDEFGHJKLMNPQRSTUVWXYZ',
  PREFIJO: 'AHACITA:',
  LARGO_TOKEN: 16,
  LARGO_CODIGO: 6,

  _aleatorio(n) {
    const bytes = new Uint8Array(n);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    let salida = '';
    for (let i = 0; i < n; i++) {
      salida += this.ALFABETO[bytes[i] % this.ALFABETO.length];
    }
    return salida;
  },

  contenido(token) {
    return this.PREFIJO + token;
  },

  async _horasExpiracion() {
    try {
      const fila = await dbSql.first('configuracion', 'clave', 'qr.expiracionHoras');
      const h = Number(fila && fila.valor);
      return Number.isFinite(h) && h > 0 ? h : 24;
    } catch (e) {
      return 24;
    }
  },

  /* Crea un token/código nuevos para la cita y reemplaza el anterior. */
  async emitir(citaId, opciones) {
    const cita = await dbSql.get('citas', citaId);
    if (!cita) throw new Error('Cita no encontrada');

    const ahora = Date.now();
    const horas = await this._horasExpiracion();
    let expira = opciones && opciones.expiraEn;
    if (!expira) {
      expira = (cita.inicio && cita.inicio > ahora ? cita.inicio : ahora) + horas * 3600 * 1000;
    }

    const token = this._aleatorio(this.LARGO_TOKEN);
    const codigo = this._aleatorio(this.LARGO_CODIGO);

    await dbSql.update('citas', citaId, {
      qrToken: token,
      qrCodigo: codigo,
      qrEmitidoEn: ahora,
      qrExpira: expira,
      qrUsadoEn: null,
      qrUsadoPor: null,
      actualizadoEn: ahora
    });

    return {
      citaId,
      token,
      codigo,
      expira,
      contenido: this.contenido(token),
      emitidoEn: ahora
    };
  },

  /* Vence el QR en la fecha/hora indicada (manual) o en este momento. */
  async cambiarExpiracion(citaId, expiraEn) {
    const cuando = expiraEn == null ? Date.now() : Number(expiraEn);
    await dbSql.update('citas', citaId, { qrExpira: cuando, actualizadoEn: Date.now() });
    return cuando;
  },

  /* Interpreta lo que llega del lector USB o del campo manual. */
  _normalizar(entrada) {
    const texto = String(entrada || '').trim();
    if (!texto) return { tipo: 'vacio' };
    if (texto.toUpperCase().startsWith(this.PREFIJO)) {
      return { tipo: 'token', valor: texto.slice(this.PREFIJO.length).trim().toUpperCase() };
    }
    if (texto.length >= this.LARGO_TOKEN) {
      return { tipo: 'token', valor: texto.toUpperCase() };
    }
    return { tipo: 'codigo', valor: texto.toUpperCase() };
  },

  async _buscar(lectura) {
    if (lectura.tipo === 'token') {
      return dbSql.first('citas', 'qrToken', lectura.valor);
    }
    if (lectura.tipo === 'codigo') {
      const filas = await dbSql.where('citas', 'qrCodigo', lectura.valor);
      // El índice no es único: prioriza la cita con QR vigente
      if (!filas.length) return undefined;
      const ahora = Date.now();
      filas.sort((a, b) => (Number(b.qrExpira || 0) - Number(a.qrExpira || 0)));
      return filas.find((c) => !c.qrUsadoEn && Number(c.qrExpira || 0) > ahora) || filas[0];
    }
    return undefined;
  },

  /*
   * Consume el QR de un solo uso.
   * Devuelve { ok, cita, motivo } — motivo: vacio | no_existe | usado | expirado | sin_qr
   */
  async consumir(entrada, empleadoNombre) {
    const lectura = this._normalizar(entrada);
    if (lectura.tipo === 'vacio') return { ok: false, motivo: 'vacio' };

    const cita = await this._buscar(lectura);
    if (!cita) return { ok: false, motivo: 'no_existe' };
    if (!cita.qrToken && !cita.qrCodigo) return { ok: false, motivo: 'sin_qr', cita };

    const ahora = Date.now();
    const por = empleadoNombre || (window.AHA_SESION && window.AHA_SESION.nombre) || 'Mostrador';

    // Atómico: solo una confirmación puede ganar la condición
    const r = await dbSql.exec(
      `UPDATE citas
          SET estado = 'confirmada',
              confirmadaPor = ?,
              qrUsadoEn = ?,
              qrUsadoPor = ?,
              actualizadoEn = ?
        WHERE id = ?
          AND qrUsadoEn IS NULL
          AND qrExpira IS NOT NULL
          AND qrExpira > ?`,
      [por, ahora, por, ahora, cita.id, ahora]
    );

    if (r.changes === 1) {
      return { ok: true, cita: await dbSql.get('citas', cita.id) };
    }

    const actual = await dbSql.get('citas', cita.id);
    if (!actual) return { ok: false, motivo: 'no_existe' };
    if (actual.qrUsadoEn) return { ok: false, motivo: 'usado', cita: actual };
    if (!actual.qrExpira || Number(actual.qrExpira) <= ahora) return { ok: false, motivo: 'expirado', cita: actual };
    return { ok: false, motivo: 'no_existe' };
  },

  /* Confirmación manual por nombre (respaldo sin QR). */
  async confirmarManual(citaId, empleadoNombre) {
    const cita = await dbSql.get('citas', citaId);
    if (!cita) return { ok: false, motivo: 'no_existe' };
    if (cita.estado !== 'pendiente') return { ok: false, motivo: 'estado', cita };
    const ahora = Date.now();
    const por = empleadoNombre || (window.AHA_SESION && window.AHA_SESION.nombre) || 'Mostrador';
    await dbSql.update('citas', citaId, {
      estado: 'confirmada',
      confirmadaPor: por,
      actualizadoEn: ahora
    });
    return { ok: true, cita: await dbSql.get('citas', citaId) };
  },

  /* Genera el PNG del QR (dataURL) listo para mostrar, compartir o imprimir. */
  imagen(texto, px) {
    const lado = px || 320;
    if (typeof window.qrcode !== 'function') throw new Error('Generador QR no cargado');
    const qr = window.qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    const modulos = qr.getModuleCount();
    const quiet = 4;
    const clave = lado / (modulos + quiet * 2);
    const canvas = document.createElement('canvas');
    canvas.width = lado;
    canvas.height = lado;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, lado, lado);
    ctx.fillStyle = '#111827';
    for (let fila = 0; fila < modulos; fila++) {
      for (let col = 0; col < modulos; col++) {
        if (!qr.isDark(fila, col)) continue;
        const x = Math.round((col + quiet) * clave);
        const y = Math.round((fila + quiet) * clave);
        const x2 = Math.round((col + quiet + 1) * clave);
        const y2 = Math.round((fila + quiet + 1) * clave);
        ctx.fillRect(x, y, x2 - x, y2 - y);
      }
    }
    return canvas.toDataURL('image/png');
  },

  dataUrlABlob(dataUrl) {
    const [cab, b64] = dataUrl.split(',');
    const mime = (cab.match(/data:([^;]+)/) || [])[1] || 'image/png';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  },

  /* Comparte/descarga la imagen del QR (APK: hoja de compartir; PC: archivo). */
  async compartirImagen(cita) {
    const token = cita.qrToken || (await this.emitir(cita.id)).token;
    const dataUrl = this.imagen(this.contenido(token), 512);
    const blob = this.dataUrlABlob(dataUrl);
    const nombre = 'cita-' + (cita.qrCodigo || cita.id) + '.png';
    return exportarArchivo(blob, nombre, 'image/png');
  },

  /* Copia la imagen al portapapeles; si no se puede, copia el texto del código. */
  async copiarAlPortapapeles(cita) {
    const token = cita.qrToken;
    const dataUrl = this.imagen(this.contenido(token), 512);
    const blob = this.dataUrlABlob(dataUrl);
    if (navigator.clipboard && window.ClipboardItem) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        return 'imagen';
      } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(this.contenido(token));
      return 'texto';
    }
    return null;
  }
};
