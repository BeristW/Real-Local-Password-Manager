use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::crypto::{decrypt_string, encrypt_string};
use crate::models::{CreateEntryInput, EntryListItem, PasswordEntry, UpdateEntryInput};

/// Create a new password entry. Encrypts sensitive fields.
pub fn create_entry(
    conn: &Connection,
    key: &[u8; 32],
    input: &CreateEntryInput,
) -> Result<PasswordEntry, String> {
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let category = input
        .category
        .clone()
        .unwrap_or_else(|| "general".to_string());

    // Encrypt sensitive fields
    let enc_username = input
        .username
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;
    let enc_password = input
        .password
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;
    let enc_url = input
        .url
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;
    let enc_notes = input
        .notes
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;
    let enc_totp = input
        .totp_secret
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;

    // Calculate strength score
    let strength =
        crate::crypto::master::password_strength_score(input.password.as_deref().unwrap_or(""));

    conn.execute(
        "INSERT INTO entries (id, title, encrypted_username, encrypted_password, encrypted_url, encrypted_notes, category, folder_id, strength_score, created_at, updated_at, expires_at, encrypted_totp_secret)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
        params![
            id,
            input.title,
            enc_username,
            enc_password,
            enc_url,
            enc_notes,
            category,
            input.folder_id,
            strength as i32,
            now,
            now,
            input.expires_at,
            enc_totp,
        ],
    )
    .map_err(|e| format!("Failed to create entry: {}", e))?;

    get_entry(conn, key, &id)
}

/// Get a single entry by ID with all fields decrypted.
pub fn get_entry(conn: &Connection, key: &[u8; 32], id: &str) -> Result<PasswordEntry, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, encrypted_username, encrypted_password, encrypted_url, encrypted_notes,
                    category, folder_id, is_favorite, is_pinned, strength_score, access_count,
                    created_at, updated_at, last_accessed_at, expires_at, encrypted_totp_secret
             FROM entries WHERE id = ?1",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let entry = stmt
        .query_row(params![id], |row| {
            let enc_username: Option<String> = row.get(2)?;
            let enc_password: Option<String> = row.get(3)?;
            let enc_url: Option<String> = row.get(4)?;
            let enc_notes: Option<String> = row.get(5)?;
            let enc_totp: Option<String> = row.get(16)?;

            Ok(PasswordEntry {
                id: row.get(0)?,
                title: row.get(1)?,
                username: enc_username.and_then(|e| decrypt_string(key, &e).ok()),
                password: enc_password.and_then(|e| decrypt_string(key, &e).ok()),
                url: enc_url.and_then(|e| decrypt_string(key, &e).ok()),
                notes: enc_notes.and_then(|e| decrypt_string(key, &e).ok()),
                category: row.get(6)?,
                folder_id: row.get(7)?,
                is_favorite: row.get::<_, i32>(8)? != 0,
                is_pinned: row.get::<_, i32>(9)? != 0,
                strength_score: row.get::<_, i32>(10)? as u32,
                access_count: row.get::<_, i32>(11)? as u32,
                created_at: row.get(12)?,
                updated_at: row.get(13)?,
                last_accessed_at: row.get(14)?,
                expires_at: row.get(15)?,
                tags: Vec::new(),
                totp_secret: enc_totp.and_then(|e| decrypt_string(key, &e).ok()),
            })
        })
        .map_err(|e| format!("Entry not found: {}", e))?;

    // Load tags
    let mut stmt = conn
        .prepare("SELECT tag_id FROM entry_tags WHERE entry_id = ?1")
        .map_err(|e| format!("Failed to prepare tag query: {}", e))?;
    let tags: Vec<String> = stmt
        .query_map(params![id], |row| row.get(0))
        .map_err(|e| format!("Failed to query tags: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(PasswordEntry { tags, ..entry })
}

/// List all entries (lightweight, no decrypted fields).
pub fn list_entries(
    conn: &Connection,
    folder_id: Option<&str>,
) -> Result<Vec<EntryListItem>, String> {
    let mut stmt = if folder_id.is_some() {
        conn.prepare(
            "SELECT id, title, category, folder_id, is_favorite, is_pinned, strength_score, access_count, created_at, updated_at, expires_at
             FROM entries WHERE folder_id = ?1 AND deleted_at IS NULL ORDER BY is_pinned DESC, updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?
    } else {
        conn.prepare(
            "SELECT id, title, category, folder_id, is_favorite, is_pinned, strength_score, access_count, created_at, updated_at, expires_at
             FROM entries WHERE deleted_at IS NULL ORDER BY is_pinned DESC, updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?
    };

    let rows = if let Some(fid) = folder_id {
        stmt.query_map(params![fid], map_entry_list_item)
    } else {
        stmt.query_map([], map_entry_list_item)
    }
    .map_err(|e| format!("Failed to query entries: {}", e))?;

    let mut entries = Vec::new();
    for row in rows {
        let entry = row.map_err(|e| format!("Failed to read entry: {}", e))?;
        entries.push(entry);
    }

    // Batch load tags for all entries (avoids N+1 queries)
    if !entries.is_empty() {
        let mut tag_stmt = conn
            .prepare(
                "SELECT entry_id, tag_id FROM entry_tags
                 WHERE entry_id IN (SELECT id FROM entries WHERE deleted_at IS NULL)",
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
            if let Ok((entry_id, tag_id)) = row {
                tag_map.entry(entry_id).or_default().push(tag_id);
            }
        }
        for entry in &mut entries {
            entry.tags = tag_map.remove(&entry.id).unwrap_or_default();
        }
    }

    Ok(entries)
}

fn map_entry_list_item(row: &rusqlite::Row) -> rusqlite::Result<EntryListItem> {
    Ok(EntryListItem {
        id: row.get(0)?,
        title: row.get(1)?,
        category: row.get(2)?,
        folder_id: row.get(3)?,
        is_favorite: row.get::<_, i32>(4)? != 0,
        is_pinned: row.get::<_, i32>(5)? != 0,
        strength_score: row.get::<_, i32>(6)? as u32,
        access_count: row.get::<_, i32>(7)? as u32,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
        expires_at: row.get(10)?,
        tags: Vec::new(),
    })
}

/// Update an existing entry.
pub fn update_entry(
    conn: &Connection,
    key: &[u8; 32],
    id: &str,
    input: &UpdateEntryInput,
) -> Result<PasswordEntry, String> {
    // First verify entry exists
    let existing = get_entry(conn, key, id)?;
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();

    let title = input.title.clone().unwrap_or(existing.title);
    let category = input.category.clone().unwrap_or(existing.category);
    let folder_id = input.folder_id.clone().or(existing.folder_id);
    let is_favorite = input.is_favorite.unwrap_or(existing.is_favorite) as i32;
    let is_pinned = input.is_pinned.unwrap_or(existing.is_pinned) as i32;
    let expires_at = input.expires_at.clone().or(existing.expires_at);

    // Only re-encrypt fields that are being updated
    let enc_username = if input.username.is_some() {
        input
            .username
            .as_deref()
            .map(|v| encrypt_string(key, v))
            .transpose()?
    } else {
        None // Keep existing (we'll handle this below)
    };

    let enc_password = if input.password.is_some() {
        input
            .password
            .as_deref()
            .map(|v| encrypt_string(key, v))
            .transpose()?
    } else {
        None
    };

    let enc_url = if input.url.is_some() {
        input
            .url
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

    let enc_totp = if input.totp_secret.is_some() {
        input
            .totp_secret
            .as_deref()
            .map(|v| encrypt_string(key, v))
            .transpose()?
    } else {
        None
    };

    let strength = if input.password.is_some() {
        crate::crypto::master::password_strength_score(input.password.as_deref().unwrap_or(""))
    } else {
        existing.strength_score
    };

    conn.execute(
        "UPDATE entries SET
            title = ?2,
            encrypted_username = COALESCE(?3, encrypted_username),
            encrypted_password = COALESCE(?4, encrypted_password),
            encrypted_url = COALESCE(?5, encrypted_url),
            encrypted_notes = COALESCE(?6, encrypted_notes),
            category = ?7,
            folder_id = ?8,
            is_favorite = ?9,
            is_pinned = ?10,
            strength_score = ?11,
            updated_at = ?12,
            expires_at = ?13,
            encrypted_totp_secret = COALESCE(?14, encrypted_totp_secret)
         WHERE id = ?1",
        params![
            id,
            title,
            enc_username,
            enc_password,
            enc_url,
            enc_notes,
            category,
            folder_id,
            is_favorite,
            is_pinned,
            strength as i32,
            now,
            expires_at,
            enc_totp,
        ],
    )
    .map_err(|e| format!("Failed to update entry: {}", e))?;

    get_entry(conn, key, id)
}

/// Helper to map a row to EntryListItem.
fn map_list_item(row: &rusqlite::Row) -> rusqlite::Result<EntryListItem> {
    Ok(EntryListItem {
        id: row.get(0)?,
        title: row.get(1)?,
        category: row.get(2)?,
        folder_id: row.get(3)?,
        is_favorite: row.get::<_, i32>(4)? != 0,
        is_pinned: row.get::<_, i32>(5)? != 0,
        strength_score: row.get::<_, i32>(6)? as u32,
        access_count: row.get::<_, i32>(7)? as u32,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
        expires_at: row.get(10)?,
        tags: Vec::new(),
    })
}

/// Soft-delete an entry (move to trash).
pub fn delete_entry(conn: &Connection, id: &str) -> Result<(), String> {
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    conn.execute(
        "UPDATE entries SET deleted_at = ?1 WHERE id = ?2",
        params![now, id],
    )
    .map_err(|e| format!("Failed to delete entry: {}", e))?;
    Ok(())
}

/// List trashed entries.
pub fn list_trash(conn: &Connection) -> Result<Vec<EntryListItem>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, category, folder_id, is_favorite, is_pinned, strength_score, access_count, created_at, updated_at, expires_at
             FROM entries WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let entries = stmt
        .query_map([], map_list_item)
        .map_err(|e| format!("Failed to query trash: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(entries)
}

/// Restore an entry from trash.
pub fn restore_entry(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute(
        "UPDATE entries SET deleted_at = NULL WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to restore entry: {}", e))?;
    Ok(())
}

/// Permanently delete an entry from trash.
pub fn permanent_delete_entry(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute("DELETE FROM entries WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to permanently delete entry: {}", e))?;
    Ok(())
}

/// Cleanup entries that have been in trash for more than 30 days.
pub fn cleanup_old_trash(conn: &Connection) -> Result<u32, String> {
    let count = conn
        .execute(
            "DELETE FROM entries WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-30 days')",
            [],
        )
        .map_err(|e| format!("Failed to cleanup trash: {}", e))?;
    Ok(count as u32)
}

/// Toggle favorite status.
pub fn toggle_favorite(conn: &Connection, id: &str) -> Result<bool, String> {
    conn.execute(
        "UPDATE entries SET is_favorite = NOT is_favorite WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to toggle favorite: {}", e))?;

    let fav: bool = conn
        .query_row(
            "SELECT is_favorite FROM entries WHERE id = ?1",
            params![id],
            |row| Ok(row.get::<_, i32>(0)? != 0),
        )
        .map_err(|e| format!("Entry not found: {}", e))?;

    Ok(fav)
}

/// Detect reused passwords: returns groups of entry IDs that share the same password.
pub fn detect_reused_passwords(
    conn: &Connection,
    key: &[u8; 32],
) -> Result<Vec<Vec<String>>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, encrypted_password FROM entries WHERE deleted_at IS NULL AND encrypted_password IS NOT NULL",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let rows = stmt
        .query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, Option<String>>(1)?))
        })
        .map_err(|e| format!("Failed to query entries: {}", e))?;

    let mut groups: std::collections::HashMap<String, Vec<String>> =
        std::collections::HashMap::new();

    for row in rows {
        let (id, enc_pw) = row.map_err(|e| format!("Failed to read row: {}", e))?;
        if let Some(enc) = enc_pw {
            if let Ok(plain) = decrypt_string(key, &enc) {
                if !plain.is_empty() {
                    groups.entry(plain).or_default().push(id);
                }
            }
        }
    }

    let result: Vec<Vec<String>> = groups.into_values().filter(|ids| ids.len() > 1).collect();

    Ok(result)
}

/// Toggle pinned status.
pub fn toggle_pin(conn: &Connection, id: &str) -> Result<bool, String> {
    conn.execute(
        "UPDATE entries SET is_pinned = NOT is_pinned WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to toggle pin: {}", e))?;

    let pinned: bool = conn
        .query_row(
            "SELECT is_pinned FROM entries WHERE id = ?1",
            params![id],
            |row| Ok(row.get::<_, i32>(0)? != 0),
        )
        .map_err(|e| format!("Entry not found: {}", e))?;

    Ok(pinned)
}
