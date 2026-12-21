#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod db;

fn main() {
    tauri::Builder::default()
        .manage(db::Estado::nuevo())
        .invoke_handler(tauri::generate_handler![
            db::sql_open,
            db::sql_exec,
            db::sql_query,
            db::sql_close,
            db::sql_ruta
        ])
        .run(tauri::generate_context!())
        .expect("error al iniciar AHA Citas");
}
