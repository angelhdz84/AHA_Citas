/* ============================================================
 * AHA Citas — Ticket térmico 58 mm / 80 mm
 * ------------------------------------------------------------
 * Genera el HTML del ticket de cita con QR y lo manda a la
 * impresora del sistema mediante un iframe oculto con @page.
 * El ancho sale de `impresion.anchoMm` (58 u 80).
 * ============================================================ */
window.AHA_TICKET = {
  async _config() {
    const leer = async (clave, alt, def) => {
      const fila = (await dbSql.first('configuracion', 'clave', clave)) ||
        (alt ? await dbSql.first('configuracion', 'clave', alt) : null);
      return (fila && fila.valor) || def;
    };
    return {
      negocio: await leer('nombre_negocio', 'negocio.nombre', 'AHA Citas'),
      telefono: await leer('telefono', null, ''),
      direccion: await leer('direccion', null, ''),
      anchoMm: Number(await leer('impresion.anchoMm', null, '80')) || 80
    };
  },

  _esc(valor) {
    return String(valor == null ? '' : valor)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  _fechaHora(cita) {
    const texto = String(cita.fecha || '') + 'T' + String(cita.hora || '00:00') + ':00';
    const d = new Date(texto);
    if (isNaN(d.getTime())) return (cita.fecha || '') + ' ' + (cita.hora || '');
    const fecha = d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
    return fecha + ' · ' + (cita.hora || '');
  },

  /* HTML completo del ticket de una cita. */
  htmlCita(cita, cfg) {
    const ancho = cfg.anchoMm === 58 ? 58 : 80;
    const qr = cita.qrToken ? AHA_QR.imagen(AHA_QR.contenido(cita.qrToken), ancho === 58 ? 420 : 560) : '';
    const expira = cita.qrExpira
      ? new Date(cita.qrExpira).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\.$/, '')
      : '';
    const total = Number(cita.monto || 0) - Number(cita.descuento || 0);
    const fila = (et, val) => `<div class="fila"><span>${this._esc(et)}</span><strong>${this._esc(val)}</strong></div>`;
    const qrPx = ancho === 58 ? 34 : 44;

    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Ticket cita</title>
<style>
  @page { size: ${ancho}mm auto; margin: 2mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; }
  body { width: ${ancho}mm; font-family: 'Courier New', ui-monospace, monospace; font-size: ${ancho === 58 ? 10 : 11}px; line-height: 1.35; }
  .ticket { width: 100%; padding: 1mm 0; }
  .centro { text-align: center; }
  .negocio { font-size: ${ancho === 58 ? 13 : 15}px; font-weight: 700; letter-spacing: 0.3px; }
  .sub { font-size: 10px; margin-top: 1px; }
  .linea { border-top: 1px dashed #000; margin: 2mm 0; }
  .fila { display: flex; justify-content: space-between; gap: 4mm; padding: 0.4mm 0; }
  .fila span { flex: 0 0 auto; }
  .fila strong { text-align: right; font-weight: 700; }
  .qr { text-align: center; margin: 2mm 0 1mm; }
  .qr img { width: ${qrPx}mm; height: ${qrPx}mm; display: block; margin: 0 auto; }
  .codigo { text-align: center; font-size: ${ancho === 58 ? 20 : 24}px; font-weight: 700; letter-spacing: 3px; margin: 1mm 0; }
  .ayuda { text-align: center; font-size: 9.5px; line-height: 1.3; }
  .total { font-size: ${ancho === 58 ? 13 : 15}px; font-weight: 700; }
</style></head>
<body>
  <div class="ticket">
    <div class="centro">
      <div class="negocio">${this._esc(cfg.negocio)}</div>
      ${cfg.telefono ? `<div class="sub">Tel. ${this._esc(cfg.telefono)}</div>` : ''}
      ${cfg.direccion ? `<div class="sub">${this._esc(cfg.direccion)}</div>` : ''}
    </div>
    <div class="linea"></div>
    <div class="centro sub">COMPROBANTE DE CITA · FOLIO ${this._esc(cita.id)}</div>
    <div class="linea"></div>
    ${fila('Cliente', cita.clienteNombre || '—')}
    ${fila('Servicio', cita.servicioNombre || '—')}
    ${cita.profesionalNombre ? fila('Atiende', cita.profesionalNombre) : ''}
    ${fila('Fecha', this._fechaHora(cita))}
    ${cita.duracion ? fila('Duración', cita.duracion + ' min') : ''}
    ${fila('Estado', this._estado(cita.estado))}
    ${total > 0 ? `<div class="linea"></div><div class="fila total"><span>Total</span><strong>${this._esc(formatearMoneda(total))}</strong></div>` : ''}
    ${qr ? `
    <div class="linea"></div>
    <div class="qr"><img src="${qr}" alt="QR de la cita"></div>
    <div class="codigo">${this._esc(cita.qrCodigo || '')}</div>
    <div class="ayuda">Muestra este código al llegar.</div>
    <div class="ayuda">Un solo uso. Vence: ${this._esc(expira)}.</div>` : ''}
    <div class="linea"></div>
    <div class="centro sub">${this._esc(expira ? 'El QR identifica tu cita, no es un pago.' : 'Gracias por tu visita.')}</div>
  </div>
</body></html>`;
  },

  _estado(estado) {
    const mapa = {
      pendiente: 'Por confirmar', confirmada: 'Confirmada', completada: 'Completada',
      cancelada: 'Cancelada', no_asistio: 'No asistió'
    };
    return mapa[estado] || estado || 'Pendiente';
  },

  /* Abre el diálogo de impresión del sistema con el ticket de cita. */
  async imprimirCita(cita) {
    const cfg = await this._config();
    const html = this.htmlCita(cita, cfg);
    return this._imprimirHtml(html);
  },

  _imprimirHtml(html) {
    return new Promise((resolve) => {
      const viejo = document.getElementById('aha-print-frame');
      if (viejo) viejo.remove();

      const frame = document.createElement('iframe');
      frame.id = 'aha-print-frame';
      frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(frame);

      const doc = frame.contentWindow.document;
      doc.open();
      doc.write(html);
      doc.close();

      const lanzar = () => {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch (e) {
          console.warn('No se pudo abrir impresión:', e);
        }
        setTimeout(() => { try { frame.remove(); } catch (e) {} resolve(true); }, 1500);
      };
      // Espera a que cargue la imagen del QR antes de imprimir
      const img = doc.querySelector('img');
      if (img && !img.complete) img.onload = () => setTimeout(lanzar, 60);
      else setTimeout(lanzar, 60);
    });
  }
};
