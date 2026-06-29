use tauri::State;

use crate::db;
use crate::error::AppError;
use crate::models::{CreateTagInput, Tag};
use crate::AppState;

#[tauri::command]
pub async fn create_tag(
    state: State<'_, AppState>,
    input: CreateTagInput,
) -> Result<Tag, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::tags::create_tag(conn, &input).map_err(|e| AppError::Validation(e))
}

#[tauri::command]
pub async fn delete_tag(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::tags::delete_tag(conn, &id).map_err(|e| AppError::NotFound(e))
}

#[tauri::command]
pub async fn assign_tag(
    state: State<'_, AppState>,
    entry_id: String,
    tag_id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::tags::assign_tag(conn, &entry_id, &tag_id).map_err(|e| AppError::NotFound(e))
}

#[tauri::command]
pub async fn remove_tag(
    state: State<'_, AppState>,
    entry_id: String,
    tag_id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::tags::remove_tag(conn, &entry_id, &tag_id).map_err(|e| AppError::NotFound(e))
}

#[tauri::command]
pub async fn list_tags(state: State<'_, AppState>) -> Result<Vec<Tag>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::tags::list_tags(conn).map_err(|e| AppError::Crypto(e))
}
