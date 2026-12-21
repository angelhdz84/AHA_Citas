/* ============================================================
 * AHA Citas — Capa de datos (SQLite)
 * ------------------------------------------------------------
 * Reemplaza a Dexie manteniendo la MISMA superficie que usaban
 * los módulos: `dbLocal` para leer y `db[tabla]` para escribir.
 * Así los 130 puntos de acceso existentes siguen funcionando sin
 * reescribir cada llamada.
 *
 * - Los datos viven en SQLite (APK) o SQLite cifrado con
 *   SQLCipher (.exe). Ver core/data/*.
 * - El cifrado por campo de CryptoJS se retira: la base entera
 *   está cifrada. `cifrar`/`descifrar` quedan como identidad para
 *   no romper `guardarConCifrado`.
 * - Dinero: pesos en JS, centavos en SQLite (lo hace dbSql).
 * ============================================================ */

const dbSql = window.dbSql;

/* ---------- Lecturas ---------- */
const dbLocal = {
  getAll(tabla) {
    return dbSql.getAll(tabla);
  },
  get(tabla, id) {
    return dbSql.get(tabla, id);
  },
  where(tabla, campo, valor) {
    return dbSql.where(tabla, campo, valor);
  },
  first(tabla, campo, valor) {
    return dbSql.first(tabla, campo, valor);
  }
};

/* ---------- Escrituras: db[tabla].metodo(...) ---------- */
function _tabla(nombre) {
  return {
    toArray() {
      return dbSql.getAll(nombre);
    },
    get(id) {
      return dbSql.get(nombre, id);
    },
    put(obj) {
      return dbSql.put(nombre, obj);
    },
    add(obj) {
      return dbSql.add(nombre, obj);
    },
    update(id, cambios) {
      return dbSql.update(nombre, id, cambios);
    },
    delete(id) {
      return dbSql.del(nombre, id);
    },
    clear() {
      return dbSql.clear(nombre);
    },
    count() {
      return dbSql.count(nombre);
    },
    async bulkAdd(lista, opciones) {
      const ids = await dbSql.bulkPut(nombre, lista);
      return opciones && opciones.allKeys ? ids : ids.length;
    },
    bulkPut(lista) {
      return dbSql.bulkPut(nombre, lista);
    },
    bulkDelete(ids) {
      return dbSql.tx(async () => {
        for (const id of ids) await dbSql.del(nombre, id);
      });
    },
    where(campo) {
      return {
        equals(valor) {
          return {
            toArray: () => dbSql.where(nombre, campo, valor),
            async first() {
              const filas = await dbSql.where(nombre, campo, valor);
              return filas.length ? filas[0] : undefined;
            },
            async count() {
              return (await dbSql.where(nombre, campo, valor)).length;
            },
            async delete() {
              const filas = await dbSql.where(nombre, campo, valor);
              await dbSql.tx(async () => {
                for (const f of filas) await dbSql.del(nombre, f[dbSql._pk(nombre)]);
              });
              return filas.length;
            },
            async modify(cambios) {
              const filas = await dbSql.where(nombre, campo, valor);
              await dbSql.tx(async () => {
                for (const f of filas) {
                  await dbSql.update(nombre, f[dbSql._pk(nombre)], cambios);
                }
              });
              return filas.length;
            }
          };
        }
      };
    }
  };
}

const db = new Proxy({}, {
  get(_, tabla) {
    if (typeof tabla !== 'string') return undefined;
    if (!window.AHA_SCHEMA.tablas[tabla]) return undefined;
    return _tabla(tabla);
  }
});

window.db = db;

/* ---------- Compatibilidad con la API anterior ---------- */

/* La base completa está cifrada: el cifrado por campo ya no aplica. */
async function cifrar(texto) {
  return texto;
}

async function descifrar(texto) {
  return texto;
}

async function guardarConCifrado(tabla, data) {
  return dbSql.put(tabla, data);
}

async function obtenerDescifrado(tabla, id) {
  return dbSql.get(tabla, id);
}

async function refreshCache() {
  const salida = {};
  for (const t of Object.keys(window.AHA_SCHEMA.tablas)) {
    salida[t] = await dbSql.getAll(t);
  }
  return salida;
}

function encodeData(data) {
  return pako.deflate(JSON.stringify(data), { to: 'string' });
}

function decodeData(encoded) {
  return JSON.parse(pako.inflate(encoded, { to: 'string' }));
}
