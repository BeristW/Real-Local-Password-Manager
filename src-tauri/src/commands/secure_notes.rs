use tauri::State;

use crate::db;
use crate::error::AppError;
use crate::models::{CreateSecureNoteInput, SecureNote, SecureNoteListItem, UpdateSecureNoteInput};
use crate::AppState;

/// Create a new secure note.
#[tauri::command]
pub async fn create_secure_note(
    state: State<'_, AppState>,
    input: CreateSecureNoteInput,
) -> Result<SecureNote, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::secure_notes::create_secure_note(conn, &key, &input).map_err(AppError::Crypto)
}

/// Get a single secure note with decrypted content.
#[tauri::command]
pub async fn get_secure_note(
    state: State<'_, AppState>,
    id: String,
) -> Result<SecureNote, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::secure_notes::get_secure_note(conn, &key, &id).map_err(AppError::NotFound)
}

/// Update an existing secure note.
#[tauri::command]
pub async fn update_secure_note(
    state: State<'_, AppState>,
    id: String,
    input: UpdateSecureNoteInput,
) -> Result<SecureNote, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::secure_notes::update_secure_note(conn, &key, &id, &input).map_err(AppError::NotFound)
}

/// Delete a secure note (soft delete).
#[tauri::command]
pub async fn delete_secure_note(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::delete_secure_note(conn, &id).map_err(AppError::NotFound)
}

/// List all secure notes (lightweight).
#[tauri::command]
pub async fn list_secure_notes(
    state: State<'_, AppState>,
    folder_id: Option<String>,
) -> Result<Vec<SecureNoteListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::list_secure_notes(conn, folder_id.as_deref()).map_err(AppError::Crypto)
}

/// Toggle favorite status.
#[tauri::command]
pub async fn toggle_secure_note_favorite(
    state: State<'_, AppState>,
    id: String,
) -> Result<bool, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::toggle_secure_note_favorite(conn, &id).map_err(AppError::NotFound)
}

/// Toggle pinned status.
#[tauri::command]
pub async fn toggle_secure_note_pin(
    state: State<'_, AppState>,
    id: String,
) -> Result<bool, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::toggle_secure_note_pin(conn, &id).map_err(AppError::NotFound)
}

/// List trashed secure notes.
#[tauri::command]
pub async fn list_secure_note_trash(
    state: State<'_, AppState>,
) -> Result<Vec<SecureNoteListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::list_secure_note_trash(conn).map_err(AppError::Crypto)
}

/// Restore a secure note from trash.
#[tauri::command]
pub async fn restore_secure_note(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::restore_secure_note(conn, &id).map_err(AppError::NotFound)
}

/// Permanently delete a secure note.
#[tauri::command]
pub async fn permanent_delete_secure_note(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::permanent_delete_secure_note(conn, &id).map_err(AppError::NotFound)
}

/// Assign a tag to a secure note.
#[tauri::command]
pub async fn assign_secure_note_tag(
    state: State<'_, AppState>,
    note_id: String,
    tag_id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::assign_secure_note_tag(conn, &note_id, &tag_id).map_err(AppError::NotFound)
}

/// Remove a tag from a secure note.
#[tauri::command]
pub async fn remove_secure_note_tag(
    state: State<'_, AppState>,
    note_id: String,
    tag_id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::secure_notes::remove_secure_note_tag(conn, &note_id, &tag_id).map_err(AppError::NotFound)
}
