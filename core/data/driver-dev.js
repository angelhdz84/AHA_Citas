/* ============================================================
 * AHA Citas — Driver de desarrollo (solo scripts/dev-server.mjs)
 * ------------------------------------------------------------
 * Permite ver y probar la app en el navegador sin emulador de
 * Android ni build de escritorio. Habla con /dev-sql, que ejecuta
 * SQLite real (node:sqlite) sobre _dev/aha_citas.db.
 *
 * NO se usa en el APK ni en el .exe: el servidor inyecta
 * window.AHA_DEV_SQL solo al servir index.html en desarrollo.
 * ============================================================ */
window.AHA_DRIVERS.dev = function () {
  async function post(cuerpo) {
    const r = await fetch('/dev-sql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo)
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(datos.error || ('HTTP ' + r.status));
    return datos;
  }

  return {
    tipo: 'dev',

    async abrir() {
      await post({ kind: 'open' });
    },

    async exec(sql, params) {
      const r = await post({ kind: 'exec', sql, params: params || [] });
      return { changes: r.changes || 0 };
    },

    async execMultiple(lista) {
      await post({ kind: 'execMultiple', lista: lista || [] });
    },

    async query(sql, params) {
      const r = await post({ kind: 'query', sql, params: params || [] });
      return r.rows || [];
    },

    async cerrar() {}
  };
};
