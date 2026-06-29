use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::crypto::{decrypt_string, encrypt_string};
use crate::models::{ApiKey, ApiKeyListItem, CreateApiKeyInput, UpdateApiKeyInput};

/// Create a new API key entry. Encrypts sensitive fields.
pub fn create_api_key(
    conn: &Connection,
    key: &[u8; 32],
    input: &CreateApiKeyInput,
) -> Result<ApiKey, String> {
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();

    let enc_api_key = input
        .api_key
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;
    let enc_notes = input
        .notes
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;

    conn.execute(
        "INSERT INTO api_keys (id, title, encrypted_api_key, base_url, organization, encrypted_notes, folder_id, expires_at, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            id,
            input.title,
            enc_api_key,
            input.base_url,
            input.organization,
            enc_notes,
            input.folder_id,
            input.expires_at,
            now,
            now,
        ],
    )
    .map_err(|e| format!("Failed to create API key: {}", e))?;

    get_api_key(conn, key, &id)
}

/// Get a single API key by ID with decrypted fields.
pub fn get_api_key(conn: &Connection, key: &[u8; 32], id: &str) -> Result<ApiKey, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, encrypted_api_key, base_url, organization, encrypted_notes,
                    folder_id, is_favorite, is_pinned, expires_at, created_at, updated_at
             FROM api_keys WHERE id = ?1",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let entry = stmt
        .query_row(params![id], |row| {
            let enc_api_key: Option<String> = row.get(2)?;
            let enc_notes: Option<String> = row.get(5)?;

            Ok(ApiKey {
                id: row.get(0)?,
                title: row.get(1)?,
                api_key: enc_api_key.and_then(|e| decrypt_string(key, &e).ok()),
                base_url: row.get(3)?,
                organization: row.get(4)?,
                notes: enc_notes.and_then(|e| decrypt_string(key, &e).ok()),
                folder_id: row.get(6)?,
                is_favorite: row.get::<_, i32>(7)? != 0,
                is_pinned: row.get::<_, i32>(8)? != 0,
                expires_at: row.get(9)?,
                created_at: row.get(10)?,
                updated_at: row.get(11)?,
                tags: Vec::new(),
            })
        })
        .map_err(|e| format!("API key not found: {}", e))?;

    let tags = get_api_key_tags(conn, id).unwrap_or_default();
    Ok(ApiKey { tags, ..entry })
}

/// List all API keys (lightweight, no decrypted fields).
pub fn list_api_keys(
    conn: &Connection,
    folder_id: Option<&str>,
) -> Result<Vec<ApiKeyListItem>, String> {
    let mut stmt = if folder_id.is_some() {
        conn.prepare(
            "SELECT id, title, organization, folder_id, is_favorite, is_pinned, created_at, updated_at, expires_at
             FROM api_keys WHERE folder_id = ?1 AND deleted_at IS NULL ORDER BY is_pinned DESC, updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?
    } else {
        conn.prepare(
            "SELECT id, title, organization, folder_id, is_favorite, is_pinned, created_at, updated_at, expires_at
             FROM api_keys WHERE deleted_at IS NULL ORDER BY is_pinned DESC, updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?
    };

    let rows = if let Some(fid) = folder_id {
        stmt.query_map(params![fid], map_api_key_list_item)
    } else {
        stmt.query_map([], map_api_key_list_item)
    }
    .map_err(|e| format!("Failed to query API keys: {}", e))?;

    let mut entries = Vec::new();
    for row in rows {
        let entry = row.map_err(|e| format!("Failed to read API key: {}", e))?;
        entries.push(entry);
    }

    // Batch load tags for all API keys (avoids N+1 queries)
    if !entries.is_empty() {
        let mut tag_stmt = conn
            .prepare(
                "SELECT api_key_id, tag_id FROM api_key_tags
                 WHERE api_key_id IN (SELECT id FROM api_keys WHERE deleted_at IS NULL)",
            )
            .map_err(|e| format!("Failed to prepare batch tag query: {}", e))?;
        let tag_rows = tag_stmt
            .query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
            })
            .map_err(|e| format!("Failed to query tags: {}", e))?;
        let mut tag_map: std::collections::HashMap<String, Vec<String>> =
            std::collections::HashMap::new();
        for row in tag_rows {
            if let Ok((api_key_id, tag_id)) = row {
                tag_map.entry(api_key_id).or_default().push(tag_id);
            }
        }
        for entry in &mut entries {
            entry.tags = tag_map.remove(&entry.id).unwrap_or_default();
        }
    }

    Ok(entries)
}

fn map_api_key_list_item(row: &rusqlite::Row) -> rusqlite::Result<ApiKeyListItem> {
    Ok(ApiKeyListItem {
        id: row.get(0)?,
        title: row.get(1)?,
        organization: row.get(2)?,
        folder_id: row.get(3)?,
        is_favorite: row.get::<_, i32>(4)? != 0,
        is_pinned: row.get::<_, i32>(5)? != 0,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
        expires_at: row.get(8)?,
        tags: Vec::new(),
    })
}

fn get_api_key_tags(conn: &Connection, api_key_id: &str) -> Result<Vec<String>, String> {
    let mut stmt = conn
        .prepare("SELECT tag_id FROM api_key_tags WHERE api_key_id = ?1")
        .map_err(|e| format!("Failed to prepare tag query: {}", e))?;
    let tags: Vec<String> = stmt
        .query_map(params![api_key_id], |row| row.get(0))
        .map_err(|e| format!("Failed to query tags: {}", e))?
        .filter_map(|r| r.ok())
        .collect();
    Ok(tags)
}

/// Update an existing API key.
pub fn update_api_key(
    conn: &Connection,
    key: &[u8; 32],
    id: &str,
    input: &UpdateApiKeyInput,
) -> Result<ApiKey, String> {
    let existing = get_api_key(conn, key, id)?;
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();

    let title = input.title.clone().unwrap_or(existing.title);
    let base_url = input.base_url.clone().or(existing.base_url);
    let organization = input.organization.clone().or(existing.organization);
    let folder_id = input.folder_id.clone().or(existing.folder_id);
    let is_favorite = input.is_favorite.unwrap_or(existing.is_favorite) as i32;
    let is_pinned = input.is_pinned.unwrap_or(existing.is_pinned) as i32;
    let expires_at = input.expires_at.clone().or(existing.expires_at);

    let enc_api_key = if input.api_key.is_some() {
        input
            .api_key
            .as_deref()
            .map(|v| encrypt_string(key, v))
            .transpose()?
    } else {
        None
    };

    let enc_notes = if input.notes.is_some() {
        input
            .notes
            .as_deref()
            .map(|v| encrypt_string(key, v))
            .transpose()?
    } else {
        None
    };

    conn.execute(
        "UPDATE api_keys SET
            title = ?2,
            encrypted_api_key = COALESCE(?3, encrypted_api_key),
            base_url = ?4,
            organization = ?5,
            encrypted_notes = COALESCE(?6, encrypted_notes),
            folder_id = ?7,
            is_favorite = ?8,
            is_pinned = ?9,
            expires_at = ?10,
            updated_at = ?11
         WHERE id = ?1",
        params![
            id,
            title,
            enc_api_key,
            base_url,
            organization,
            enc_notes,
            folder_id,
            is_favorite,
            is_pinned,
            expires_at,
            now,
        ],
    )
    .map_err(|e| format!("Failed to update API key: {}", e))?;

    get_api_key(conn, key, id)
}

/// Soft-delete an API key (move to trash).
pub fn delete_api_key(conn: &Connection, id: &str) -> Result<(), String> {
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    conn.execute(
        "UPDATE api_keys SET deleted_at = ?1 WHERE id = ?2",
        params![now, id],
    )
    .map_err(|e| format!("Failed to delete API key: {}", e))?;
    Ok(())
}

/// List trashed API keys.
pub fn list_api_key_trash(conn: &Connection) -> Result<Vec<ApiKeyListItem>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, organization, folder_id, is_favorite, is_pinned, created_at, updated_at, expires_at
             FROM api_keys WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let entries = stmt
        .query_map([], map_api_key_list_item)
        .map_err(|e| format!("Failed to query trash: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(entries)
}

/// Restore an API key from trash.
pub fn restore_api_key(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute(
        "UPDATE api_keys SET deleted_at = NULL WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to restore API key: {}", e))?;
    Ok(())
}

/// Permanently delete an API key.
pub fn permanent_delete_api_key(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute("DELETE FROM api_keys WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to permanently delete API key: {}", e))?;
    Ok(())
}

/// Toggle favorite status.
pub fn toggle_api_key_favorite(conn: &Connection, id: &str) -> Result<bool, String> {
    conn.execute(
        "UPDATE api_keys SET is_favorite = NOT is_favorite WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to toggle favorite: {}", e))?;

    let fav: bool = conn
        .query_row(
            "SELECT is_favorite FROM api_keys WHERE id = ?1",
            params![id],
            |row| Ok(row.get::<_, i32>(0)? != 0),
        )
        .map_err(|e| format!("API key not found: {}", e))?;
    Ok(fav)
}

/// Toggle pinned status.
pub fn toggle_api_key_pin(conn: &Connection, id: &str) -> Result<bool, String> {
    conn.execute(
        "UPDATE api_keys SET is_pinned = NOT is_pinned WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to toggle pin: {}", e))?;

    let pinned: bool = conn
        .query_row(
            "SELECT is_pinned FROM api_keys WHERE id = ?1",
            params![id],
            |row| Ok(row.get::<_, i32>(0)? != 0),
        )
        .map_err(|e| format!("API key not found: {}", e))?;
    Ok(pinned)
}

/// Assign a tag to an API key.
pub fn assign_api_key_tag(conn: &Connection, api_key_id: &str, tag_id: &str) -> Result<(), String> {
    conn.execute(
        "INSERT OR IGNORE INTO api_key_tags (api_key_id, tag_id) VALUES (?1, ?2)",
        params![api_key_id, tag_id],
    )
    .map_err(|e| format!("Failed to assign tag: {}", e))?;
    Ok(())
}

/// Remove a tag from an API key.
pub fn remove_api_key_tag(conn: &Connection, api_key_id: &str, tag_id: &str) -> Result<(), String> {
    conn.execute(
        "DELETE FROM api_key_tags WHERE api_key_id = ?1 AND tag_id = ?2",
        params![api_key_id, tag_id],
    )
    .map_err(|e| format!("Failed to remove tag: {}", e))?;
    Ok(())
}
