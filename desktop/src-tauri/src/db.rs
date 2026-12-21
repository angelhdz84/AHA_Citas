// ============================================================
// AHA Citas — SQLite cifrado (SQLCipher) para el .exe
// ------------------------------------------------------------
// Una sola conexión, serializada con Mutex. El SQL llega desde
// JS; aquí solo se ejecuta. La clave del dispositivo es aleatoria
// y nunca se muestra al usuario: si se pierde el equipo, el
// respaldo .ahabackup sigue sirviendo en otro dispositivo.
// ============================================================
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use rusqlite::types::Value as SqlValue;
use rusqlite::{params_from_iter, Connection};
use serde_json::{Map, Value};
use tauri::{AppHandle, Manager, State};

pub struct Estado {
    conexion: Mutex<Option<Connection>>,
    ruta: Mutex<Option<PathBuf>>,
}

impl Estado {
    pub fn nuevo() -> Self {
        Estado {
            conexion: Mutex::new(None),
            ruta: Mutex::new(None),
        }
    }
}

/* ---------- Clave del dispositivo ---------- */

fn obtener_clave(dir: &PathBuf) -> Result<String, String> {
    let archivo = dir.join("clave.bin");
    if let Ok(contenido) = fs::read_to_string(&archivo) {
        let clave = contenido.trim().to_string();
        if clave.len() == 64 {
            return Ok(clave);
        }
    }

    use rand::RngCore;
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    let clave = hex::encode(bytes);
    fs::write(&archivo, &clave).map_err(|e| e.to_string())?;
    Ok(clave)
}

fn convertir_parametros(params: &[Value]) -> Vec<SqlValue> {
    params
        .iter()
        .map(|v| match v {
            Value::Null => SqlValue::Null,
            Value::Bool(b) => SqlValue::Integer(if *b { 1 } else { 0 }),
            Value::Number(n) => {
                if let Some(i) = n.as_i64() {
                    SqlValue::Integer(i)
                } else {
                    SqlValue::Real(n.as_f64().unwrap_or(0.0))
                }
            }
            Value::String(s) => SqlValue::Text(s.clone()),
            otro => SqlValue::Text(otro.to_string()),
        })
        .collect()
}

fn valor_columna(valor: rusqlite::types::ValueRef) -> Value {
    match valor {
        rusqlite::types::ValueRef::Null => Value::Null,
        rusqlite::types::ValueRef::Integer(i) => Value::from(i),
        rusqlite::types::ValueRef::Real(f) => Value::from(f),
        rusqlite::types::ValueRef::Text(t) => {
            Value::String(String::from_utf8_lossy(t).to_string())
        }
        rusqlite::types::ValueRef::Blob(b) => Value::String(format!("<blob {} bytes>", b.len())),
    }
}

/* ---------- Comandos ---------- */

#[tauri::command]
pub fn sql_open(app: AppHandle, estado: State<'_, Estado>) -> Result<(), String> {
    let mut guard = estado.conexion.lock().map_err(|e| e.to_string())?;
    if guard.is_some() {
        return Ok(());
    }

    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Sin carpeta de datos: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    let clave = obtener_clave(&dir)?;
    let ruta = dir.join("aha_citas.db");

    let conn = Connection::open(&ruta).map_err(|e| e.to_string())?;
    conn.pragma_update(None, "key", &clave)
        .map_err(|e| format!("SQLCipher rechazó la clave: {e}"))?;

    // Verificación real: con SQLCipher toda lectura falla si la clave es mala
    conn.query_row("SELECT count(*) FROM sqlite_master", [], |r| {
        r.get::<_, i64>(0)
    })
    .map_err(|e| format!("Base no legible: {e}"))?;

    conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;")
        .map_err(|e| e.to_string())?;

    let mut ruta_guard = estado.ruta.lock().map_err(|e| e.to_string())?;
    *ruta_guard = Some(ruta);
    *guard = Some(conn);
    Ok(())
}

#[tauri::command]
pub fn sql_exec(estado: State<'_, Estado>, sql: String, params: Vec<Value>) -> Result<usize, String> {
    let guard = estado.conexion.lock().map_err(|e| e.to_string())?;
    let conn = guard.as_ref().ok_or("Base cerrada: llama sql_open primero")?;
    let valores = convertir_parametros(&params);
    conn.execute(&sql, params_from_iter(valores))
        .map_err(|e| format!("{e} :: {sql}"))
}

#[tauri::command]
pub fn sql_query(
    estado: State<'_, Estado>,
    sql: String,
    params: Vec<Value>,
) -> Result<Vec<Map<String, Value>>, String> {
    let guard = estado.conexion.lock().map_err(|e| e.to_string())?;
    let conn = guard.as_ref().ok_or("Base cerrada: llama sql_open primero")?;

    let valores = convertir_parametros(&params);
    let mut stmt = conn.prepare(&sql).map_err(|e| format!("{e} :: {sql}"))?;
    let columnas: Vec<String> = stmt.column_names().iter().map(|c| c.to_string()).collect();

    let mut filas = Vec::new();
    let mut cursor = stmt
        .query(params_from_iter(valores))
        .map_err(|e| format!("{e} :: {sql}"))?;

    while let Some(fila) = cursor.next().map_err(|e| e.to_string())? {
        let mut mapa = Map::new();
        for (i, nombre) in columnas.iter().enumerate() {
            let valor = fila.get_ref(i).map_err(|e| e.to_string())?;
            mapa.insert(nombre.clone(), valor_columna(valor));
        }
        filas.push(mapa);
    }

    Ok(filas)
}

#[tauri::command]
pub fn sql_close(estado: State<'_, Estado>) -> Result<(), String> {
    let mut guard = estado.conexion.lock().map_err(|e| e.to_string())?;
    *guard = None;
    Ok(())
}

#[tauri::command]
pub fn sql_ruta(estado: State<'_, Estado>) -> Result<String, String> {
    let guard = estado.ruta.lock().map_err(|e| e.to_string())?;
    Ok(guard
        .as_ref()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default())
}
