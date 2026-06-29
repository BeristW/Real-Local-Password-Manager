use tauri::State;

use crate::db;
use crate::error::AppError;
use crate::models::{CreateEntryInput, EntryListItem, PasswordEntry, UpdateEntryInput};
use crate::AppState;

/// Create a new password entry.
#[tauri::command]
pub async fn create_entry(
    state: State<'_, AppState>,
    input: CreateEntryInput,
) -> Result<PasswordEntry, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::entries::create_entry(conn, &key, &input).map_err(|e| AppError::Crypto(e))
}

/// Get a single entry with decrypted fields.
#[tauri::command]
pub async fn get_entry(state: State<'_, AppState>, id: String) -> Result<PasswordEntry, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::entries::get_entry(conn, &key, &id).map_err(|e| AppError::NotFound(e))
}

/// Update an existing entry.
#[tauri::command]
pub async fn update_entry(
    state: State<'_, AppState>,
    id: String,
    input: UpdateEntryInput,
) -> Result<PasswordEntry, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::entries::update_entry(conn, &key, &id, &input).map_err(|e| AppError::NotFound(e))
}

/// Delete an entry.
#[tauri::command]
pub async fn delete_entry(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::entries::delete_entry(conn, &id).map_err(|e| AppError::NotFound(e))
}

/// List all entries (lightweight, no decrypted fields).
#[tauri::command]
pub async fn list_entries(
    state: State<'_, AppState>,
    folder_id: Option<String>,
) -> Result<Vec<EntryListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::entries::list_entries(conn, folder_id.as_deref()).map_err(|e| AppError::Crypto(e))
}

/// Toggle favorite status of an entry.
#[tauri::command]
pub async fn toggle_favorite(state: State<'_, AppState>, id: String) -> Result<bool, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::entries::toggle_favorite(conn, &id).map_err(|e| AppError::NotFound(e))
}

/// Toggle pinned status of an entry.
#[tauri::command]
pub async fn toggle_pin(state: State<'_, AppState>, id: String) -> Result<bool, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::entries::toggle_pin(conn, &id).map_err(|e| AppError::NotFound(e))
}

/// List trashed entries.
#[tauri::command]
pub async fn list_trash(state: State<'_, AppState>) -> Result<Vec<EntryListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::entries::list_trash(conn).map_err(|e| AppError::Crypto(e))
}

/// Restore an entry from trash.
#[tauri::command]
pub async fn restore_entry(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::entries::restore_entry(conn, &id).map_err(|e| AppError::NotFound(e))
}

/// Permanently delete an entry.
#[tauri::command]
pub async fn permanent_delete_entry(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::entries::permanent_delete_entry(conn, &id).map_err(|e| AppError::NotFound(e))
}

/// Cleanup trash entries older than 30 days.
#[tauri::command]
pub async fn cleanup_trash(state: State<'_, AppState>) -> Result<u32, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::entries::cleanup_old_trash(conn).map_err(|e| AppError::Crypto(e))
}

/// Detect entries that share the same password.
#[tauri::command]
pub async fn detect_reused_passwords(
    state: State<'_, AppState>,
) -> Result<Vec<Vec<String>>, String> {
    let db_lock = state.db.lock().map_err(|_| "Vault is locked".to_string())?;
    let conn = db_lock.as_ref().ok_or("Vault is locked".to_string())?;
    let keychain = state
        .keychain
        .lock()
        .map_err(|_| "Vault is locked".to_string())?;
    let key = keychain.get_key().ok_or("Vault is locked".to_string())?;

    db::entries::detect_reused_passwords(conn, &key)
}
