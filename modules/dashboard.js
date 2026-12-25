/* ============================================================
 * AHA Citas — Dashboard
 * ------------------------------------------------------------
 * Centro de control del flujo: cita → QR → cobro → caja.
 * Ya no depende de la IA: todos los números salen de SQLite.
 *
 * Regla de dinero: lo cobrado son PAGOS, no citas completadas.
 * ============================================================ */
window.mod_dashboard = {
  _profColors: ['#6A2C55', '#A65528', '#2F6C9E', '#A06A1A', '#7A4E66', '#B46A3C', '#4E82A8', '#8A4420', '#4A86B8', '#481C3B'],
  _citasDia: [],
  _profesionales: [],
  _verTodosProf: false,
  _vistaMini: 'week',

  async render() {
    const hoy = await window.AHA_PERIODO.hoy();
    return `
      <div class="space-y-5">
        <header class="page-head">
          <div class="page-head-main">
            <h2 class="page-head-title"><i class="bi bi-speedometer2" style="color:#6A2C55"></i> Dashboard</h2>
            <p class="page-head-sub" id="dash-dia">Día operativo ${hoy}</p>
          </div>
          <div class="page-head-actions">
            <button class="btn-ds btn-ds-ghost btn-ds-sm" onclick="navegarA('citas')">
              <i class="bi bi-calendar3"></i> Agenda
            </button>
            <button class="btn-ds btn-ds-primary btn-ds-sm" onclick="window.accionPendiente='nuevaCita'; navegarA('citas')">
              <i class="bi bi-plus-circle"></i> Nueva cita
            </button>
          </div>
        </header>

        <!-- Caja del día: primer bloque y primera acción del día operativo -->
        <section class="card-ds p-4" id="dash-caja-card">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-semibold" style="color:#463A42">
              <i class="bi bi-safe2" style="color:#6A2C55;margin-right:6px"></i> Caja del día
            </h3>
            <span class="badge-ds badge-muted" id="dash-caja-estado">sin abrir</span>
          </div>
          <div id="dash-caja" class="space-y-3"></div>
          <div class="mt-3 pt-3" style="border-top:1px solid #F3EDF0">
            <div class="flex items-center justify-between text-xs mb-2" style="color:#6E6470">
              <span>Propinas</span>
              <span id="dash-propinas" style="font-variant-numeric:tabular-nums;color:#463A42">$0</span>
            </div>
            <button type="button" class="btn-ds btn-ds-ghost btn-ds-sm w-full" onclick="navegarA('reportes',{fecha:'${hoy}'})">
              <i class="bi bi-list-ul"></i> Ver movimientos
            </button>
          </div>
        </section>

        <!-- Guía de primeros pasos -->
        <section id="dash-guia" class="card-ds p-4" style="display:none"></section>

        <!-- Cobrado hoy: la métrica que importa -->
        <button type="button" class="card-ds kpi-hero p-4 flex items-center justify-between dash-click dash-kpi-btn" onclick="navegarA('reportes',{desde:'${hoy}',hasta:'${hoy}'})" aria-label="Ver cobrado hoy en Reportes">
          <div class="min-w-0 text-left">
            <span class="kpi-label">Cobrado hoy</span>
            <span class="kpi-value block" id="kpi-cobrado"
                  style="color:var(--p);font-size:34px;line-height:1.1;font-variant-numeric:tabular-nums">…</span>
            <span class="text-xs mt-1 block" id="kpi-cobrado-sub" style="color:#6E6470">Calculando…</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="kpi-hero-icon"><i class="bi bi-cash-coin"></i></div>
            <i class="bi bi-chevron-right dash-arrow"></i>
          </div>
        </button>

        <section class="grid grid-cols-3 gap-3">
          <button type="button" class="card-ds kpi-mini p-3 text-center dash-click dash-mini-btn" onclick="navegarA('citas',{fecha:'${hoy}',filtro:'por_cobrar'})" aria-label="Ver citas por cobrar en Agenda">
            <i class="bi bi-hourglass-split block mb-1" style="font-size:18px;color:#A06A1A"></i>
            <span class="kpi-mini-value block" id="kpi-porcobrar" style="color:#A06A1A;font-variant-numeric:tabular-nums">…</span>
            <span class="kpi-mini-label">Por cobrar</span>
          </button>
          <button type="button" class="card-ds kpi-mini p-3 text-center dash-click dash-mini-btn" onclick="navegarA('citas',{fecha:'${hoy}'})" aria-label="Ver citas de hoy en Agenda">
            <i class="bi bi-calendar-check block mb-1" style="font-size:18px;color:#2F6C9E"></i>
            <span class="kpi-mini-value block" id="kpi-citas" style="color:#2F6C9E;font-variant-numeric:tabular-nums">…</span>
            <span class="kpi-mini-label">Citas hoy</span>
          </button>
          <button type="button" class="card-ds kpi-mini p-3 text-center dash-click dash-mini-btn" onclick="navegarA('reportes',{fecha:'${hoy}'})" aria-label="Ver reporte de hoy">
            <i class="bi bi-receipt block mb-1" style="font-size:18px;color:#A65528"></i>
            <span class="kpi-mini-value block" id="kpi-ticket" style="color:#A65528;font-variant-numeric:tabular-nums">…</span>
            <span class="kpi-mini-label">Ticket prom.</span>
          </button>
        </section>

        <!-- Alertas accionables: solo aparecen si hay algo que hacer -->
        <section id="dash-alertas" class="card-ds p-4" style="display:none"></section>

        <!-- Cola del día -->
        <section class="card-ds p-4">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-semibold" style="color:#463A42">
              <i class="bi bi-list-check" style="color:#6A2C55;margin-right:6px"></i> Cola del día
            </h3>
            <span class="text-xs" style="color:#9A8F97" id="dash-cola-resumen"></span>
          </div>
          <div id="dash-cola" class="space-y-2"></div>
        </section>

        <!-- Ingresos cobrados -->
        <section class="card-ds p-4">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-semibold" style="color:#463A42">
              <i class="bi bi-graph-up-arrow" style="color:#6A2C55;margin-right:6px"></i> Ingresos cobrados · 7 días
            </h3>
            <span class="text-xs" style="color:#9A8F97">pagos netos de reembolsos · clic en una barra para ver el día</span>
          </div>
          <div id="dash-ingresos-chart" style="height:220px"><canvas></canvas></div>
        </section>

        <!-- Calendario secundario -->
        <section class="card-ds p-4">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-3 min-w-0">
              <h3 class="text-sm font-semibold flex items-center gap-2 shrink-0" style="color:#463A42">
                <i class="bi bi-calendar-week" style="color:#6A2C55;font-size:16px"></i>
                <span id="mini-cal-title">Calendario</span>
              </h3>
              <div class="segmented shrink-0">
                <button type="button" class="segmented-btn active" id="tab-vista-semana"
                        onclick="window.mod_dashboard._cambiarVista('week')">Sem</button>
                <button type="button" class="segmented-btn" id="tab-vista-mes"
                        onclick="window.mod_dashboard._cambiarVista('month')">Mes</button>
              </div>
            </div>
          </div>
          <div class="mb-3"><span class="text-xs font-medium" style="color:#9A8F97" id="mini-cal-range">…</span></div>
          <div id="mini-cal-cards" class="space-y-2"></div>
          <div class="mt-3 flex items-center gap-3">
            <span class="text-xs" style="color:#9A8F97" id="mini-cal-subtitle"></span>
            <button class="text-xs font-medium px-3 py-1 rounded-full" id="btn-ver-todos"
                    style="display:none;background:#F3EDF0;color:#6A2C55;border:none;font-family:inherit;cursor:pointer"
                    onclick="window.mod_dashboard._alternarVerTodos()"></button>
          </div>
        </section>
      </div>`;
  },

  /* ---------- Datos ---------- */
  async _datosDia() {
    const hoy = await window.AHA_PERIODO.hoy();
    const rango = await window.AHA_PERIODO.rango(hoy);

    const citas = await dbSql.query(
      `SELECT c.id, c.fecha, c.hora, c.estado, c.clienteNombre, c.clienteAvatar, c.servicioNombre,
              c.montoCentavos, c.descuentoCentavos, c.qrToken, c.qrExpira, c.qrUsadoEn, c.fin,
              COALESCE((SELECT SUM(CASE WHEN p.tipo='reembolso' THEN -p.montoCentavos
                                        ELSE p.montoCentavos END)
                        FROM pagos p WHERE p.citaId = c.id AND p.anuladoEn IS NULL), 0) AS pagadoCentavos
       FROM citas c
       WHERE c.inicio >= ? AND c.inicio < ? AND c.estado != 'cancelada'
       ORDER BY c.inicio ASC`,
      [rango.desde, rango.hasta]
    );

    const pagos = await dbSql.query(
      `SELECT metodo,
              SUM(CASE WHEN tipo = 'reembolso' THEN -montoCentavos ELSE montoCentavos END) AS netoCentavos,
              SUM(propinaCentavos) AS propinaCentavos,
              COUNT(*) AS n
       FROM pagos
       WHERE fechaOperativa = ? AND anuladoEn IS NULL
       GROUP BY metodo`,
      [hoy]
    );

    const caja = await dbSql.first('caja_dias', 'fechaOperativa', hoy);
    return { hoy, citas, pagos, caja };
  },

  async _ingresos7(hoy) {
    const corte = await window.AHA_PERIODO.horaCorte();
    const dias = [];
    const base = new Date(hoy + 'T12:00:00');
    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      dias.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
    }

    const filas = await dbSql.query(
      `SELECT fechaOperativa,
              SUM(CASE WHEN tipo = 'reembolso' THEN -montoCentavos ELSE montoCentavos END) AS netoCentavos
       FROM pagos
       WHERE anuladoEn IS NULL AND fechaOperativa >= ?
       GROUP BY fechaOperativa`,
      [dias[0]]
    );

    const mapa = {};
    for (const f of filas) mapa[f.fechaOperativa] = Number(f.netoCentavos || 0) / 100;
    void corte;
    return dias.map((f) => ({ fecha: f, total: mapa[f] || 0 }));
  },

  /* ---------- Pintado ---------- */
  async postRender() {
    const { hoy, citas, pagos, caja } = await this._datosDia();
    this._actualizarEstadoCaja(hoy);
    this._citasDia = citas;

    let cobrado = 0;
    let propinas = 0;
    const porMetodo = { efectivo: 0, terminal: 0, transferencia: 0 };
    for (const p of pagos) {
      cobrado += Number(p.netoCentavos || 0) / 100;
      propinas += Number(p.propinaCentavos || 0) / 100;
      if (porMetodo[p.metodo] !== undefined) porMetodo[p.metodo] += Number(p.netoCentavos || 0) / 100;
    }

    let porCobrar = 0;
    let cobradas = 0;
    for (const c of citas) {
      const total = (Number(c.montoCentavos) - Number(c.descuentoCentavos || 0)) / 100;
      const pagado = Number(c.pagadoCentavos) / 100;
      const saldo = total - pagado;
      if (saldo > 0.009) porCobrar += saldo;
      if (pagado > 0) cobradas++;
    }
    const ticket = cobradas > 0 ? cobrado / cobradas : 0;

    this._texto('kpi-cobrado', formatearMoneda(cobrado));
    this._texto('kpi-cobrado-sub', citas.length === 0
      ? 'Sin citas hoy todavía'
      : `${cobradas} de ${citas.length} citas cobradas`);
    this._texto('kpi-porcobrar', formatearMoneda(porCobrar));
    this._texto('kpi-citas', String(citas.length));
    this._texto('kpi-ticket', formatearMoneda(ticket));
    this._texto('dash-propinas', formatearMoneda(propinas));

    const estadoCaja = document.getElementById('dash-caja-estado');
    if (estadoCaja) {
      const abierta = caja && !caja.cerradaEn;
      estadoCaja.textContent = caja ? (caja.cerradaEn ? 'cerrada' : 'abierta') : 'sin abrir';
      estadoCaja.className = 'badge-ds ' + (caja && !caja.cerradaEn ? 'badge-ok' : 'badge-muted');
    }

    this._pintarGuia(caja, citas);
    this._pintarCaja(porMetodo);
    this._pintarCola(citas, porCobrar, hoy);
    this._pintarAlertas(citas, hoy);

    const dias = await this._ingresos7(hoy);
    this._pintarIngresos(dias);

    await this._cargarCalendario();
  },

  _texto(id, valor) {
    const el = document.getElementById(id);
    if (el) el.textContent = valor;
  },

  _pintarGuia(caja, citas) {
    const el = document.getElementById('dash-guia');
    if (!el) return;
    if ((caja && !caja.cerradaEn) || citas.length > 0) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.innerHTML = `
      <h3 class="text-sm font-semibold mb-1" style="color:#463A42">
        <i class="bi bi-compass" style="color:#6A2C55;margin-right:6px"></i> Primeros pasos
      </h3>
      <p class="text-xs mb-3" style="color:#6E6470">Orden recomendado para empezar el día:</p>
      <ol class="space-y-2 text-xs" style="color:#463A42;list-style:none;padding:0;margin:0">
        <li><button type="button" class="dash-click w-full text-left p-2 rounded-lg" style="border:1px solid #E4DADF;background:#fff" onclick="window.mod_dashboard.abrirCaja()"><strong>1. Abrir caja</strong> — registra el inicio del día antes de cobrar.</button></li>
        <li><button type="button" class="dash-click w-full text-left p-2 rounded-lg" style="border:1px solid #E4DADF;background:#fff" onclick="navegarA('servicios')"><strong>2. Servicios y profesionales</strong> — define precios y equipo.</button></li>
        <li><button type="button" class="dash-click w-full text-left p-2 rounded-lg" style="border:1px solid #E4DADF;background:#fff" onclick="navegarA('clientes')"><strong>3. Clientes</strong> — o crea uno nuevo desde la cita.</button></li>
        <li><button type="button" class="dash-click w-full text-left p-2 rounded-lg" style="border:1px solid #E4DADF;background:#fff" onclick="window.accionPendiente='nuevaCita';navegarA('citas')"><strong>4. Nueva cita</strong> — genera el QR de un solo uso.</button></li>
        <li><button type="button" class="dash-click w-full text-left p-2 rounded-lg" style="border:1px solid #E4DADF;background:#fff" onclick="navegarA('reportes')"><strong>5. Cobrar y cerrar caja</strong> — revisa ingresos y cierra el día.</button></li>
      </ol>`;
  },

  _pintarCaja(porMetodo) {
    const cont = document.getElementById('dash-caja');
    if (!cont) return;
    const metodos = [
      { id: 'efectivo', nombre: 'Efectivo', icono: 'bi-cash-stack', color: '#059669' },
      { id: 'terminal', nombre: 'Terminal', icono: 'bi-credit-card-2-front', color: '#2F6C9E' },
      { id: 'transferencia', nombre: 'Transferencia', icono: 'bi-bank', color: '#A65528' }
    ];
    const max = Math.max(1, ...metodos.map((m) => porMetodo[m.id] || 0));

    cont.innerHTML = metodos.map((m) => {
      const valor = porMetodo[m.id] || 0;
      const pct = Math.round((valor / max) * 100);
      return `
        <div>
          <div class="flex items-center justify-between text-xs mb-1">
            <span style="color:#574A53"><i class="bi ${m.icono}" style="color:${m.color};margin-right:6px"></i>${m.nombre}</span>
            <span style="color:#2B2228;font-weight:600;font-variant-numeric:tabular-nums">${formatearMoneda(valor)}</span>
          </div>
          <div style="height:6px;background:#F3EDF0;border-radius:9999px;overflow:hidden">
            <div style="height:100%;width:${pct}%;background:${m.color};border-radius:9999px"></div>
          </div>
        </div>`;
    }).join('');
  },

  _pintarCola(citas, porCobrar, hoy) {
    const cont = document.getElementById('dash-cola');
    const resumen = document.getElementById('dash-cola-resumen');
    if (!cont) return;

    if (!citas.length) {
      cont.innerHTML = `
        <div class="text-center py-8">
          <i class="bi bi-calendar2-plus" style="font-size:30px;color:#D8CCD3;display:block;margin-bottom:8px"></i>
          <p class="text-sm" style="color:#6E6470">Sin citas para hoy</p>
          <button class="btn-ds btn-ds-primary btn-ds-sm mt-3"
                  onclick="window.accionPendiente='nuevaCita'; navegarA('citas')">
            <i class="bi bi-plus-circle"></i> Agendar la primera
          </button>
        </div>`;
      if (resumen) resumen.textContent = '';
      return;
    }

    if (resumen) resumen.textContent = porCobrar > 0 ? formatearMoneda(porCobrar) + ' por cobrar' : 'Todo cobrado';

    cont.innerHTML = citas.map((c) => {
      const total = (Number(c.montoCentavos) - Number(c.descuentoCentavos || 0)) / 100;
      const pagado = Number(c.pagadoCentavos) / 100;
      const saldo = total - pagado;
      const fechaCita = c.fecha || hoy;
      return `
        <button type="button" class="cite-row cite-row-btn" style="align-items:flex-start" onclick="navegarA('citas',{fecha:'${fechaCita}',citaId:${Number(c.id)}})" aria-label="Ver cita en Agenda">
          <div class="flex items-center gap-3 min-w-0">
            ${avatarHtml(c.clienteNombre, c.clienteAvatar, 34)}
            <div class="min-w-0 text-left">
              <p class="text-sm font-medium truncate" style="color:#2B2228">${c.clienteNombre || 'Sin nombre'}</p>
              <p class="text-xs truncate" style="color:#6E6470">${c.hora} · ${c.servicioNombre || 'Servicio'}</p>
            </div>
          </div>
          <div class="text-right shrink-0">
            ${_badgeEstado(c.estado)}
            <p class="text-xs mt-1" style="color:${saldo > 0.009 ? '#B45309' : '#059669'};font-variant-numeric:tabular-nums">
              ${saldo > 0.009 ? formatearMoneda(saldo) + ' pend.' : 'Pagado'}
            </p>
          </div>
        </button>`;
    }).join('');
  },

  _pintarAlertas(citas, hoy) {
    const cont = document.getElementById('dash-alertas');
    if (!cont) return;

    const ahora = Date.now();
    const sinConfirmar = citas.filter((c) => c.estado === 'pendiente' && c.fin && c.fin < ahora);
    const qrVencidos = citas.filter((c) => c.qrToken && !c.qrUsadoEn && c.qrExpira && c.qrExpira < ahora);
    const sinCobrar = citas.filter((c) => {
      const total = Number(c.montoCentavos) - Number(c.descuentoCentavos || 0);
      return c.estado === 'completada' && Number(c.pagadoCentavos) < total;
    });

    const alertas = [];
    if (sinConfirmar.length) {
      alertas.push({ icono: 'bi-qr-code', color: '#B45309', texto: `${sinConfirmar.length} cita(s) ya pasaron y siguen sin confirmar`, modulo: 'citas', params: { fecha: hoy, filtro: 'pendientes' }, cta: 'Ver agenda' });
    }
    if (qrVencidos.length) {
      alertas.push({ icono: 'bi-clock-history', color: '#B45309', texto: `${qrVencidos.length} QR vencido(s): reenvía el código desde la agenda`, modulo: 'citas', params: { fecha: hoy, filtro: 'qr_vencido' }, cta: 'Ver QR' });
    }
    if (sinCobrar.length) {
      alertas.push({ icono: 'bi-cash-stack', color: '#B91C1C', texto: `${sinCobrar.length} cita(s) completadas con saldo pendiente`, modulo: 'citas', params: { fecha: hoy, filtro: 'sin_cobrar' }, cta: 'Cobrar' });
    }
    this._alertas = alertas;

    if (!alertas.length) {
      cont.style.display = 'none';
      return;
    }

    cont.style.display = '';
    cont.innerHTML = `
      <h3 class="text-sm font-semibold mb-2" style="color:#463A42">
        <i class="bi bi-exclamation-triangle" style="color:#B45309;margin-right:6px"></i> Requiere atención
      </h3>
      ${alertas.map((a, i) => `
        <button type="button" class="dash-alert-btn" onclick="window.mod_dashboard._irAlerta(${i})">
          <i class="bi ${a.icono}" style="color:${a.color}"></i>
          <span class="flex-1 min-w-0">${a.texto}</span>
          <span class="text-xs font-semibold" style="color:#6A2C55;white-space:nowrap">${a.cta} <i class="bi bi-chevron-right"></i></span>
        </button>`).join('')}
      <p class="text-xs mt-2" style="color:#9A8F97">Día operativo ${hoy}</p>`;
  },

  _irAlerta(i) {
    const a = (this._alertas || [])[i];
    if (!a) return;
    navegarA(a.modulo, a.params);
  },

  _pintarIngresos(dias) {
    const el = document.getElementById('dash-ingresos-chart');
    const canvas = el && el.querySelector('canvas');
    if (!canvas || typeof Chart === 'undefined') return;

    if (this._chart) { this._chart.destroy(); this._chart = null; }
    this._chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: dias.map((d) => d.fecha.slice(5).replace('-', '/')),
        datasets: [{
          label: 'Cobrado',
          data: dias.map((d) => d.total),
          backgroundColor: '#6A2C55',
          borderRadius: 6,
          barPercentage: 0.6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#2B2228',
            padding: 8,
            cornerRadius: 8,
            callbacks: { label: (ctx) => formatearMoneda(ctx.parsed.y) }
          }
        },
        scales: {
          y: { beginAtZero: true, ticks: { font: { size: 11 }, color: '#6E6470' }, grid: { color: '#F3EDF0' } },
          x: { ticks: { font: { size: 11 }, color: '#6E6470' }, grid: { display: false } }
        },
        onClick: (evt, elements, chart) => {
          const puntos = chart.getElementsAtEventForMode(evt, 'nearest', { intersect: true }, true);
          if (!puntos.length) return;
          const dia = dias[puntos[0].index];
          if (dia && dia.fecha) navegarA('reportes', { fecha: dia.fecha });
        },
        onHover: (e, elements) => {
          const t = e.native && e.native.target;
          if (t) t.style.cursor = elements.length ? 'pointer' : 'default';
        }
      }
    });
  },

  async _actualizarEstadoCaja(hoy) {
    const caja = await dbSql.first('caja_dias', 'fechaOperativa', hoy);
    const estadoCaja = document.getElementById('dash-caja-estado');
    const contCaja = document.getElementById('dash-caja');
    if (!estadoCaja || !contCaja) return;

    if (caja && !caja.cerradaEn) {
      // Caja abierta: mostrar totales parciales
      const pagosAbiertos = await dbSql.query(
        `SELECT SUM(montoCentavos) AS total, SUM(CASE WHEN tipo='reembolso' THEN montoCentavos ELSE 0 END) AS reembolsos FROM pagos WHERE fechaOperativa = ? AND anuladoEn IS NULL`,
        [hoy]
      );
      const totalPagos = Number(pagosAbiertos[0]?.total || 0);
      const totalReembolsos = Number(pagosAbiertos[0]?.reembolsos || 0);
      const diferencia = totalPagos - Math.abs(totalReembolsos);

      estadoCaja.textContent = 'abierta';
      estadoCaja.className = 'badge-ds badge-ok';
      contCaja.innerHTML = `
        <div class="mb-3">
          <div class="flex items-center justify-between text-xs mb-1">
            <span style="color:#574A53">Ingresos</span>
            <span style="color:#2B2228;font-weight:600;font-variant-numeric:tabular-nums">${formatearMoneda(totalPagos / 100)}</span>
          </div>
          <div style="height:6px;background:#F3EDF0;border-radius:9999px;overflow:hidden">
            <div style="height:100%;width:${totalPagos > 0 ? Math.min((totalPagos / (totalPagos - totalReembolsos || 1)) * 100, 100) : 0}%;background:#6A2C55;border-radius:9999px"></div>
          </div>
        </div>
        <div class="flex items-center justify-between text-xs mb-1">
          <span style="color:#574A53">Reembolsos</span>
          <span style="color:#B45309;font-variant-numeric:tabular-nums">${formatearMoneda(Math.abs(totalReembolsos) / 100)}</span>
        </div>
        <div class="flex items-center justify-between text-xs">
          <span style="color:#574A53">Caja actual</span>
          <span style="color:#2B2228;font-weight:600;font-variant-numeric:tabular-nums">${formatearMoneda(diferencia / 100)}</span>
        </div>
        <button class="btn-ds btn-ds-primary w-full mt-3" onclick="window.mod_dashboard.cerrarCaja()">Cerrar Caja</button>
      `;
    } else if (caja && caja.cerradaEn) {
      // Caja ya cerrada: se puede reabrir mientras siga siendo el mismo día operativo
      estadoCaja.textContent = 'cerrada';
      estadoCaja.className = 'badge-ds badge-err';
      contCaja.innerHTML = `
        <span class="text-sm" style="color:#6E6470">Caja del ${caja.fechaOperativa} cerrada el ${new Date(caja.cerradaEn).toLocaleDateString('es-MX')}. Fondos: ${formatearMoneda(caja.fondo || 0)}</span>
        <p class="text-xs mt-2" style="color:#B45309"><i class="bi bi-exclamation-circle" style="margin-right:4px"></i>Reábrela para seguir agendando, confirmando y cobrando.</p>
        <button class="btn-ds btn-ds-ghost w-full mt-3" onclick="window.mod_dashboard._confirmarReabrirCaja()">
          <i class="bi bi-arrow-counterclockwise"></i> Reabrir caja
        </button>
      `;
    } else {
      // Caja nunca abierta
      estadoCaja.textContent = 'sin abrir';
      estadoCaja.className = 'badge-ds badge-muted';
      contCaja.innerHTML = `
        <p class="text-xs mb-3" style="color:#B45309">
          <i class="bi bi-exclamation-circle" style="margin-right:4px"></i>
          Primer paso del día: abre la caja para poder agendar, confirmar y cobrar.
        </p>
        <button class="btn-ds btn-ds-primary w-full" onclick="window.mod_dashboard.abrirCaja()">Abrir Caja</button>
      `;
    }
  },

  async abrirCaja() {
    const hoy = await window.AHA_PERIODO.hoy();
    // Verificar si ya hay caja abierta hoy
    const existente = await dbSql.first('caja_dias', 'fechaOperativa', hoy);
    if (existente && !existente.cerradaEn) {
      mostrarToast('bi-exclamation-triangle', 'Caja ya abierta', 'Ya hay una caja abierta para hoy', 'alert-warning');
      return;
    }
    if (existente && existente.cerradaEn) {
      return this.reabrirCaja();
    }
    await AHA_AUDIT.sinAuto(() => dbSql.put('caja_dias', {
      fechaOperativa: hoy,
      abiertaEn: Date.now(),
      abiertaPor: window.AHA_SESION?.id || null,
      abiertaPorNombre: window.AHA_SESION?.nombre || '',
      fondo: 0,
      contado: 0,
      diferencia: 0
    }));
    await AHA_AUDIT._registrarSeguro({
      accion: 'caja.abrir',
      entidad: 'caja_dias',
      entidadId: hoy,
      detalle: { fechaOperativa: hoy }
    });
    mostrarToast('bi-cash-stack', 'Caja abierta', 'Caja del día iniciada', 'alert-success');
    await this._actualizarEstadoCaja(hoy);
  },

  async cerrarCaja() {
    const hoy = await window.AHA_PERIODO.hoy();
    const caja = await dbSql.first('caja_dias', 'fechaOperativa', hoy);
    if (!caja || caja.cerradaEn) {
      mostrarToast('bi-exclamation-triangle', 'No hay caja abierta', '', 'alert-warning');
      return;
    }

    // Calcular totales
    const pagosDelDia = await dbSql.query(
      `SELECT SUM(montoCentavos) AS total, SUM(CASE WHEN tipo='reembolso' THEN montoCentavos ELSE 0 END) AS reembolsos FROM pagos WHERE fechaOperativa = ? AND anuladoEn IS NULL`,
      [hoy]
    );
    const totalIngresos = Number(pagosDelDia[0]?.total || 0);
    const totalReembolsos = Number(pagosDelDia[0]?.reembolsos || 0);
    const neto = totalIngresos - Math.abs(totalReembolsos);

    // Actualizar caja (pk natural: fechaOperativa; dbSql convierte pesos a centavos)
    await AHA_AUDIT.sinAuto(() => dbSql.update('caja_dias', hoy, {
      cerradaEn: Date.now(),
      cerradaPor: window.AHA_SESION?.id || null,
      cerradaPorNombre: window.AHA_SESION?.nombre || null,
      contado: totalIngresos / 100,
      diferencia: neto / 100
    }));
    await AHA_AUDIT._registrarSeguro({
      accion: 'caja.cerrar',
      entidad: 'caja_dias',
      entidadId: hoy,
      detalle: { fechaOperativa: hoy, ingresos: totalIngresos / 100, reembolsos: Math.abs(totalReembolsos) / 100, neto: neto / 100 }
    });

    mostrarToast('bi-check-circle', 'Caja cerrada', 'Caja del día finalizada', 'alert-success');
    await this._actualizarEstadoCaja(hoy);
  },

  _confirmarReabrirCaja() {
    confirmarPersonalizado(
      'Reabrir caja',
      'La caja del día volverá a estar abierta para registrar pagos hasta cerrarla de nuevo.',
      'warning',
      () => window.mod_dashboard.reabrirCaja(),
      'Reabrir'
    );
  },

  async reabrirCaja() {
    const hoy = await window.AHA_PERIODO.hoy();
    const caja = await dbSql.first('caja_dias', 'fechaOperativa', hoy);
    if (!caja || !caja.cerradaEn) {
      mostrarToast('bi-exclamation-triangle', 'No hay caja cerrada', 'La caja del día ya está abierta o no existe', 'alert-warning');
      return;
    }

    await AHA_AUDIT.sinAuto(() => dbSql.update('caja_dias', hoy, {
      abiertaEn: Date.now(),
      abiertaPor: window.AHA_SESION?.id || null,
      abiertaPorNombre: window.AHA_SESION?.nombre || '',
      cerradaEn: null,
      cerradaPor: null,
      cerradaPorNombre: null,
      contado: 0,
      diferencia: 0
    }));
    await AHA_AUDIT._registrarSeguro({
      accion: 'caja.reabrir',
      entidad: 'caja_dias',
      entidadId: hoy,
      detalle: { fechaOperativa: hoy }
    });

    mostrarToast('bi-arrow-counterclockwise', 'Caja reabierta', 'Puedes seguir registrando pagos', 'alert-success');
    await this._actualizarEstadoCaja(hoy);
  },

  /* ---------- Calendario secundario ---------- */
  async _cargarCalendario() {
    if (!this._profesionales.length) {
      this._profesionales = await dbLocal.getAll('profesionales');
    }
    this._citasCal = await dbLocal.getAll('citas');
    await this._renderMiniCalendario();
  },

  async _renderMiniCalendario() {
    const isMonth = this._vistaMini === 'month';
    const profesionales = this._profesionales;
    const citas = this._citasCal || [];

    const today = new Date();
    const dayOfWeek = today.getDay();
    const mon = new Date(today);
    mon.setDate(today.getDate() - ((dayOfWeek + 6) % 7));

    let dataCols;
    const dayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

    if (isMonth) {
      const year = today.getFullYear();
      const month = today.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      const firstMon = new Date(firstDay);
      firstMon.setDate(firstDay.getDate() - ((firstDay.getDay() + 6) % 7));
      const weeks = [];
      const cursor = new Date(firstMon);
      while (cursor <= lastDay || cursor.getMonth() === month) {
        const weekStart = new Date(cursor);
        const weekEnd = new Date(cursor);
        weekEnd.setDate(cursor.getDate() + 6);
        weeks.push({ start: weekStart, end: weekEnd });
        cursor.setDate(cursor.getDate() + 7);
        if (weeks.length >= 6) break;
      }
      dataCols = weeks.map((w, i) => {
        const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        return { key: 'sem' + i, label: 'Sem ' + (i + 1), dates: { start: iso(w.start), end: iso(w.end) }, hideMobile: false };
      });
      const monthName = today.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
      this._texto('mini-cal-title', 'Calendario — ' + monthName.charAt(0).toUpperCase() + monthName.slice(1));
      this._texto('mini-cal-range', weeks.length + ' semanas');
    } else {
      const weekDates = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(mon);
        d.setDate(mon.getDate() + i);
        weekDates.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
      }
      dataCols = weekDates.map((d, i) => ({
        key: d,
        label: dayNames[i] + ' ' + parseInt(d.split('-')[2], 10),
        dates: { start: d, end: d },
        hideMobile: i >= 5
      }));
      this._texto('mini-cal-title', 'Calendario semanal');
      this._texto('mini-cal-range',
        dayNames[0] + ' ' + weekDates[0].split('-').slice(1).join('/') + ' — ' +
        dayNames[6] + ' ' + weekDates[6].split('-').slice(1).join('/'));
    }

    const counts = {};
    const totalsPorProf = {};
    for (const c of citas) {
      for (const col of dataCols) {
        if (c.fecha >= col.dates.start && c.fecha <= col.dates.end) {
          const k = String(c.profesionalId) + '|' + col.key;
          counts[k] = (counts[k] || 0) + 1;
          totalsPorProf[String(c.profesionalId)] = (totalsPorProf[String(c.profesionalId)] || 0) + 1;
        }
      }
    }

    const totalProfCount = profesionales.length;
    let displayed = profesionales;
    if (!this._verTodosProf) {
      displayed = [...profesionales]
        .map((p) => ({ p, total: totalsPorProf[String(p.id)] || 0 }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5)
        .map((x) => x.p);
    }
    if (displayed.length === 0) displayed = profesionales.slice(0, 5);

    this._texto('mini-cal-subtitle', isMonth
      ? (this._verTodosProf ? `Todos los profesionales (${totalProfCount})` : `Top ${displayed.length} del mes`)
      : (this._verTodosProf ? `Mostrando todos (${totalProfCount})` : `Top ${displayed.length} de la semana`));

    const elBtn = document.getElementById('btn-ver-todos');
    if (elBtn) {
      if (!this._verTodosProf && totalProfCount > displayed.length) {
        elBtn.style.display = 'inline-block';
        elBtn.textContent = 'Ver todos (' + totalProfCount + ')';
      } else if (this._verTodosProf) {
        elBtn.style.display = 'inline-block';
        elBtn.textContent = 'Ver top 5';
      } else {
        elBtn.style.display = 'none';
      }
    }

    const tabW = document.getElementById('tab-vista-semana');
    const tabM = document.getElementById('tab-vista-mes');
    if (tabW && tabM) {
      tabW.classList.toggle('active', !isMonth);
      tabM.classList.toggle('active', isMonth);
    }

    const cont = document.getElementById('mini-cal-cards');
    if (!cont) return;

    if (!profesionales.length) {
      cont.innerHTML = `
        <div class="text-center py-6">
          <p class="text-sm" style="color:#6E6470">Aún no hay profesionales</p>
          <button class="btn-ds btn-ds-ghost btn-ds-sm mt-2"
                  onclick="window.accionPendiente='nuevoProfesional'; navegarA('profesionales')">
            <i class="bi bi-person-plus"></i> Agregar profesional
          </button>
        </div>`;
      return;
    }

    cont.innerHTML = displayed.map((p) => {
      const profId = String(p.id);
      const total = totalsPorProf[profId] || 0;
      const daysHtml = dataCols.map((col) => {
        const n = counts[profId + '|' + col.key] || 0;
        const hide = col.hideMobile ? ' hide-mobile' : '';
        if (n === 0) {
          return `<span class="${hide} cal-day-cell cal-day-empty" role="button" tabindex="0"
                    onclick="navegarA('citas',{fecha:'${col.dates.start}'})"
                    onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navegarA('citas',{fecha:'${col.dates.start}'})}">—</span>`;
        }
        const bg = ['#F4E6EE', '#E7C9DA', '#D2A6BF', '#96537A', '#6A2C55'][Math.min(n - 1, 4)];
        const fg = ['#6A2C55', '#4F1F3F', '#3D1731', '#FFFFFF', '#FFFFFF'][Math.min(n - 1, 4)];
        return `<span class="${hide} cal-day-cell" style="background:${bg};color:${fg}" role="button" tabindex="0"
                  onclick="navegarA('citas',{fecha:'${col.dates.start}'})"
                  onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navegarA('citas',{fecha:'${col.dates.start}'})}"
                  title="${n} cita${n > 1 ? 's' : ''} · Abrir agenda">${n}</span>`;
      }).join('');
      const totalHtml = isMonth ? `<span class="cal-total">${total}</span>` : '';
      return `<div class="cal-prof-card">
        <div class="cal-prof-header">
          ${avatarHtml(p.nombre, p.avatar, 28)}
          <span class="cal-prof-name">${p.nombre}</span>
          ${totalHtml}
        </div>
        <div class="cal-days-row">${daysHtml}</div>
      </div>`;
    }).join('');
  },

  async _cambiarVista(mode) {
    this._vistaMini = mode;
    this._citasCal = await dbLocal.getAll('citas');
    await this._renderMiniCalendario();
  },

  async _alternarVerTodos() {
    this._verTodosProf = !this._verTodosProf;
    await this._renderMiniCalendario();
  }
};
