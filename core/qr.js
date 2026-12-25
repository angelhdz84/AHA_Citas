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

  /* Captura el cargo anterior para que deshacer conserve su QR. */
  async reprogramar(citaId, fecha, hora) {
    const anterior = await dbSql.get('citas', citaId);
    if (!anterior) throw new Error('Cita no encontrada');
    await dbSql.update('citas', citaId, { fecha, hora, actualizadoEn: Date.now() });
    let qr = null;
    if (anterior.estado === 'pendiente' || anterior.estado === 'confirmada') {
      try {
        qr = await this.emitir(citaId);
      } catch (e) {
        // Si falla la emisión, la cita conserva fecha/hora y QR anteriores.
        await dbSql.update('citas', citaId, {
          fecha: anterior.fecha,
          hora: anterior.hora,
          actualizadoEn: Date.now()
        });
        throw e;
      }
    }
    return { anterior, cita: await dbSql.get('citas', citaId), qr };
  },

  /* ---------- Pase compartible por mensaje ---------- */
  async _negocio() {
    try {
      const fila = (await dbSql.first('configuracion', 'clave', 'nombre_negocio')) ||
        (await dbSql.first('configuracion', 'clave', 'negocio.nombre'));
      return (fila && fila.valor) || 'AHA Citas';
    } catch (e) {
      return 'AHA Citas';
    }
  },

  _fechaCita(cita) {
    const texto = String(cita.fecha || '') + 'T' + String(cita.hora || '00:00') + ':00';
    const d = new Date(texto);
    if (isNaN(d.getTime())) return (cita.fecha || '') + ' · ' + (cita.hora || '');
    const fecha = d.toLocaleDateString('es-MX', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
    }).replace(/\./g, '');
    return fecha + ' · ' + (cita.hora || '');
  },

  _fechaVence(ms) {
    const n = Number(ms || 0);
    if (!n) return 'Sin vencimiento';
    const d = new Date(n);
    if (isNaN(d.getTime())) return String(ms);
    return d.toLocaleString('es-MX', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).replace(/\./g, '');
  },

  /* Mensaje que acompaña al pase: datos, código y vencimiento. */
  mensajePase(cita, negocio) {
    const nombre = negocio || 'AHA Citas';
    return [
      `${nombre} — Pase de cita`,
      `Cliente: ${cita.clienteNombre || 'Cliente'}`,
      `Servicio: ${cita.servicioNombre || 'Servicio'}`,
      `Fecha: ${this._fechaCita(cita)}`,
      `Código: ${cita.qrCodigo || ''}`,
      `Vence: ${this._fechaVence(cita.qrExpira)}`,
      '',
      'Presenta la imagen del QR o dicta el código al llegar. Un solo uso.'
    ].join('\n');
  },

  _ajustarTexto(ctx, texto, maxAncho, px, peso, minPx) {
    let tam = px;
    const minimo = minPx || 14;
    while (true) {
      ctx.font = `${peso || 600} ${tam}px "Segoe UI", Roboto, sans-serif`;
      if (ctx.measureText(String(texto)).width <= maxAncho || tam <= minimo) return tam;
      tam -= 2;
    }
  },

  /* PNG del pase: QR + cliente + servicio + fecha/hora + código + vencimiento.
     Así el cliente lo muestra desde el celular aunque no tenga ticket impreso. */
  async paseDataUrl(cita, negocio) {
    if (!cita || !cita.qrToken) throw new Error('La cita no tiene QR');
    const nombreNegocio = negocio || await this._negocio();
    const dataQr = this.imagen(this.contenido(cita.qrToken), 512);
    const qrImg = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo cargar la imagen del QR'));
      img.src = dataQr;
    });

    const W = 720;
    const H = 1040;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Cabecera
    ctx.fillStyle = '#1a6b4c';
    ctx.fillRect(0, 0, W, 116);
    ctx.fillStyle = '#FFFFFF';
    this._ajustarTexto(ctx, String(nombreNegocio), W - 80, 34, 700, 20);
    ctx.fillText(String(nombreNegocio), W / 2, 48);
    ctx.fillStyle = '#D1FAE5';
    ctx.font = '600 17px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PASE DE CITA', W / 2, 88);

    // Cliente / servicio / fecha
    ctx.fillStyle = '#6B7280';
    ctx.font = '600 14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('CLIENTE', W / 2, 156);
    ctx.fillStyle = '#111827';
    this._ajustarTexto(ctx, cita.clienteNombre || 'Cliente', W - 80, 34, 700, 20);
    ctx.fillText(cita.clienteNombre || 'Cliente', W / 2, 192);

    ctx.fillStyle = '#4B5563';
    this._ajustarTexto(ctx, cita.servicioNombre || 'Servicio', W - 100, 24, 500, 16);
    ctx.fillText(cita.servicioNombre || 'Servicio', W / 2, 238);

    ctx.fillStyle = '#1a6b4c';
    this._ajustarTexto(ctx, this._fechaCita(cita), W - 80, 26, 700, 16);
    ctx.fillText(this._fechaCita(cita), W / 2, 286);

    // QR
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(144, 324, 432, 432);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.strokeRect(144, 324, 432, 432);
    ctx.drawImage(qrImg, 160, 340, 400, 400);

    // Código para dictar/teclear
    ctx.fillStyle = '#6B7280';
    ctx.font = '600 15px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('CÓDIGO PARA DICTAR O TECLEAR', W / 2, 786);
    const codigoVisible = String(cita.qrCodigo || '').split('').join(' ');
    ctx.fillStyle = '#111827';
    this._ajustarTexto(ctx, codigoVisible, W - 100, 46, 800, 24);
    ctx.fillText(codigoVisible, W / 2, 834);

    // Vencimiento
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(80, 884, 560, 64);
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 884, 560, 64);
    ctx.fillStyle = '#92400E';
    const vence = 'Vence: ' + this._fechaVence(cita.qrExpira);
    this._ajustarTexto(ctx, vence, 520, 22, 700, 15);
    ctx.fillText(vence, W / 2, 916);

    // Pie
    ctx.fillStyle = '#374151';
    ctx.font = '600 18px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Presenta este pase al llegar.', W / 2, 982);
    ctx.fillStyle = '#6B7280';
    ctx.font = '400 15px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Un solo uso · no es comprobante de pago.', W / 2, 1010);

    return canvas.toDataURL('image/png');
  },

  /* Comparte el pase (imagen + texto) por la hoja nativa de Android o Web Share. */
  async compartirPase(cita, opciones) {
    const negocio = (opciones && opciones.negocio) || await this._negocio();
    const texto = this.mensajePase(cita, negocio);
    const dataUrl = await this.paseDataUrl(cita, negocio);
    const nombre = 'pase-cita-' + (cita.qrCodigo || cita.id) + '.png';
    if (typeof compartirPaseArchivo === 'function') {
      return compartirPaseArchivo(texto, dataUrl, nombre);
    }
    return exportarArchivo(this.dataUrlABlob(dataUrl), nombre, 'image/png') ? 'compartido' : 'no_disponible';
  },

  /* Compatibilidad: comparte solo la imagen QR (sin pase). */
  async compartirImagen(cita) {
    const token = cita.qrToken || (await this.emitir(cita.id)).token;
    const dataUrl = this.imagen(this.contenido(token), 512);
    const blob = this.dataUrlABlob(dataUrl);
    const nombre = 'cita-' + (cita.qrCodigo || cita.id) + '.png';
    return exportarArchivo(blob, nombre, 'image/png');
  },

  /* Copia el pase al portapapeles; si no se puede imagen, copia el mensaje completo. */
  async copiarAlPortapapeles(cita) {
    if (!cita || !cita.qrToken) return null;
    const negocio = await this._negocio();
    const texto = this.mensajePase(cita, negocio);
    try {
      const dataUrl = await this.paseDataUrl(cita, negocio);
      const blob = this.dataUrlABlob(dataUrl);
      if (navigator.clipboard && window.ClipboardItem) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          return 'imagen';
        } catch (e) { /* cae a texto */ }
      }
    } catch (e) { /* cae a texto */ }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(texto);
      return 'texto';
    }
    return null;
  }
};
