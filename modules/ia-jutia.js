window.mod_ia_jutia = {
  _timer: null,
  _historial: [],
  _historialKey: 'jutia_historial',

  async render() {
    const stats = await window.iaJutia.estadisticas();
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-robot" style="color:#8B5CF6;margin-right:8px"></i> IA Jutia</h2>
          <span class="text-xs font-medium px-2.5 py-1 rounded-full" style="background:rgba(139,92,246,0.12);color:#8B5CF6">Lite</span>
        </div>

        <div class="card-ds p-5">
          <h3 class="text-sm font-semibold mb-4" style="color:#374151">B\u00fasqueda Inteligente</h3>
          <div style="position:relative">
            <i class="bi bi-search" style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#9CA3AF;font-size:14px"></i>
            <input type="text" id="jutia-busqueda" class="w-full pl-10 pr-12 py-2.5 rounded-lg text-sm" style="background:#fff;border:1px solid #E5E7EB;color:#1F2937;outline:none" placeholder="Buscar clientes, profesionales, servicios..." oninput="window.mod_ia_jutia.buscar(this.value)">
            <button class="text-sm font-medium px-3 py-1.5 rounded-lg transition-all" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:#1a6b4c;color:#fff" onclick="window.mod_ia_jutia.buscar(document.getElementById('jutia-busqueda')?.value)"><i class="bi bi-search"></i></button>
          </div>
          <div id="resultados-busqueda" class="mt-4 space-y-2"></div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-graph-up" style="color:#8B5CF6;margin-right:6px"></i> Estad\u00edsticas</h3>
            <div class="space-y-3">
              <div class="flex justify-between"><span style="color:#4B5563;font-size:13px">Total Clientes</span><span style="font-weight:600;color:#1F2937;font-size:14px">${stats.totalClientes}</span></div>
              <div class="flex justify-between"><span style="color:#4B5563;font-size:13px">Total Citas</span><span style="font-weight:600;color:#1F2937;font-size:14px">${stats.totalCitas}</span></div>
              <div class="flex justify-between"><span style="color:#4B5563;font-size:13px">Citas Hoy</span><span style="font-weight:600;color:#1F2937;font-size:14px">${stats.citasHoy}</span></div>
              <div class="flex justify-between"><span style="color:#4B5563;font-size:13px">Ingresos Hoy</span><span style="font-weight:600;color:#10B981;font-size:14px">${formatearMoneda(stats.ingresosHoy)}</span></div>
              <div class="flex justify-between"><span style="color:#4B5563;font-size:13px">Servicios</span><span style="font-weight:600;color:#1F2937;font-size:14px">${stats.totalServicios}</span></div>
            </div>
          </div>

          <div class="card-ds p-5">
            <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-bar-chart" style="color:#8B5CF6;margin-right:6px"></i> Predicciones</h3>
            <div id="predicciones">
              <div class="flex justify-between items-center mb-3">
                <span style="color:#4B5563;font-size:13px">Ocupaci\u00f3n promedio</span>
                <span class="font-semibold" style="color:#1F2937;font-size:14px" id="ocupacion-promedio">—</span>
              </div>
              <div style="width:100%;background:#E5E7EB;border-radius:9999px;height:10px">
                <div style="background:#1a6b4c;height:10px;border-radius:9999px;transition:all 0.5s" id="barra-ocupacion" style="width:0%"></div>
              </div>
              <div class="flex justify-between items-center mt-3">
                <span style="color:#4B5563;font-size:13px">Confianza</span>
                <span class="text-xs font-medium px-2.5 py-1 rounded-full" style="background:#F3F4F6;color:#4B5563" id="confianza-prediccion">—</span>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  },

  buscar(query) {
    const container = document.getElementById('resultados-busqueda');
    if (!container) return;
    if (this._timer) clearTimeout(this._timer);
    if (!query || query.length < 2) {
      this._mostrarHistorial();
      return;
    }
    container.innerHTML = '<div class="flex items-center justify-center py-6"><div class="spinner"></div><span class="text-xs ml-2" style="color:#9CA3AF">Buscando...</span></div>';
    this._timer = setTimeout(() => this._ejecutarBusqueda(query), 200);
  },

  _ejecutarBusqueda(query) {
    this._timer = null;
    this._guardarHistorial(query);
    const resultados = window.iaJutia.buscar(query);
    const container = document.getElementById('resultados-busqueda');
    if (!container) return;
    if (resultados.length === 0) {
      container.innerHTML = `<div class="empty-state" style="padding:24px">
        <div class="empty-state-icon" style="background:rgba(139,92,246,0.12);width:56px;height:56px">
          <i class="bi bi-person-x" style="color:#8B5CF6;font-size:24px"></i>
        </div>
        <p class="empty-state-title" style="font-size:14px">Sin resultados</p>
        <p class="empty-state-desc" style="font-size:12px">No se encontr\u00f3 "${query}"</p>
      </div>`;
      return;
    }
    container.innerHTML = `<p class="text-xs font-medium mb-2" style="color:#4B5563">${resultados.length} resultado${resultados.length > 1 ? 's' : ''}</p>` + resultados.map((r, i) => {
      const irFunc = r._tipo === 'cliente' ? `window.mod_ia_jutia.irA('clientes','accionVerCliente',${r.id})` :
        r._tipo === 'profesional' ? `window.mod_ia_jutia.irA('profesionales','accionVerProfesional',${r.id})` :
        r._tipo === 'servicio' ? `window.mod_ia_jutia.irA('servicios','',${r.id})` :
        `window.mod_ia_jutia.irA('citas','',0)`;
      const icon = r._tipo === 'cliente' ? 'bi-people' : r._tipo === 'profesional' ? 'bi-person-badge' : r._tipo === 'servicio' ? 'bi-tags' : 'bi-calendar-event';
      const subLine = r._tipo === 'cliente' ? `${r.telefono || ''}${r.email ? ' · ' + r.email : ''}` :
        r._tipo === 'profesional' ? `${r.especialidad || ''}` :
        r._tipo === 'servicio' ? `${r.categoria || ''} · ${formatearMoneda(r.precio || 0)}` :
        `${r.fecha || ''} ${r.hora ? (r.hora.slice(0,5) || '') : ''}${r.clienteNombre ? ' · ' + r.clienteNombre : ''}`;
      const tag = r._tipo === 'cliente' ? '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(139,92,246,0.1);color:#8B5CF6;font-size:10px">Cliente</span>' :
        r._tipo === 'profesional' ? '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(16,185,129,0.1);color:#10B981;font-size:10px">Profesional</span>' :
        r._tipo === 'servicio' ? '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(245,158,11,0.1);color:#F59E0B;font-size:10px">Servicio</span>' :
        '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(59,130,246,0.1);color:#3B82F6;font-size:10px">Cita</span>';
      let avatarHtml2 = '';
      if (r._tipo === 'cliente' || r._tipo === 'profesional') {
        avatarHtml2 = r.avatar ? `<img src="${r.avatar}" class="avatar-img" style="width:32px;height:32px">` : `<div class="avatar-placeholder" style="width:32px;height:32px;font-size:12px">${(r.nombre||'?')[0]}</div>`;
      } else if (r._tipo === 'servicio') {
        avatarHtml2 = `<div class="flex items-center justify-center" style="width:32px;height:32px;border-radius:50%;background:rgba(245,158,11,0.12);color:#F59E0B;font-size:16px"><i class="bi ${icon}"></i></div>`;
      } else {
        avatarHtml2 = `<div class="flex items-center justify-center" style="width:32px;height:32px;border-radius:50%;background:rgba(59,130,246,0.12);color:#3B82F6;font-size:16px"><i class="bi ${icon}"></i></div>`;
      }
      const nombreMostrar = r._tipo === 'cita' ? `${r.clienteNombre || 'Cita'} ${r.servicioNombre ? '· ' + r.servicioNombre : ''}` : (r.nombre || '');
      return `<div class="flex items-center gap-3 p-3 rounded-xl stagger-item cursor-pointer hover:bg-gray-50 transition-colors" style="animation-delay:${i*50}ms;border:1px solid #F3F4F6" onclick="${irFunc}">
        ${avatarHtml2}
        <div class="flex-1 min-w-0"><p class="font-medium text-sm truncate" style="color:#1F2937">${nombreMostrar} ${tag}</p><p class="text-xs truncate" style="color:#6B7280;margin-top:1px">${subLine}</p></div>
        <i class="bi bi-chevron-right" style="color:#9CA3AF;font-size:12px"></i>
      </div>`;
    }).join('');
  },

  _cargarHistorial() {
    try { const raw = localStorage.getItem(this._historialKey); if (raw) this._historial = JSON.parse(raw); } catch {}
  },

  _guardarHistorial(q) {
    this._historial = [q, ...this._historial.filter(h => h !== q)].slice(0, 8);
    try { localStorage.setItem(this._historialKey, JSON.stringify(this._historial)); } catch {}
  },

  _mostrarHistorial() {
    const container = document.getElementById('resultados-busqueda');
    if (!container) return;
    if (this._historial.length === 0) {
      container.innerHTML = `<div class="empty-state" style="padding:24px">
        <div class="empty-state-icon" style="background:rgba(139,92,246,0.12);width:56px;height:56px">
          <i class="bi bi-search" style="color:#8B5CF6;font-size:24px"></i>
        </div>
        <p class="empty-state-title" style="font-size:14px">Escribe al menos 2 caracteres</p>
        <p class="empty-state-desc" style="font-size:12px">Busca por nombre, tel\u00e9fono o email</p>
      </div>`;
      return;
    }
    container.innerHTML = `<p class="text-xs font-medium mb-2" style="color:#4B5563"><i class="bi bi-clock-history" style="margin-right:4px"></i>B\u00fasquedas recientes</p>
      <div class="flex flex-wrap gap-1.5">${this._historial.map(h => `<button class="text-xs px-2.5 py-1.5 rounded-lg transition-colors" style="background:#F3F4F6;color:#4B5563;border:none;cursor:pointer;font-family:inherit" onclick="document.getElementById('jutia-busqueda').value='${h.replace(/'/g,"\\'")}';window.mod_ia_jutia.buscar('${h.replace(/'/g,"\\'")}')">${h}</button>`).join('')}
      </div>`;
  },

  irA(modulo, flag, id) {
    if (flag) window[flag] = id;
    navegarA(modulo);
  },

  async postRender() {
    this._cargarHistorial();
    if (!window.iaJutia.listo) {
      await window.iaJutia.init();
      await window.iaJutia.indexarTodo();
    }
    const pred = await window.iaJutia.predecirOcupacion();
    const elPromedio = document.getElementById('ocupacion-promedio');
    const elBarra = document.getElementById('barra-ocupacion');
    const elConfianza = document.getElementById('confianza-prediccion');
    if (elPromedio) elPromedio.textContent = pred.promedio + ' citas/d\u00eda';
    if (elBarra) elBarra.style.width = Math.min(pred.promedio * 10, 100) + '%';
    if (elConfianza) {
      elConfianza.textContent = pred.confianza;
      elConfianza.className = 'text-xs font-medium px-2.5 py-1 rounded-full ' + (pred.confianza === 'alta' ? 'bg-success/10 text-success' : pred.confianza === 'media' ? 'bg-warning/10 text-warning' : 'bg-gray-100 text-gray-400');
    }
    const elPred = document.getElementById('predicciones');
    if (pred.diaPico && pred.diaValle && elPred) {
      const picoHtml = pred.diaPico ? `<div class="flex justify-between mt-3"><span style="color:#4B5563;font-size:12px">\uD83D\uDD25 D\u00eda pico</span><span style="color:#1F2937;font-size:12px;font-weight:500">${pred.diaPico} (${pred.porDiaSemana[pred.diaPico]} citas)</span></div>` : '';
      const valleHtml = pred.diaValle ? `<div class="flex justify-between"><span style="color:#4B5563;font-size:12px">\uD83C\uDF4B D\u00eda valle</span><span style="color:#1F2937;font-size:12px;font-weight:500">${pred.diaValle} (${pred.porDiaSemana[pred.diaValle]} citas)</span></div>` : '';
      const infoHtml = `<div style="border-top:1px solid #F3F4F6;margin-top:8px;padding-top:8px">${picoHtml}${valleHtml}</div>`;
      const existing = elPred.querySelector('.pred-info');
      if (existing) existing.remove();
      const div = document.createElement('div');
      div.className = 'pred-info';
      div.innerHTML = infoHtml;
      elPred.appendChild(div);
    }
  }
};
