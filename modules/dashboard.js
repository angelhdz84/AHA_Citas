window.mod_dashboard = {
  _profColors: ['#1a6b4c','#7C3AED','#D97706','#0284C7','#DC2626','#0891B2','#16A34A','#E11D48','#0D9488','#6D28D9'],
  _viewCitas: [],
  _viewProfesionales: [],
  _viewShowAll: false,
  _viewMode: 'week',

  async render() {
    const citasHoy = await dbLocal.where('citas', 'fecha', hoy());
    return `
      <div class="space-y-6">
        <div class="mb-2">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-speedometer2" style="color:#1a6b4c;margin-right:8px"></i> Dashboard</h2>
          <button class="btn-ds btn-ds-primary w-full mt-3" onclick="window.accionPendiente='nuevaCita'; navegarA('citas')"><i class="bi bi-plus-circle"></i> Nueva Cita</button>
          <div class="grid grid-cols-3 gap-2 mt-2">
            <button class="qa-card qa-card-purple" onclick="window.accionPendiente='nuevoCliente'; navegarA('clientes')"><i class="bi bi-person-plus"></i><span>Cliente</span></button>
            <button class="qa-card qa-card-amber" onclick="window.accionPendiente='nuevoServicio'; navegarA('servicios')"><i class="bi bi-tags"></i><span>Servicio</span></button>
            <button class="qa-card qa-card-blue" onclick="window.accionPendiente='nuevoProfesional'; navegarA('profesionales')"><i class="bi bi-person-badge"></i><span>Profesional</span></button>
          </div>
        </div>

        <div class="card-ds kpi-hero p-4 flex items-center justify-between">
          <div>
            <span class="kpi-label">Citas Hoy</span>
            <span class="kpi-value block" style="color:var(--p);font-size:32px;line-height:1.1">${citasHoy.length}</span>
          </div>
          <div class="kpi-hero-icon"><i class="bi bi-calendar-check"></i></div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div class="card-ds kpi-mini p-3 text-center">
            <i class="bi bi-people block mb-1" style="font-size:18px;color:#7C3AED"></i>
            <span class="kpi-mini-value block" style="color:#7C3AED" id="kpi-clientes">...</span>
            <span class="kpi-mini-label">Clientes</span>
          </div>
          <div class="card-ds kpi-mini p-3 text-center">
            <i class="bi bi-cash-stack block mb-1" style="font-size:18px;color:#059669"></i>
            <span class="kpi-mini-value block" style="color:#059669" id="kpi-ingresos">...</span>
            <span class="kpi-mini-label">Ingresos</span>
          </div>
          <div class="card-ds kpi-mini p-3 text-center">
            <i class="bi bi-graph-up block mb-1" style="font-size:18px;color:#D97706"></i>
            <span class="kpi-mini-value block" style="color:#D97706" id="kpi-ocupacion">...</span>
            <span class="kpi-mini-label">Ocupación</span>
          </div>
        </div>

        <div class="card-ds p-5">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-3 min-w-0">
              <h3 class="text-sm font-semibold text-gray-700 flex items-center gap-2 shrink-0">
                <i class="bi bi-calendar-week" style="color:#1a6b4c;font-size:16px"></i>
                <span id="mini-cal-title">Calendario Semanal</span>
              </h3>
              <div class="flex gap-1 shrink-0" style="background:#F3F4F6;border-radius:8px;padding:2px">
                <button class="px-2 py-1 text-xs font-medium rounded-md transition-all" id="tab-vista-semana" style="background:#fff;color:#1a6b4c;font-weight:600;border:none;font-family:inherit;cursor:pointer" onclick="window.mod_dashboard._cambiarVista('week')">Sem</button>
                <button class="px-2 py-1 text-xs font-medium rounded-md transition-all" id="tab-vista-mes" style="background:transparent;color:#6B7280;font-weight:500;border:none;font-family:inherit;cursor:pointer" onclick="window.mod_dashboard._cambiarVista('month')">Mes</button>
              </div>
            </div>
            <span class="text-xs font-medium text-gray-400 shrink-0" id="mini-cal-range">...</span>
          </div>
          <div id="mini-cal-cards" class="space-y-2"></div>
          <div class="mt-3 flex items-center gap-3">
            <span class="text-xs text-gray-400" id="mini-cal-subtitle"></span>
            <button class="text-xs font-medium px-3 py-1 rounded-full transition-all" id="btn-ver-todos" style="display:none;background:#F3F4F6;color:#1a6b4c;border:none;font-family:inherit;cursor:pointer" onclick="window.mod_dashboard._alternarVerTodos()"></button>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div class="card-ds p-5 lg:col-span-2">
            <h3 class="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <i class="bi bi-calendar-day" style="color:#1a6b4c"></i> Citas de Hoy
            </h3>
            <div class="space-y-3" id="citas-hoy-list">
              ${citasHoy.length === 0 ? '<div class="text-center py-6"><i class="bi bi-calendar-check" style="font-size:32px;color:#D1D5DB;display:block;margin-bottom:8px"></i><p class="text-sm" style="color:#9CA3AF">Sin citas para hoy</p><p class="text-xs" style="color:#D1D5DB">Un día libre — ¡aprovéchalo!</p></div>' : citasHoy.slice(0, 5).map((c, i) => `
                <div class="cite-row stagger-item" style="animation-delay:${i*70}ms">
                  <div class="flex items-center gap-3">
                    ${avatarHtml(c.clienteNombre, c.clienteAvatar, 36)}
                    <div><p class="text-sm font-medium" style="color:#1F2937">${c.clienteNombre || 'Sin nombre'}</p><p class="text-xs" style="color:#4B5563">${c.hora} — ${c.servicioNombre || ''}</p></div>
                  </div>
                  <span class="text-xs font-medium px-2.5 py-1 rounded-full ${c.estado === 'completada' ? 'badge-ok' : c.estado === 'cancelada' ? 'badge-err' : 'badge-warn'}">${c.estado || 'pendiente'}</span>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="card-ds p-5 lg:col-span-3">
            <h3 class="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <i class="bi bi-graph-up" style="color:#1a6b4c"></i> Próximos 7 Días
            </h3>
            <div id="proximos-dias-chart" class="w-full" style="height:260px"><canvas></canvas></div>
          </div>
        </div>
      </div>`;
  },

  async postRender() {
    const [citas, stats] = await Promise.all([
      dbLocal.getAll('citas'),
      window.iaJutia.estadisticas()
    ]);
    this._viewCitas = citas;
    const elClientes = document.getElementById('kpi-clientes');
    const elIngresos = document.getElementById('kpi-ingresos');
    const elOcupacion = document.getElementById('kpi-ocupacion');
    if (elClientes) elClientes.textContent = stats.totalClientes;
    if (elIngresos) elIngresos.textContent = formatearMoneda(stats.ingresosHoy);
    if (elOcupacion) elOcupacion.textContent = (stats.citasPendientes > 0 ? Math.round((stats.citasHoy / (stats.citasHoy + stats.citasPendientes)) * 100) : 0) + '%';

    await this._renderMiniCalendario();

    const el = document.getElementById('proximos-dias-chart');
    const canvas = el?.querySelector('canvas');
    if (canvas && el?.isConnected && el.offsetWidth >= 50 && typeof Chart !== 'undefined') {
      const dias = [];
      const hoyDate = new Date();
      for (let i = 0; i < 7; i++) {
        const d = new Date(hoyDate);
        d.setDate(hoyDate.getDate() + i);
        const label = d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' });
        dias.push({ label, count: citas.filter(c => c.fecha === d.toISOString().split('T')[0]).length });
      }
      if (this._chart) { this._chart.destroy(); this._chart = null; }
      try {
        this._chart = new Chart(canvas, {
          type: 'bar',
          data: { labels: dias.map(d => d.label), datasets: [{ label: 'Citas', data: dias.map(d => d.count || 0), backgroundColor: '#1a6b4c', borderRadius: 6, barPercentage: 0.6 }] },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1F2937', titleFont: { size: 12 }, bodyFont: { size: 11 }, padding: 8, cornerRadius: 8 } },
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 11 }, color: '#6B7280' }, grid: { color: '#F3F4F6' } }, x: { ticks: { font: { size: 11 }, color: '#6B7280' }, grid: { display: false } } }
          }
        });
      } catch(e) { console.warn('Chart render error:', e); }
    }
  },

  async _renderMiniCalendario() {
    const isMonth = this._viewMode === 'month';
    if (this._viewProfesionales.length === 0) {
      this._viewProfesionales = await dbLocal.getAll('profesionales');
    }
    const profesionales = this._viewProfesionales;
    const citas = this._viewCitas;

    const today = new Date();
    const dayOfWeek = today.getDay();
    const mon = new Date(today);
    mon.setDate(today.getDate() - ((dayOfWeek + 6) % 7));

    let dataCols, colLabels;
    const dayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

    if (isMonth) {
      const year = today.getFullYear();
      const month = today.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      const firstMon = new Date(firstDay);
      firstMon.setDate(firstDay.getDate() - ((firstDay.getDay() + 6) % 7));
      const weeks = [];
      let cursor = new Date(firstMon);
      while (cursor <= lastDay || cursor.getMonth() === month) {
        const weekStart = new Date(cursor);
        const weekEnd = new Date(cursor);
        weekEnd.setDate(cursor.getDate() + 6);
        weeks.push({ start: weekStart, end: weekEnd });
        cursor.setDate(cursor.getDate() + 7);
        if (weeks.length >= 6) break;
      }
      while (weeks.length > 0 && weeks[weeks.length - 1].start.getMonth() > month + 1) {
        weeks.pop();
      }
      colLabels = weeks.map((w, i) => `Sem ${i + 1}`);
      dataCols = weeks.map((w, i) => {
        const startStr = w.start.toISOString().split('T')[0];
        const endStr = w.end.toISOString().split('T')[0];
        return { key: 'sem' + i, label: colLabels[i], dates: { start: startStr, end: endStr }, hideMobile: false };
      });
      const monthName = today.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
      document.getElementById('mini-cal-title').textContent = 'Mini Calendario — ' + monthName.charAt(0).toUpperCase() + monthName.slice(1);
      document.getElementById('mini-cal-range').textContent = weeks.length + ' semanas';
    } else {
      const weekDates = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(mon);
        d.setDate(mon.getDate() + i);
        weekDates.push(d.toISOString().split('T')[0]);
      }
      colLabels = weekDates.map((d, i) => {
        const dayNum = parseInt(d.split('-')[2]);
        return dayNames[i] + ' ' + dayNum;
      });
      dataCols = weekDates.map((d, i) => ({ key: d, label: colLabels[i], dates: { start: d, end: d }, hideMobile: i >= 5 }));
      document.getElementById('mini-cal-title').textContent = 'Mini Calendario Semanal';
      document.getElementById('mini-cal-range').textContent =
        dayNames[0] + ' ' + weekDates[0].split('-').slice(1).join('/') + ' — ' +
        dayNames[6] + ' ' + weekDates[6].split('-').slice(1).join('/');
    }

    const counts = {};
    const totalsPorProf = {};
    for (const c of citas) {
      const cFec = c.fecha;
      for (const col of dataCols) {
        if (cFec >= col.dates.start && cFec <= col.dates.end) {
          const k = String(c.profesionalId) + '|' + col.key;
          counts[k] = (counts[k] || 0) + 1;
          totalsPorProf[String(c.profesionalId)] = (totalsPorProf[String(c.profesionalId)] || 0) + 1;
        }
      }
    }

    const totalProfCount = profesionales.length;
    let displayed = profesionales;
    if (!this._viewShowAll) {
      displayed = [...profesionales]
        .map(p => ({ p, total: totalsPorProf[String(p.id)] || 0 }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5)
        .map(x => x.p);
    }
    if (displayed.length === 0) displayed = profesionales.slice(0, 5);

    const elSub = document.getElementById('mini-cal-subtitle');
    const elBtn = document.getElementById('btn-ver-todos');
    if (elSub) {
      elSub.textContent = isMonth
        ? (this._viewShowAll ? `Todos los profesionales (${totalProfCount})` : `Top ${displayed.length} profesionales del mes`)
        : (this._viewShowAll ? `Mostrando todos (${totalProfCount})` : `Top ${displayed.length} con más citas esta semana`);
    }
    if (elBtn) {
      if (!this._viewShowAll && totalProfCount > displayed.length) {
        elBtn.style.display = 'inline-block'; elBtn.textContent = 'Ver todos (' + totalProfCount + ')';
      } else if (this._viewShowAll) {
        elBtn.style.display = 'inline-block'; elBtn.textContent = 'Ver top 5';
      } else {
        elBtn.style.display = 'none';
      }
    }

    const tabW = document.getElementById('tab-vista-semana');
    const tabM = document.getElementById('tab-vista-mes');
    if (tabW && tabM) {
      if (isMonth) {
        tabW.style.background = 'transparent'; tabW.style.color = '#6B7280'; tabW.style.fontWeight = '500';
        tabM.style.background = '#fff'; tabM.style.color = '#1a6b4c'; tabM.style.fontWeight = '600';
      } else {
        tabW.style.background = '#fff'; tabW.style.color = '#1a6b4c'; tabW.style.fontWeight = '600';
        tabM.style.background = 'transparent'; tabM.style.color = '#6B7280'; tabM.style.fontWeight = '500';
      }
    }

    const thead = document.getElementById('mini-cal-cards');
    if (thead) {
      thead.innerHTML = displayed.map(p => {
        const profId = String(p.id);
        const total = totalsPorProf[profId] || 0;
        const daysHtml = dataCols.map(col => {
          const n = counts[profId + '|' + col.key] || 0;
          const hide = col.hideMobile ? ' hide-mobile' : '';
          if (n === 0) return `<span class="${hide} cal-day-cell cal-day-empty" onclick="abrirModalCitasProfesional(${p.id},'${col.key}')">—</span>`;
          const bg = ['#D1FAE5','#A7F3D0','#6EE7B7','#34D399','#10B981'][Math.min(n-1,4)];
          const fg = ['#065F46','#065F46','#064E3B','#064E3B','#FFFFFF'][Math.min(n-1,4)];
          return `<span class="${hide} cal-day-cell" style="background:${bg};color:${fg}" onclick="abrirModalCitasProfesional(${p.id},'${col.key}')" title="${n} cita${n>1?'s':''}">${n}</span>`;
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
    }
  },

  async _cambiarVista(mode) {
    this._viewMode = mode;
    await this._renderMiniCalendario();
  },

  async _alternarVerTodos() {
    this._viewShowAll = !this._viewShowAll;
    await this._renderMiniCalendario();
  }
};