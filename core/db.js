const db = new Dexie(PROJECT_CONFIG.db.name);
db.version(PROJECT_CONFIG.db.version).stores({
  clientes: '++id, nombre, telefono, email, creadoEn',
  citas: '++id, clienteId, servicioId, profesionalId, fecha, hora, estado, creadoEn',
  servicios: '++id, nombre, categoria, duracion, precio, activo',
  profesionales: '++id, nombre, especialidad, activo',
  configuracion: '++id, clave, valor',
  notificaciones: '++id, tipo, titulo, mensaje, leida, creadoEn',
  historial: '++id, clienteId, tipo, descripcion, creadoEn'
});
// IA Jutia Full: tablas de conocimiento (aditivo, NO toca datos existentes)
db.version(PROJECT_CONFIG.db.version + 1).stores({
  documentos_ia: '++id, nombre, tipo, fecha, creadoEn',
  chunks_ia: '++id, docId, idx, texto'
});

const dbLocal = {
  async getAll(table) {
    return db[table].toArray();
  },
  async get(table, id) {
    return db[table].get(id);
  },
  async where(table, field, value) {
    return db[table].where(field).equals(value).toArray();
  },
  async first(table, field, value) {
    return db[table].where(field).equals(value).first();
  }
};

async function cifrar(texto) {
  if (!texto) return texto;
  return CryptoJS.AES.encrypt(texto, 'AHA_Citas_2024_Offline').toString();
}

async function descifrar(texto) {
  if (!texto) return texto;
  try {
    const bytes = CryptoJS.AES.decrypt(texto, 'AHA_Citas_2024_Offline');
    return bytes.toString(CryptoJS.enc.Utf8) || texto;
  } catch {
    return texto;
  }
}

function encodeData(data) {
  return pako.deflate(JSON.stringify(data), { to: 'string' });
}

function decodeData(encoded) {
  return JSON.parse(pako.inflate(encoded, { to: 'string' }));
}

async function guardarConCifrado(table, data) {
  const campos = PROJECT_CONFIG.cifrado.campos;
  for (const campo of campos) {
    if (data[campo]) data[campo] = await cifrar(data[campo]);
  }
  data.sincronizado = false;
  return db[table].put(data);
}

async function obtenerDescifrado(table, id) {
  const data = await db[table].get(id);
  if (!data) return null;
  const campos = PROJECT_CONFIG.cifrado.campos;
  for (const campo of campos) {
    if (data[campo]) data[campo] = await descifrar(data[campo]);
  }
  return data;
}

async function refreshCache() {
  const tablas = PROJECT_CONFIG.db.tables;
  return Promise.all(tablas.map(t => db[t].toArray()));
}
