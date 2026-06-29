use tauri::State;

use crate::db;
use crate::error::AppError;
use crate::models::{ApiKey, ApiKeyListItem, CreateApiKeyInput, UpdateApiKeyInput};
use crate::AppState;

/// Create a new API key entry.
#[tauri::command]
pub async fn create_api_key(
    state: State<'_, AppState>,
    input: CreateApiKeyInput,
) -> Result<ApiKey, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::api_keys::create_api_key(conn, &key, &input).map_err(AppError::Crypto)
}

/// Get a single API key with decrypted fields.
#[tauri::command]
pub async fn get_api_key(state: State<'_, AppState>, id: String) -> Result<ApiKey, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::api_keys::get_api_key(conn, &key, &id).map_err(AppError::NotFound)
}

/// Update an existing API key.
#[tauri::command]
pub async fn update_api_key(
    state: State<'_, AppState>,
    id: String,
    input: UpdateApiKeyInput,
) -> Result<ApiKey, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::api_keys::update_api_key(conn, &key, &id, &input).map_err(AppError::NotFound)
}

/// Delete an API key (soft delete).
#[tauri::command]
pub async fn delete_api_key(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::delete_api_key(conn, &id).map_err(AppError::NotFound)
}

/// List all API keys (lightweight).
#[tauri::command]
pub async fn list_api_keys(
    state: State<'_, AppState>,
    folder_id: Option<String>,
) -> Result<Vec<ApiKeyListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::list_api_keys(conn, folder_id.as_deref()).map_err(AppError::Crypto)
}

/// Toggle favorite status.
#[tauri::command]
pub async fn toggle_api_key_favorite(
    state: State<'_, AppState>,
    id: String,
) -> Result<bool, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::toggle_api_key_favorite(conn, &id).map_err(AppError::NotFound)
}

/// Toggle pinned status.
#[tauri::command]
pub async fn toggle_api_key_pin(state: State<'_, AppState>, id: String) -> Result<bool, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::toggle_api_key_pin(conn, &id).map_err(AppError::NotFound)
}

/// List trashed API keys.
#[tauri::command]
pub async fn list_api_key_trash(
    state: State<'_, AppState>,
) -> Result<Vec<ApiKeyListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::list_api_key_trash(conn).map_err(AppError::Crypto)
}

/// Restore an API key from trash.
#[tauri::command]
pub async fn restore_api_key(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::restore_api_key(conn, &id).map_err(AppError::NotFound)
}

/// Permanently delete an API key.
#[tauri::command]
pub async fn permanent_delete_api_key(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::permanent_delete_api_key(conn, &id).map_err(AppError::NotFound)
}

/// Assign a tag to an API key.
#[tauri::command]
pub async fn assign_api_key_tag(
    state: State<'_, AppState>,
    api_key_id: String,
    tag_id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::assign_api_key_tag(conn, &api_key_id, &tag_id).map_err(AppError::NotFound)
}

/// Remove a tag from an API key.
#[tauri::command]
pub async fn remove_api_key_tag(
    state: State<'_, AppState>,
    api_key_id: String,
    tag_id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::api_keys::remove_api_key_tag(conn, &api_key_id, &tag_id).map_err(AppError::NotFound)
}
