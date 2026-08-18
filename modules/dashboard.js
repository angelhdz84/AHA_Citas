window.mod_dashboard = {
  _profColors: ['#1a6b4c','#2563EB','#D97706','#7C3AED','#DC2626','#0891B2','#16A34A','#E11D48','#0D9488','#9333EA'],
  _viewCitas: [],
  _viewProfesionales: [],
  _viewShowAll: false,
  _viewMode: 'week',

  async render() {
    const citasHoy = await dbLocal.where('citas', 'fecha', hoy());
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between mb-2">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-speedometer2" style="color:#1a6b4c;margin-right:8px"></i> Dashboard</h2>
          <div class="dashboard-actions flex flex-wrap items-center gap-2">
            <button class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:-translate-y-0.5" style="background:rgba(26,107,76,0.1);color:#1a6b4c;border:none;font-family:inherit;cursor:pointer" onclick="window.accionPendiente='nuevaCita'; navegarA('citas')"><i class="bi bi-plus-circle"></i> Nueva Cita</button>
            <button class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:-translate-y-0.5" style="background:rgba(139,92,246,0.1);color:#8B5CF6;border:none;font-family:inherit;cursor:pointer" onclick="window.accionPendiente='nuevoCliente'; navegarA('clientes')"><i class="bi bi-person-plus"></i> Nuevo Cliente</button>
            <button class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:-translate-y-0.5" style="background:rgba(16,185,129,0.1);color:#10B981;border:none;font-family:inherit;cursor:pointer" onclick="window.accionPendiente='nuevoServicio'; navegarA('servicios')"><i class="bi bi-tags"></i> Nuevo Servicio</button>
            <button class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:-translate-y-0.5" style="background:rgba(139,92,246,0.1);color:#8B5CF6;border:none;font-family:inherit;cursor:pointer" onclick="window.accionPendiente='nuevoProfesional'; navegarA('profesionales')"><i class="bi bi-person-plus"></i> Nuevo Profesional</button>
          </div>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Citas Hoy</span>
              <i class="bi bi-calendar-check text-primary" style="font-size:20px"></i>
            </div>
            <span class="kpi-value" style="color:var(--p)">${citasHoy.length}</span>
          </div>
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Clientes</span>
              <i class="bi bi-people" style="font-size:20px;color:#8B5CF6"></i>
            </div>
            <span class="kpi-value" style="color:#8B5CF6" id="kpi-clientes">...</span>
          </div>
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Ingresos Hoy</span>
              <i class="bi bi-cash-stack" style="font-size:20px;color:#10B981"></i>
            </div>
            <span class="kpi-value" style="color:#10B981" id="kpi-ingresos">...</span>
          </div>
          <div class="card-ds p-5">
            <div class="flex items-center justify-between mb-1">
              <span class="kpi-label">Ocupación</span>
              <i class="bi bi-graph-up" style="font-size:20px;color:#F59E0B"></i>
            </div>
            <span class="kpi-value" style="color:#F59E0B" id="kpi-ocupacion">...</span>
          </div>
        </div>

        <div class="card-ds p-5">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-4">
              <h3 class="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <i class="bi bi-calendar-week" style="color:#1a6b4c;font-size:16px"></i>
                <span id="mini-cal-title">Mini Calendario Semanal</span>
              </h3>
              <div class="flex gap-1" style="background:#F3F4F6;border-radius:8px;padding:2px">
                <button class="px-3 py-1 text-xs font-medium rounded-md transition-all" id="tab-vista-semana" style="background:#fff;color:#1a6b4c;font-weight:600;border:none;font-family:inherit;cursor:pointer" onclick="window.mod_dashboard._cambiarVista('week')">Semana</button>
                <button class="px-3 py-1 text-xs font-medium rounded-md transition-all" id="tab-vista-mes" style="background:transparent;color:#6B7280;font-weight:500;border:none;font-family:inherit;cursor:pointer" onclick="window.mod_dashboard._cambiarVista('month')">Mes</button>
              </div>
            </div>
            <span class="text-xs font-medium text-gray-400" id="mini-cal-range">...</span>
          </div>
          <table class="mini-cal" id="mini-cal-tbl">
            <thead id="mini-cal-thead"></thead>
            <tbody id="mini-cal-tbody"></tbody>
          </table>
          <div class="mt-2 flex items-center gap-3">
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
                <div class="flex items-center justify-between p-3 rounded-lg stagger-item" style="background:#F9FAFB;animation-delay:${i*70}ms">
                  <div class="flex items-center gap-3">
                    ${avatarHtml(c.clienteNombre, c.clienteAvatar, 36)}
                    <div><p class="text-sm font-medium" style="color:#1F2937">${c.clienteNombre || 'Sin nombre'}</p><p class="text-xs" style="color:#4B5563">${c.hora} — ${c.servicioNombre || ''}</p></div>
                  </div>
                  <span class="text-xs font-medium px-2.5 py-1 rounded-full ${c.estado === 'completada' ? 'bg-success/10 text-success' : c.estado === 'cancelada' ? 'bg-error/10 text-error' : 'bg-warning/10 text-warning'}">${c.estado || 'pendiente'}</span>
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

    const thead = document.getElementById('mini-cal-thead');
    if (thead) {
      const colWidth = isMonth ? 90 : 72;
      const totalColHtml = isMonth ? '<th style="text-align:center;padding:0 4px 6px;font-weight:600;color:#1a6b4c;font-size:11px;border-bottom:1px solid #E5E7EB;min-width:50px">Total</th>' : '';
      thead.innerHTML = '<tr><th style="width:130px;text-align:left;font-weight:600;color:#374151;padding-bottom:6px;font-size:12px;">Profesional</th>' +
        dataCols.map(col => {
          const hide = col.hideMobile ? ' hide-mobile' : '';
          return `<th class="${hide}" style="text-align:center;padding:0 3px 6px;font-weight:500;color:#6B7280;font-size:10px;text-transform:uppercase;letter-spacing:.04em;border-bottom:1px solid #E5E7EB;min-width:${colWidth}px">${col.label}</th>`;
        }).join('') + totalColHtml + '</tr>';
    }

    const tbody = document.getElementById('mini-cal-tbody');
    if (tbody) {
      const totalColHtml = isMonth ? (n) => `<td style="text-align:center;padding:3px 2px;font-weight:700;color:#1a6b4c;font-size:13px">${n}</td>` : () => '';
      tbody.innerHTML = displayed.map(p => {
        const profId = String(p.id);
        return '<tr>' +
          `<td style="padding:4px 0;vertical-align:middle"><div style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#1E293B;white-space:nowrap">
            ${avatarHtml(p.nombre, p.avatar, 22)}
            <span class="prof-name">${p.nombre}</span>
          </div></td>` +
          dataCols.map(col => {
            const n = counts[profId + '|' + col.key] || 0;
            const hide = col.hideMobile ? ' hide-mobile' : '';
            if (n === 0) return `<td class="${hide}" style="text-align:center;padding:2px 1px"><span style="color:#D1D5DB;font-size:12px">—</span></td>`;
            const bg = ['#D1FAE5','#A7F3D0','#6EE7B7','#34D399','#10B981'][Math.min(n-1,4)];
            const fg = ['#065F46','#065F46','#064E3B','#064E3B','#FFFFFF'][Math.min(n-1,4)];
            return `<td class="${hide}" style="text-align:center;padding:2px 1px"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;background:${bg};color:${fg};transition:all .15s" onclick="abrirModalCitasProfesional(${p.id},'${col.key}')" title="${n} cita${n>1?'s':''}">${n}</span></td>`;
          }).join('') +
          (isMonth ? `<td style="text-align:center;padding:3px 2px;font-weight:700;color:#1a6b4c;font-size:13px">${totalsPorProf[profId] || 0}</td>` : '') +
        '</tr>';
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