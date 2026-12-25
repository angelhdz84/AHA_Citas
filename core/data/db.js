/* ============================================================
 * AHA Citas — Capa de datos SQLite
 * ------------------------------------------------------------
 * Expone window.dbSql con la misma forma que la vieja capa Dexie
 * (dbLocal lee / db escribe), para migrar los módulos sin
 * reescribir cada llamada.
 *
 * Reglas:
 * - Dinero en centavos dentro de SQLite; pesos en los objetos JS.
 * - Escrituras siempre en transacción cuando tocan más de una fila.
 * - Sin doble escritura: Dexie queda fuera en cuanto un módulo
 *   pasa a dbSql.
 * ============================================================ */
/* Campos de instante (epoch ms). Cualquier ISO que llegue se normaliza. */
const EPOCH_CAMPOS = new Set([
  'creadoEn', 'actualizadoEn', 'anuladoEn', 'bloqueadoHasta', 'ultimoAcceso',
  'qrEmitidoEn', 'qrExpira', 'qrUsadoEn', 'inicio', 'fin',
  'abiertaEn', 'cerradaEn', 'primeroEn', 'ultimoEn'
]);

window.dbSql = {
  driver: null,
  abierto: false,
  _cola: Promise.resolve(),

  /* ---------- Apertura + migraciones ---------- */
  async abrir() {
    if (this.abierto) return true;
    const nombre = window.AHA_SCHEMA.nombreBase;
    this.driver = window.AHA_DRIVERS.detectar(nombre);
    await this.driver.abrir();
    await this._migrar();
    this.abierto = true;
    return true;
  },

  async _migrar() {
    const filas = await this.driver.query('PRAGMA user_version', []);
    const actual = Number((filas[0] && filas[0].user_version) || 0);
    const objetivo = window.AHA_SCHEMA.version;
    if (actual >= objetivo) return;

    // Base ya creada en una versión anterior: aplicar pasos incrementales
    if (actual > 0) {
      const pasos = window.AHA_SCHEMA.migraciones || {};
      for (let v = actual + 1; v <= objetivo; v++) {
        if (pasos[v]) await this.driver.execMultiple(pasos[v]);
      }
    }

    await this.driver.execMultiple(window.AHA_SCHEMA.ddl);
    await this.driver.execMultiple(window.AHA_SCHEMA.indices);

    // Configuración por defecto (no pisa lo que ya exista)
    const cfg = window.AHA_SCHEMA.configDefault || {};
    for (const clave of Object.keys(cfg)) {
      await this.driver.exec(
        'INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)',
        [clave, String(cfg[clave])]
      );
    }

    await this.driver.exec('PRAGMA user_version = ' + objetivo, []);
  },

  /* ---------- Primitivas ---------- */
  async asegurar() {
    if (this.abierto) return;
    if (!this._abriendo) this._abriendo = this.abrir().catch((e) => { this._abriendo = null; throw e; });
    await this._abriendo;
  },

  async exec(sql, params) {
    await this.asegurar();
    return this.driver.exec(sql, params);
  },

  async query(sql, params) {
    await this.asegurar();
    return this.driver.query(sql, params);
  },

  /* Transacción serializada: una sola conexión, sin intercalado. */
  tx(fn) {
    const turno = this._cola.then(async () => {
      await this.asegurar();
      await this.driver.exec('BEGIN IMMEDIATE', []);
      try {
        const r = await fn();
        await this.driver.exec('COMMIT', []);
        return r;
      } catch (e) {
        try { await this.driver.exec('ROLLBACK', []); } catch (e2) {}
        throw e;
      }
    });
    // La cola no debe romperse si esta transacción falla
    this._cola = turno.catch(() => {});
    return turno;
  },

  /* ---------- Mapeo fila <-> objeto ---------- */
  _meta(tabla) {
    const m = window.AHA_SCHEMA.tablas[tabla];
    if (!m) throw new Error('Tabla desconocida: ' + tabla);
    return m;
  },

  _pk(tabla) {
    return this._meta(tabla).pk || 'id';
  },

  _aFila(tabla, obj) {
    const meta = this._meta(tabla);
    const pk = this._pk(tabla);
    const fila = {};
    if (obj[pk] !== undefined && obj[pk] !== null) fila[pk] = obj[pk];

    for (const campo of meta.campos) {
      const col = meta.dinero[campo] || campo;
      // Los módulos escriben *Centavos directamente: no convertir dos veces.
      if (col !== campo && obj[col] !== undefined) {
        fila[col] = this._escalar(obj[col]);
        continue;
      }
      if (!(campo in obj)) continue;
      const valor = obj[campo];
      if (valor === undefined) continue;
      if (this._esEpoch(campo)) fila[col] = this._aEpoch(valor);
      else fila[col] = meta.dinero[campo] ? this._aCentavos(valor) : this._escalar(valor);
    }

    // El esquema exige creadoEn: si nadie lo puso, se sella aquí.
    if (meta.campos.includes('creadoEn') && (fila.creadoEn === undefined || fila.creadoEn === null)) {
      fila.creadoEn = Date.now();
    }
    return fila;
  },

  _aObjeto(tabla, fila) {
    if (!fila) return fila;
    const meta = this._meta(tabla);
    const pk = this._pk(tabla);
    const obj = {};
    if (fila[pk] !== undefined) obj[pk] = fila[pk];
    for (const campo of meta.campos) {
      const col = meta.dinero[campo] || campo;
      if (!(col in fila)) continue;
      if (this._esEpoch(campo)) obj[campo] = this._aEpoch(fila[col]);
      else if (meta.dinero[campo]) {
        obj[campo] = this._aPesos(fila[col]);
        obj[col] = fila[col]; // compatibilidad con módulos que leen *Centavos
      } else obj[campo] = fila[col];
    }
    return obj;
  },

  /* Campos de instante: SIEMPRE epoch ms en SQLite y en JS. Un ISO
     heredado se convierte al escribir y al leer, así no se mezclan
     TEXT con INTEGER en ordenes y comparaciones. */
  _esEpoch(campo) {
    return EPOCH_CAMPOS.has(campo);
  },

  _aEpoch(v) {
    if (v === null || v === undefined || v === '') return v === '' ? null : v;
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
      if (/^-?\d+$/.test(v.trim())) return Number(v);
      const ms = Date.parse(v);
      return Number.isNaN(ms) ? v : ms;
    }
    return this._escalar(v);
  },

  _aCentavos(v) {
    if (v === null || v === undefined || v === '') return 0;
    return Math.round(Number(v) * 100);
  },

  _aPesos(v) {
    if (v === null || v === undefined) return 0;
    return Number(v) / 100;
  },

  _escalar(v) {
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v instanceof Date) return v.getTime();
    if (v === null) return null;
    if (typeof v === 'object') return JSON.stringify(v);
    return v;
  },

  /* ---------- Lecturas (forma compatible con dbLocal) ---------- */
  async getAll(tabla) {
    const filas = await this.query('SELECT * FROM ' + tabla, []);
    return filas.map(f => this._aObjeto(tabla, f));
  },

  async get(tabla, id) {
    const filas = await this.query(
      'SELECT * FROM ' + tabla + ' WHERE ' + this._pk(tabla) + ' = ? LIMIT 1', [id]);
    return filas.length ? this._aObjeto(tabla, filas[0]) : undefined;
  },

  async where(tabla, campo, valor) {
    if (campo && typeof campo === 'object') {
      const claves = Object.keys(campo);
      const cond = claves.map(c => c + ' = ?').join(' AND ');
      const filas = await this.query(
        'SELECT * FROM ' + tabla + ' WHERE ' + cond,
        claves.map(c => this._parametro(tabla, c, campo[c]))
      );
      return filas.map(f => this._aObjeto(tabla, f));
    }
    const filas = await this.query(
      'SELECT * FROM ' + tabla + ' WHERE ' + campo + ' = ?',
      [this._parametro(tabla, campo, valor)]
    );
    return filas.map(f => this._aObjeto(tabla, f));
  },

  async first(tabla, campo, valor) {
    const filas = await this.where(tabla, campo, valor);
    return filas.length ? filas[0] : undefined;
  },

  async orderBy(tabla, campo, direccion) {
    const dir = String(direccion || 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    const filas = await this.query('SELECT * FROM ' + tabla + ' ORDER BY ' + campo + ' ' + dir, []);
    return filas.map(f => this._aObjeto(tabla, f));
  },

  async count(tabla) {
    const filas = await this.query('SELECT COUNT(*) AS n FROM ' + tabla, []);
    return Number((filas[0] && filas[0].n) || 0);
  },

  _parametro(tabla, campo, valor) {
    const meta = this._meta(tabla);
    const col = meta.dinero[campo] || campo;
    return meta.dinero[campo] ? this._aCentavos(valor) : this._escalar(valor);
  },

  /* ---------- Escrituras (forma compatible con db[tabla]) ---------- */
  _insertarSQL(tabla, fila) {
    const pk = this._pk(tabla);
    const cols = Object.keys(fila);
    const base = 'INSERT INTO ' + tabla + ' (' + cols.join(', ') + ') VALUES (' +
      cols.map(() => '?').join(', ') + ')';
    const otras = cols.filter((c) => c !== pk);
    if (!otras.length) return base + ' ON CONFLICT(' + pk + ') DO NOTHING';
    return base + ' ON CONFLICT(' + pk + ') DO UPDATE SET ' +
      otras.map((c) => c + ' = excluded.' + c).join(', ');
  },

  async _autoAuditar(accion, tabla, entidadId, extra) {
    const A = window.AHA_AUDIT;
    if (!A || typeof A._auto !== 'function') return;
    await A._auto(accion, tabla, entidadId, extra);
  },

  async put(tabla, obj) {
    const ganchos = window.AHA_GANCHOS && window.AHA_GANCHOS[tabla];
    if (ganchos && ganchos.antesDeGuardar) obj = ganchos.antesDeGuardar(obj);
    const fila = this._aFila(tabla, obj);
    const pk = this._pk(tabla);
    await this.exec(this._insertarSQL(tabla, fila), Object.values(fila));

    let idFinal;
    if (fila[pk] !== undefined && fila[pk] !== null) idFinal = fila[pk];
    else {
      const r = await this.query('SELECT last_insert_rowid() AS id', []);
      idFinal = Number((r[0] && r[0].id) || 0);
    }
    await this._autoAuditar('guardar', tabla, idFinal, { objeto: obj });
    return idFinal;
  },

  async bulkPut(tabla, lista) {
    const ids = [];
    await this.tx(async () => {
      for (const obj of lista || []) ids.push(await this.put(tabla, obj));
    });
    return ids;
  },

  async add(tabla, obj) {
    const copia = Object.assign({}, obj);
    delete copia.id;
    return this.put(tabla, copia);
  },

  async update(tabla, id, cambios) {
    const actual = await this.get(tabla, id);
    if (!actual) return 0;
    const pk = this._pk(tabla);
    const ganchos = window.AHA_GANCHOS && window.AHA_GANCHOS[tabla];
    let unido = Object.assign({}, actual, cambios);
    // Evitar que un alias *Centavos viejo pise el valor en pesos recién pasado
    for (const [campo, col] of Object.entries(this._meta(tabla).dinero)) {
      if (Object.prototype.hasOwnProperty.call(cambios, campo)) delete unido[col];
    }
    unido[pk] = id;
    if (ganchos && ganchos.antesDeGuardar) unido = ganchos.antesDeGuardar(unido);
    const fila = this._aFila(tabla, unido);
    const cols = Object.keys(fila).filter(c => c !== pk);
    if (!cols.length) return 0;
    await this.exec(
      'UPDATE ' + tabla + ' SET ' + cols.map(c => c + ' = ?').join(', ') + ' WHERE ' + pk + ' = ?',
      cols.map(c => fila[c]).concat([id])
    );
    await this._autoAuditar('actualizar', tabla, id, { objeto: unido, cambios });
    return 1;
  },

  async del(tabla, id) {
    const previo = await this.get(tabla, id);
    const r = await this.exec('DELETE FROM ' + tabla + ' WHERE ' + this._pk(tabla) + ' = ?', [id]);
    if (r.changes > 0) await this._autoAuditar('eliminar', tabla, id, { objeto: previo });
    return r.changes;
  },

  async clear(tabla) {
    const conteo = await this.count(tabla);
    await this.exec('DELETE FROM ' + tabla, []);
    await this._autoAuditar('limpiar', tabla, null, { conteo });
  },

  /* ---------- Utilidades ---------- */
  async integridad() {
    const r = await this.query('PRAGMA integrity_check', []);
    return (r[0] && (r[0].integrity_check || Object.values(r[0])[0])) || 'unknown';
  },

  async fkCheck() {
    return this.query('PRAGMA foreign_key_check', []);
  }
};

/* ---------- Ganchos por tabla (campos derivados) ---------- */
window.AHA_GANCHOS = {
  citas: {
    antesDeGuardar(obj) {
      if (obj.fecha && obj.hora) {
        const [a, m, d] = String(obj.fecha).split('-').map(Number);
        const [hh, mm] = String(obj.hora).split(':').map(Number);
        const inicio = new Date(a, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
        obj.inicio = inicio;
        obj.fin = inicio + (Number(obj.duracion) || 30) * 60000;
      }
      return obj;
    }
  }
};
