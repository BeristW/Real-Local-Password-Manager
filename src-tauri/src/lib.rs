pub mod commands;
pub mod crypto;
pub mod db;
pub mod error;
pub mod models;

use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

use crypto::Keychain;

const DB_FILE_NAME: &str = "real-local-password-manager.db";

pub struct AppState {
    pub db: Mutex<Option<rusqlite::Connection>>,
    pub keychain: Mutex<Keychain>,
    pub db_path: PathBuf,
}

impl AppState {
    pub fn new(app_handle: &tauri::AppHandle) -> Self {
        let data_dir = app_handle
            .path()
            .app_data_dir()
            .expect("Failed to get app data dir");
        std::fs::create_dir_all(&data_dir).expect("Failed to create data dir");
        let db_path = resolve_db_path(&data_dir);

        Self {
            db: Mutex::new(None),
            keychain: Mutex::new(Keychain::new()),
            db_path,
        }
    }
}

fn resolve_db_path(data_dir: &std::path::Path) -> PathBuf {
    data_dir.join(DB_FILE_NAME)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            app.manage(AppState::new(app.handle()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Auth
            commands::auth::is_setup,
            commands::auth::setup_master_password,
            commands::auth::unlock,
            commands::auth::lock,
            commands::auth::change_master_password,
            commands::auth::reset_vault,
            commands::auth::get_db_path,
            commands::auth::create_backup,
            commands::auth::restore_backup,
            // Entries
            commands::entries::create_entry,
            commands::entries::get_entry,
            commands::entries::update_entry,
            commands::entries::delete_entry,
            commands::entries::list_entries,
            commands::entries::toggle_favorite,
            commands::entries::toggle_pin,
            commands::entries::list_trash,
            commands::entries::restore_entry,
            commands::entries::permanent_delete_entry,
            commands::entries::cleanup_trash,
            commands::entries::detect_reused_passwords,
            // Folders
            commands::folders::create_folder,
            commands::folders::rename_folder,
            commands::folders::delete_folder,
            commands::folders::list_folders,
            // Tags
            commands::tags::create_tag,
            commands::tags::delete_tag,
            commands::tags::assign_tag,
            commands::tags::remove_tag,
            commands::tags::list_tags,
            // API Keys
            commands::api_keys::create_api_key,
            commands::api_keys::get_api_key,
            commands::api_keys::update_api_key,
            commands::api_keys::delete_api_key,
            commands::api_keys::list_api_keys,
            commands::api_keys::toggle_api_key_favorite,
            commands::api_keys::toggle_api_key_pin,
            commands::api_keys::list_api_key_trash,
            commands::api_keys::restore_api_key,
            commands::api_keys::permanent_delete_api_key,
            commands::api_keys::assign_api_key_tag,
            commands::api_keys::remove_api_key_tag,
            // Images
            commands::images::create_image,
            commands::images::get_image,
            commands::images::update_image,
            commands::images::delete_image,
            commands::images::list_images,
            commands::images::toggle_image_favorite,
            commands::images::list_image_trash,
            commands::images::restore_image,
            commands::images::permanent_delete_image,
            commands::images::assign_image_tag,
            commands::images::remove_image_tag,
            // Secure Notes
            commands::secure_notes::create_secure_note,
            commands::secure_notes::get_secure_note,
            commands::secure_notes::update_secure_note,
            commands::secure_notes::delete_secure_note,
            commands::secure_notes::list_secure_notes,
            commands::secure_notes::toggle_secure_note_favorite,
            commands::secure_notes::toggle_secure_note_pin,
            commands::secure_notes::list_secure_note_trash,
            commands::secure_notes::restore_secure_note,
            commands::secure_notes::permanent_delete_secure_note,
            commands::secure_notes::assign_secure_note_tag,
            commands::secure_notes::remove_secure_note_tag,
            // Search
            commands::search::search_entries,
            commands::search::search_all,
            // Generator
            commands::generator::generate_password,
            // Import/Export
            commands::import_export::export_json,
            commands::import_export::import_json,
            commands::import_export::export_csv,
            commands::import_export::import_csv,
            // Breach Check
            commands::breach_check::check_password_breach,
            // TOTP
            commands::totp::generate_totp_code,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Real Local Password Manager");
}
