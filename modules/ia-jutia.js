window.mod_ia_jutia = {
  _timer: null,
  _historial: [],
  _historialKey: 'jutia_historial',

  async render() {
    const stats = await window.iaJutia.estadisticas();
    const kb = window.iaKb && window.iaKb.listo;
    const backendLabel = kb ? (window.iaKb.backend === 'sqlite' ? 'SQLite FTS5' : 'Dexie + FlexSearch') : 'Inicializando...';
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold" style="color:#1F2937"><i class="bi bi-robot" style="color:#8B5CF6;margin-right:8px"></i> IA Jutia</h2>
          <span class="text-xs font-medium px-2.5 py-1 rounded-full" style="background:rgba(139,92,246,0.12);color:#8B5CF6">${kb ? 'Full' : 'Lite'} · ${backendLabel}</span>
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

        <div class="card-ds p-5">
          <h3 class="text-sm font-semibold mb-4" style="color:#374151"><i class="bi bi-journal-text" style="color:#8B5CF6;margin-right:6px"></i> Base de Conocimiento <span class="text-xs font-normal" style="color:#9CA3AF">(preg\u00fantale a tus documentos)</span></h3>
          <div class="flex flex-wrap items-center gap-2 mb-4">
            <input type="file" id="jutia-doc-file" accept=".txt,.md,.docx,.pdf" style="display:none" onchange="window.mod_ia_jutia.agregarDoc(this)">
            <button class="text-xs font-medium px-3.5 py-2 rounded-lg transition-all" style="background:#1a6b4c;color:#fff;border:none;cursor:pointer;font-family:inherit" onclick="document.getElementById('jutia-doc-file').click()"><i class="bi bi-upload mr-1"></i>Cargar documento</button>
            <span class="text-xs" style="color:#9CA3AF">TXT · MD · DOCX · PDF</span>
          </div>
          <div id="lista-documentos" class="space-y-2"></div>
        </div>

        <div class="card-ds p-5">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-sm font-semibold" style="color:#374151"><i class="bi bi-chat-dots" style="color:#8B5CF6;margin-right:6px"></i> Pregunta a tus documentos</h3>
            <button class="text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors" style="background:transparent;color:#6B7280;border:1px solid #E5E7EB;cursor:pointer;font-family:inherit" onclick="window.mod_ia_jutia.limpiarChat()"><i class="bi bi-plus-circle mr-1"></i>Nuevo chat</button>
          </div>
          <div id="chat-conversacion" class="mb-4" style="max-height:380px;overflow-y:auto"></div>
          <div style="position:relative">
            <i class="bi bi-question-circle" style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#9CA3AF;font-size:14px"></i>
            <input type="text" id="jutia-pregunta" class="w-full pl-10 pr-12 py-2.5 rounded-lg text-sm" style="background:#fff;border:1px solid #E5E7EB;color:#1F2937;outline:none" placeholder="Ej: ¿Cu\u00e1l es la pol\u00edtica de cancelaci\u00f3n?" onkeydown="if(event.key==='Enter')window.mod_ia_jutia.preguntar()">
            <button class="text-sm font-medium px-3 py-1.5 rounded-lg transition-all" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:#8B5CF6;color:#fff;border:none;cursor:pointer;font-family:inherit" onclick="window.mod_ia_jutia.preguntar()"><i class="bi bi-send"></i></button>
          </div>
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

  async _ejecutarBusqueda(query) {
    this._timer = null;
    this._guardarHistorial(query);
    const [bd, docs] = await Promise.all([
      window.iaJutia.buscar(query),
      (window.iaKb && window.iaKb.listo) ? window.iaKb.buscar(query, 4) : Promise.resolve([])
    ]);
    const resultados = [
      ...bd,
      ...docs.map(d => ({ ...d, _tipo: 'documento' }))
    ];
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
        r._tipo === 'cita' ? `window.mod_ia_jutia.irA('citas','',0)` :
        `window.mod_ia_jutia.preguntarDesdeBusqueda('${query.replace(/'/g, "\\'")}')`;
      const icon = r._tipo === 'cliente' ? 'bi-people' : r._tipo === 'profesional' ? 'bi-person-badge' : r._tipo === 'servicio' ? 'bi-tags' : r._tipo === 'cita' ? 'bi-calendar-event' : 'bi-journal-text';
      const subLine = r._tipo === 'cliente' ? `${r.telefono || ''}${r.email ? ' · ' + r.email : ''}` :
        r._tipo === 'profesional' ? `${r.especialidad || ''}` :
        r._tipo === 'servicio' ? `${r.categoria || ''} · ${formatearMoneda(r.precio || 0)}` :
        r._tipo === 'cita' ? `${r.fecha || ''} ${r.hora ? (r.hora.slice(0,5) || '') : ''}${r.clienteNombre ? ' · ' + r.clienteNombre : ''}` :
        (r.snippet || r.texto || '').slice(0, 90) + ((r.snippet || r.texto || '').length > 90 ? '…' : '');
      const tag = r._tipo === 'cliente' ? '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(139,92,246,0.1);color:#8B5CF6;font-size:10px">Cliente</span>' :
        r._tipo === 'profesional' ? '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(16,185,129,0.1);color:#10B981;font-size:10px">Profesional</span>' :
        r._tipo === 'servicio' ? '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(245,158,11,0.1);color:#F59E0B;font-size:10px">Servicio</span>' :
        r._tipo === 'cita' ? '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(59,130,246,0.1);color:#3B82F6;font-size:10px">Cita</span>' :
        '<span class="text-xs px-1.5 py-0.5 rounded" style="background:rgba(139,92,246,0.1);color:#7C3AED;font-size:10px">Documento</span>';
      let avatarHtml2 = '';
      if (r._tipo === 'cliente' || r._tipo === 'profesional') {
        avatarHtml2 = r.avatar ? `<img src="${r.avatar}" class="avatar-img" style="width:32px;height:32px">` : `<div class="avatar-placeholder" style="width:32px;height:32px;font-size:12px">${(r.nombre||'?')[0]}</div>`;
      } else if (r._tipo === 'servicio') {
        avatarHtml2 = `<div class="flex items-center justify-center" style="width:32px;height:32px;border-radius:50%;background:rgba(245,158,11,0.12);color:#F59E0B;font-size:16px"><i class="bi ${icon}"></i></div>`;
      } else if (r._tipo === 'cita') {
        avatarHtml2 = `<div class="flex items-center justify-center" style="width:32px;height:32px;border-radius:50%;background:rgba(59,130,246,0.12);color:#3B82F6;font-size:16px"><i class="bi ${icon}"></i></div>`;
      } else {
        avatarHtml2 = `<div class="flex items-center justify-center" style="width:32px;height:32px;border-radius:50%;background:rgba(139,92,246,0.12);color:#7C3AED;font-size:16px"><i class="bi ${icon}"></i></div>`;
      }
      const nombreMostrar = r._tipo === 'cita' ? `${r.clienteNombre || 'Cita'} ${r.servicioNombre ? '· ' + r.servicioNombre : ''}` : r._tipo === 'documento' ? (r.docNombre || 'Documento') : (r.nombre || '');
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

  /* ================= IA Jutia Full — Base de Conocimiento ================= */
  async _listarDocumentos() {
    const el = document.getElementById('lista-documentos');
    if (!el) return;
    if (!window.iaKb || !window.iaKb.listo) {
      el.innerHTML = '<p class="text-xs" style="color:#9CA3AF">Inicializando base de conocimiento...</p>';
      return;
    }
    try {
      const docs = await window.iaKb.listarDocumentos();
      if (!docs || docs.length === 0) {
        el.innerHTML = '<p class="text-xs" style="color:#9CA3AF">Aún no hay documentos. Carga un TXT, MD, DOCX o PDF.</p>';
        return;
      }
      const icon = { 'txt': 'bi-file-earmark-text', 'md': 'bi-file-earmark-richtext', 'docx': 'bi-file-earmark-word', 'pdf': 'bi-file-earmark-pdf' };
      el.innerHTML = docs.map(d => {
        const ext = (d.tipo || 'txt').toLowerCase();
        const ic = icon[ext] || 'bi-file-earmark';
        const color = ext === 'pdf' ? '#EF4444' : ext === 'docx' ? '#3B82F6' : '#8B5CF6';
        return `<div class="flex items-center gap-2 p-2.5 rounded-lg" style="border:1px solid #F3F4F6">
          <i class="bi ${ic}" style="color:${color}"></i>
          <span class="text-xs truncate flex-1" style="color:#1F2937">${d.nombre || 'Documento'}</span>
          <button class="text-xs px-2 py-1 rounded" style="background:#FEE2E2;color:#DC2626;border:none;cursor:pointer;font-family:inherit" onclick="window.mod_ia_jutia.eliminarDoc(${d.id})">Eliminar</button>
        </div>`;
      }).join('');
    } catch (e) {
      console.warn('iaKb.listar:', e);
      el.innerHTML = '<p class="text-xs" style="color:#DC2626">Error al listar documentos.</p>';
    }
  },

  agregarDoc(input) {
    if (!input || !input.files || input.files.length === 0) return;
    const file = input.files[0];
    if (!window.iaKb || !window.iaKb.listo) {
      mostrarToast('bi-exclamation-triangle', 'IA Jutia', 'La base de conocimiento aún se está inicializando', 'alert-warning', 3000);
      return;
    }
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const permitidas = ['txt', 'md', 'docx', 'pdf'];
    if (!permitidas.includes(ext)) {
      mostrarToast('bi-exclamation-triangle', 'Formato no soportado', 'Usa TXT, MD, DOCX o PDF', 'alert-error', 3500);
      return;
    }
    mostrarToast('bi-cloud-arrow-up', 'Cargando', file.name, 'alert-info', 2000);
    this._procesarArchivo(file, ext);
  },

  async _procesarArchivo(file, ext) {
    try {
      let texto = '';
      if (ext === 'txt' || ext === 'md') {
        texto = await file.text();
      } else if (ext === 'docx') {
        texto = await this._extraerDocx(file);
      } else if (ext === 'pdf') {
        texto = await this._extraerPdf(file);
      }
      if (!texto || texto.trim().length < 20) {
        mostrarToast('bi-exclamation-triangle', 'Sin texto útil', 'No se pudo extraer contenido del documento', 'alert-error', 4000);
        return;
      }
      await window.iaKb.agregarDocumento(file.name, ext, texto);
      mostrarToast('bi-check-circle', 'Documento agregado', `${file.name} (${(texto.length/1000).toFixed(1)}k chars)`, 'alert-success', 3500);
      this._listarDocumentos();
    } catch (e) {
      console.warn('Ingesta fallida:', e);
      mostrarToast('bi-x-circle', 'Error de ingesta', e.message || 'No se pudo procesar el archivo', 'alert-error', 4000);
    } finally {
      if (file) file = null;
      const input = document.getElementById('jutia-doc-file');
      if (input) input.value = '';
    }
  },

  async _extraerDocx(file) {
    if (typeof JSZip === 'undefined') throw new Error('JSZip no disponible');
    const zip = await JSZip.loadAsync(file);
    const xml = await zip.file('word/document.xml').async('string');
    // Extraer texto de <w:t>...</w:t>
    const matches = xml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
    return matches.map(m => m.replace(/<w:t[^>]*>/g, '').replace(/<\/w:t>/g, ''))
      .join(' ')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  },

  async _extraerPdf(file) {
    // Lazy-load pdfjs (solo se necesita cuando hay PDFs)
    if (typeof pdfjsLib === 'undefined') {
      await this._cargarScript('assets/js/libs/pdf.min.js');
    }
    const data = await file.arrayBuffer();
    if (typeof pdfjsLib !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/js/libs/pdf.worker.min.js';
    }
    const doc = await pdfjsLib.getDocument({ data }).promise;
    let texto = '';
    const maxPag = Math.min(doc.numPages, 50);
    for (let i = 1; i <= maxPag; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      texto += tc.items.map(it => it.str).join(' ') + '\n';
    }
    doc.destroy && doc.destroy();
    return texto;
  },

  _cargarScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('No se pudo cargar ' + src));
      document.head.appendChild(s);
    });
  },

  async eliminarDoc(id) {
    if (!window.iaKb || !window.iaKb.listo) return;
    try {
      await window.iaKb.eliminarDocumento(id);
      mostrarToast('bi-check-circle', 'Documento eliminado', '', 'alert-success', 2500);
      this._listarDocumentos();
    } catch (e) {
      console.warn('Eliminar doc:', e);
      mostrarToast('bi-x-circle', 'Error', 'No se pudo eliminar', 'alert-error', 3000);
    }
  },

  async preguntar() {
    const input = document.getElementById('jutia-pregunta');
    if (!input) return;
    const q = input.value.trim();
    if (!q) return;
    if (!window.iaKb || !window.iaKb.listo) {
      this._appendChat('ia', 'Inicializando base de conocimiento...');
      return;
    }
    input.value = '';
    this._appendChat('usuario', q);
    this._appendChat('ia', null, null, true); // typing
    let r = null;
    try {
      r = await window.iaKb.responderChat(q);
    } catch (e) {
      console.warn('responderChat:', e);
      r = { respuesta: 'Ocurrió un error al procesar tu pregunta. Intenta de nuevo.', fuentes: [] };
    } finally {
      this._quitarTyping();
    }
    this._appendChat('ia', r.respuesta, r.fuentes || []);
  },

  /* ---------- Chat con burbujas + historial persistente ---------- */
  _chatKey: 'jutia_chat',

  _renderChat() {
    const el = document.getElementById('chat-conversacion');
    if (!el) return;
    try {
      const raw = localStorage.getItem(this._chatKey);
      this._chat = raw ? JSON.parse(raw) : [];
    } catch { this._chat = []; }
    if (!this._chat || this._chat.length === 0) {
      el.innerHTML = `<div class="text-center py-6">
        <div class="flex items-center justify-center mb-3"><i class="bi bi-robot" style="font-size:32px;color:#8B5CF6"></i></div>
        <p class="text-sm font-medium mb-1" style="color:#374151">Hazme una pregunta sobre tus documentos</p>
        <p class="text-xs mb-4" style="color:#9CA3AF">Por ejemplo: pol\u00edticas, precios, horarios o requisitos</p>
        <div class="flex flex-wrap justify-center gap-1.5">
          ${['\u00bfCu\u00e1l es la pol\u00edtica de cancelaci\u00f3n?', '\u00bfQu\u00e9 servicios ofrecen y cu\u00e1nto cuestan?', '\u00bfQu\u00e9 formas de pago aceptan?', '\u00bfHay promociones para clientes nuevos?'].map(s =>
            `<button class="text-xs px-3 py-1.5 rounded-full transition-colors" style="background:#F3F4F6;color:#4B5563;border:1px solid #E5E7EB;cursor:pointer;font-family:inherit" onclick="document.getElementById('jutia-pregunta').value='${s.replace(/'/g,"\\'")}';window.mod_ia_jutia.preguntar()">${s}</button>`).join('')}
        </div>
      </div>`;
      return;
    }
    el.innerHTML = this._chat.map(m => this._burbujaHtml(m)).join('');
    el.scrollTop = el.scrollHeight;
  },

  _burbujaHtml(m) {
    if (m.rol === 'usuario') {
      return `<div class="flex justify-end mb-2"><div class="px-3.5 py-2.5 rounded-xl text-sm whitespace-pre-line" style="background:#8B5CF6;color:#fff;max-width:80%;border-bottom-right-radius:4px">${m.texto}</div></div>`;
    }
    const fuentes = (m.fuentes || []).length
      ? `<div class="mt-2 flex flex-wrap gap-1.5">${m.fuentes.slice(0, 3).map(f => `<span style="font-size:10px;padding:2px 8px;border-radius:9999px;background:rgba(139,92,246,0.1);color:#7C3AED">${f.docNombre}</span>`).join('')}</div>`
      : '';
    return `<div class="flex justify-start mb-2"><div class="px-3.5 py-2.5 rounded-xl text-sm whitespace-pre-line" style="background:#F3F4F6;color:#374151;max-width:85%;border-bottom-left-radius:4px">${m.texto}${fuentes}</div></div>`;
  },

  _appendChat(rol, texto, fuentes, typing) {
    const el = document.getElementById('chat-conversacion');
    if (!el) return;
    if (!typing) {
      if (!this._chat) this._chat = [];
      this._chat.push({ rol, texto, fuentes: fuentes || [] });
      try { localStorage.setItem(this._chatKey, JSON.stringify(this._chat)); } catch {}
    }
    if (typing) {
      el.insertAdjacentHTML('beforeend', `<div class="flex justify-start mb-2" id="chat-typing"><div class="px-3.5 py-2.5 rounded-xl" style="background:#F3F4F6"><span class="inline-block w-1.5 h-1.5 rounded-full mr-1" style="background:#9CA3AF;animation:blink 1s infinite"></span><span class="inline-block w-1.5 h-1.5 rounded-full mr-1" style="background:#9CA3AF;animation:blink 1s infinite 0.2s"></span><span class="inline-block w-1.5 h-1.5 rounded-full" style="background:#9CA3AF;animation:blink 1s infinite 0.4s"></span></div></div>`);
    } else {
      el.insertAdjacentHTML('beforeend', this._burbujaHtml({ rol, texto, fuentes }));
    }
    el.scrollTop = el.scrollHeight;
  },

  _quitarTyping() {
    const t = document.getElementById('chat-typing');
    if (t) t.remove();
  },

  limpiarChat() {
    this._chat = [];
    try { localStorage.removeItem(this._chatKey); } catch {}
    this._renderChat();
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

  /* Click en resultado tipo documento → responder en el chat con esa consulta */
  preguntarDesdeBusqueda(query) {
    const input = document.getElementById('jutia-pregunta');
    if (!input) return;
    input.value = query;
    const chat = document.getElementById('chat-conversacion');
    if (chat) chat.scrollIntoView({ behavior: 'smooth', block: 'center' });
    this.preguntar();
  },

  async postRender() {
    this._cargarHistorial();
    this._renderChat();
    if (!window.iaJutia.listo) {
      await window.iaJutia.init();
      await window.iaJutia.indexarTodo();
    }
    // IA Jutia Full: asegurar KB listo + listar documentos
    if (window.iaKb && !window.iaKb.listo) {
      await window.iaKb.init().catch(() => {});
    }
    // Estado de búsqueda: semántica (ONNX) si embeddings listos, si no keyword
    if (window.embeddings && window.embeddings.isReady()) {
      console.log('[ia-jutia] Búsqueda semántica activa (ONNX MiniLM, 384d)');
    } else {
      console.log('[ia-jutia] Embeddings aún no listos → búsqueda keyword (se activará en background)');
    }
    this._listarDocumentos();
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
