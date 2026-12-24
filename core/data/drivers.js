/* ============================================================
 * AHA Citas — Drivers SQLite
 * ------------------------------------------------------------
 * Un solo contrato para Android y Windows:
 *
 *   abrir()                  -> Promise<void>
 *   exec(sql, params)        -> Promise<{ changes }>
 *   execMultiple(sqlArray)   -> Promise<void>
 *   query(sql, params)       -> Promise<Array<object>>
 *   cerrar()                 -> Promise<void>
 *
 * El SQL vive en JS (core/data/*). El driver solo ejecuta.
 * Marcadores: siempre `?`. Valores: array en orden.
 * ============================================================ */

/* Capacitor inyecta en la WebView `window.Capacitor.Plugins[<nombre>]`
 * (p. ej. `CapacitorSQLite`). `registerPlugin()` solo existe si se cargó
 * @capacitor/core como módulo, que esta app sin bundler no usa. */
function _capacitorPlugin(nombre) {
  const cap = window.Capacitor;
  if (!cap) return null;
  if (cap.Plugins && cap.Plugins[nombre]) return cap.Plugins[nombre];
  if (typeof cap.registerPlugin === 'function') {
    if (!cap.Plugins) cap.Plugins = {};
    if (!cap.Plugins[nombre]) cap.Plugins[nombre] = cap.registerPlugin(nombre);
    return cap.Plugins[nombre] || null;
  }
  return null;
}

window.AHA_DRIVERS = {

  /* ---------- Android (Capacitor) ---------- */
  capacitor(dbName) {
    let plugin = null;
    let abierta = false;

    return {
      tipo: 'capacitor',

      async abrir() {
        // Nombre real del plugin nativo: @CapacitorPlugin(name = "CapacitorSQLite")
        plugin = _capacitorPlugin('CapacitorSQLite') || _capacitorPlugin('SQLite');
        if (!plugin) throw new Error('Plugin nativo CapacitorSQLite no disponible');
        // @capacitor-community/sqlite v7: isConnection() no existe en el
        // plugin nativo; createConnection() registra la conexión y avisa si
        // ya está registrada (p. ej. al reabrir la app).
        try {
          await plugin.createConnection({
            database: dbName,
            encrypted: false,
            mode: 'no-encryption',
            version: 1,
            readonly: false
          });
        } catch (e) {
          if (!/already exists/i.test(String((e && e.message) || e))) throw e;
        }
        const abiertaAhora = (await plugin.isDBOpen({ database: dbName, readonly: false })).result === true;
        if (!abiertaAhora) await plugin.open({ database: dbName, readonly: false });
        await plugin.execute({ database: dbName, statements: 'PRAGMA foreign_keys = ON;' });
        abierta = true;
      },

      async exec(sql, params) {
        const r = await plugin.run({ database: dbName, statement: sql, values: params || [] });
        return { changes: (r.changes && r.changes.changes) || 0 };
      },

      async execMultiple(sqlArray) {
        // execute() espera `statements` como un único string con ';',
        // no un array de sentencias.
        for (const sql of sqlArray || []) {
          if (!sql || !sql.trim()) continue;
          await plugin.execute({
            database: dbName,
            statements: sql.trim().replace(/;+\s*$/, '') + ';'
          });
        }
      },

      async query(sql, params) {
        const r = await plugin.query({ database: dbName, statement: sql, values: params || [] });
        return r.values || [];
      },

      async cerrar() {
        if (!abierta) return;
        try { await plugin.closeConnection({ database: dbName, readonly: false }); } catch (e) {}
        abierta = false;
      }
    };
  },

  /* ---------- Windows (Tauri 2) ---------- */
  tauri() {
    const invoke = (cmd, args) => {
      const t = window.__TAURI__;
      if (!t || !t.core || !t.core.invoke) {
        return Promise.reject(new Error('Tauri no disponible'));
      }
      return t.core.invoke(cmd, args);
    };

    return {
      tipo: 'tauri',

      async abrir() {
        await invoke('sql_open');
      },

      async exec(sql, params) {
        const changes = await invoke('sql_exec', { sql, params: params || [] });
        return { changes: changes || 0 };
      },

      async execMultiple(sqlArray) {
        for (const sql of sqlArray || []) {
          await invoke('sql_exec', { sql, params: [] });
        }
      },

      async query(sql, params) {
        return (await invoke('sql_query', { sql, params: params || [] })) || [];
      },

      async cerrar() {
        try { await invoke('sql_close'); } catch (e) {}
      }
    };
  },

  /* ---------- Detección de plataforma ---------- */
  detectar(dbName) {
    // Solo scripts/dev-server.mjs inyecta esta marca: nunca en APK ni .exe
    if (window.AHA_DEV_SQL && typeof this.dev === 'function') return this.dev();

    const tauri = window.__TAURI__;
    if (tauri && tauri.core && tauri.core.invoke) return this.tauri();

    const cap = window.Capacitor;
    if (cap && (cap.Plugins || typeof cap.registerPlugin === 'function') &&
        window.AHA_NATIVE && window.AHA_NATIVE.esNativo()) {
      return this.capacitor(dbName);
    }

    throw new Error(
      'SQLite no disponible: ejecuta la app desde el APK o el .exe de escritorio. ' +
      'El navegador suelto ya no es una plataforma soportada.'
    );
  }
};
