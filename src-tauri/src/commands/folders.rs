use tauri::State;

use crate::db;
use crate::error::AppError;
use crate::models::{CreateFolderInput, Folder};
use crate::AppState;

#[tauri::command]
pub async fn create_folder(
    state: State<'_, AppState>,
    input: CreateFolderInput,
) -> Result<Folder, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::folders::create_folder(conn, &input).map_err(|e| AppError::Validation(e))
}

#[tauri::command]
pub async fn rename_folder(
    state: State<'_, AppState>,
    id: String,
    name: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::folders::rename_folder(conn, &id, &name).map_err(|e| AppError::NotFound(e))
}

#[tauri::command]
pub async fn delete_folder(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::folders::delete_folder(conn, &id).map_err(|e| AppError::NotFound(e))
}

#[tauri::command]
pub async fn list_folders(state: State<'_, AppState>) -> Result<Vec<Folder>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::folders::list_folders(conn).map_err(|e| AppError::Crypto(e))
}
