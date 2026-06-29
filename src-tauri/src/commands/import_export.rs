use serde::{Deserialize, Serialize};
use tauri::State;

use crate::db;
use crate::error::AppError;
use crate::AppState;

/// Exported entry format for JSON/CSV
#[derive(Debug, Serialize, Deserialize)]
pub struct ExportEntry {
    pub title: String,
    pub username: Option<String>,
    pub password: Option<String>,
    pub url: Option<String>,
    pub notes: Option<String>,
    pub category: String,
}

/// Export all entries as JSON (decrypted).
#[tauri::command]
pub async fn export_json(
    state: State<'_, AppState>,
    destination: String,
) -> Result<usize, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    // Get all entry IDs
    let entry_ids: Vec<String> = conn
        .prepare("SELECT id FROM entries")
        .map_err(|e| AppError::Database(e))?
        .query_map([], |row| row.get(0))
        .map_err(|e| AppError::Database(e))?
        .filter_map(|r| r.ok())
        .collect();

    // Decrypt each entry
    let mut exports = Vec::new();
    for id in &entry_ids {
        let entry = db::entries::get_entry(conn, &key, id).map_err(|e| AppError::Crypto(e))?;
        exports.push(ExportEntry {
            title: entry.title,
            username: entry.username,
            password: entry.password,
            url: entry.url,
            notes: entry.notes,
            category: entry.category,
        });
    }

    let count = exports.len();
    let json =
        serde_json::to_string_pretty(&exports).map_err(|e| AppError::Other(e.to_string()))?;
    std::fs::write(&destination, json).map_err(|e| AppError::Io(e))?;

    Ok(count)
}

/// Import entries from JSON file.
#[tauri::command]
pub async fn import_json(state: State<'_, AppState>, source: String) -> Result<usize, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    let content = std::fs::read_to_string(&source).map_err(|e| AppError::Io(e))?;
    let entries: Vec<ExportEntry> = serde_json::from_str(&content)
        .map_err(|e| AppError::Other(format!("JSON 解析失败: {}", e)))?;

    let mut imported = 0;
    for export in &entries {
        let input = crate::models::CreateEntryInput {
            title: export.title.clone(),
            username: export.username.clone(),
            password: export.password.clone(),
            url: export.url.clone(),
            notes: export.notes.clone(),
            category: Some(export.category.clone()),
            folder_id: None,
            expires_at: None,
            totp_secret: None,
        };
        db::entries::create_entry(conn, &key, &input).map_err(|e| AppError::Crypto(e))?;
        imported += 1;
    }

    Ok(imported)
}

/// Export entries as CSV.
#[tauri::command]
pub async fn export_csv(
    state: State<'_, AppState>,
    destination: String,
) -> Result<usize, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    let entry_ids: Vec<String> = conn
        .prepare("SELECT id FROM entries")
        .map_err(|e| AppError::Database(e))?
        .query_map([], |row| row.get(0))
        .map_err(|e| AppError::Database(e))?
        .filter_map(|r| r.ok())
        .collect();

    let mut wtr =
        csv::Writer::from_path(&destination).map_err(|e| AppError::Other(e.to_string()))?;

    wtr.write_record(["title", "username", "password", "url", "notes", "category"])
        .map_err(|e| AppError::Other(e.to_string()))?;

    let mut count = 0;
    for id in &entry_ids {
        let entry = db::entries::get_entry(conn, &key, id).map_err(|e| AppError::Crypto(e))?;
        wtr.write_record([
            &entry.title,
            &entry.username.unwrap_or_default(),
            &entry.password.unwrap_or_default(),
            &entry.url.unwrap_or_default(),
            &entry.notes.unwrap_or_default(),
            &entry.category,
        ])
        .map_err(|e| AppError::Other(e.to_string()))?;
        count += 1;
    }

    wtr.flush().map_err(|e| AppError::Other(e.to_string()))?;
    Ok(count)
}

/// Import entries from CSV file.
#[tauri::command]
pub async fn import_csv(state: State<'_, AppState>, source: String) -> Result<usize, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    let mut rdr = csv::Reader::from_path(&source)
        .map_err(|e| AppError::Other(format!("CSV 解析失败: {}", e)))?;

    let mut imported = 0;
    for result in rdr.records() {
        let record = result.map_err(|e| AppError::Other(e.to_string()))?;
        let title = record.get(0).unwrap_or("").to_string();
        if title.is_empty() {
            continue;
        }

        let input = crate::models::CreateEntryInput {
            title,
            username: non_empty(record.get(1)),
            password: non_empty(record.get(2)),
            url: non_empty(record.get(3)),
            notes: non_empty(record.get(4)),
            category: Some(record.get(5).unwrap_or("general").to_string()),
            folder_id: None,
            expires_at: None,
            totp_secret: None,
        };
        db::entries::create_entry(conn, &key, &input).map_err(|e| AppError::Crypto(e))?;
        imported += 1;
    }

    Ok(imported)
}

fn non_empty(s: Option<&str>) -> Option<String> {
    s.filter(|v| !v.trim().is_empty()).map(|v| v.to_string())
}
