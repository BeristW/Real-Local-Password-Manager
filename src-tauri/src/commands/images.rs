use tauri::State;

use crate::db;
use crate::error::AppError;
use crate::models::{CreateImageInput, ImageAsset, ImageAssetListItem, UpdateImageInput};
use crate::AppState;

/// Create a new image entry from a source file path.
#[tauri::command]
pub async fn create_image(
    state: State<'_, AppState>,
    input: CreateImageInput,
) -> Result<ImageAsset, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;
    let db_path = state.db_path.clone();

    db::images::create_image(conn, &key, &db_path, &input).map_err(AppError::Crypto)
}

/// Get a single image with all fields.
#[tauri::command]
pub async fn get_image(state: State<'_, AppState>, id: String) -> Result<ImageAsset, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::images::get_image(conn, &key, &id).map_err(AppError::NotFound)
}

/// Update an image entry.
#[tauri::command]
pub async fn update_image(
    state: State<'_, AppState>,
    id: String,
    input: UpdateImageInput,
) -> Result<ImageAsset, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    db::images::update_image(conn, &key, &id, &input).map_err(AppError::NotFound)
}

/// Delete an image (soft delete).
#[tauri::command]
pub async fn delete_image(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::images::delete_image(conn, &id).map_err(AppError::NotFound)
}

/// List all images (lightweight).
#[tauri::command]
pub async fn list_images(
    state: State<'_, AppState>,
    folder_id: Option<String>,
) -> Result<Vec<ImageAssetListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::images::list_images(conn, folder_id.as_deref()).map_err(AppError::Crypto)
}

/// Toggle favorite status.
#[tauri::command]
pub async fn toggle_image_favorite(
    state: State<'_, AppState>,
    id: String,
) -> Result<bool, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::images::toggle_image_favorite(conn, &id).map_err(AppError::NotFound)
}

/// List trashed images.
#[tauri::command]
pub async fn list_image_trash(
    state: State<'_, AppState>,
) -> Result<Vec<ImageAssetListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::images::list_image_trash(conn).map_err(AppError::Crypto)
}

/// Restore an image from trash.
#[tauri::command]
pub async fn restore_image(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::images::restore_image(conn, &id).map_err(AppError::NotFound)
}

/// Permanently delete an image.
#[tauri::command]
pub async fn permanent_delete_image(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::images::permanent_delete_image(conn, &id).map_err(AppError::NotFound)
}

/// Assign a tag to an image.
#[tauri::command]
pub async fn assign_image_tag(
    state: State<'_, AppState>,
    image_id: String,
    tag_id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::images::assign_image_tag(conn, &image_id, &tag_id).map_err(AppError::NotFound)
}

/// Remove a tag from an image.
#[tauri::command]
pub async fn remove_image_tag(
    state: State<'_, AppState>,
    image_id: String,
    tag_id: String,
) -> Result<(), AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    db::images::remove_image_tag(conn, &image_id, &tag_id).map_err(AppError::NotFound)
}
