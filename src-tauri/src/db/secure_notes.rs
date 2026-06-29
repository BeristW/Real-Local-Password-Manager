use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::crypto::{decrypt_string, encrypt_string};
use crate::models::{CreateSecureNoteInput, SecureNote, SecureNoteListItem, UpdateSecureNoteInput};

/// Create a new secure note. Encrypts content field.
pub fn create_secure_note(
    conn: &Connection,
    key: &[u8; 32],
    input: &CreateSecureNoteInput,
) -> Result<SecureNote, String> {
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let category = input
        .category
        .clone()
        .unwrap_or_else(|| "personal".to_string());

    let enc_content = input
        .content
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;

    conn.execute(
        "INSERT INTO secure_notes (id, title, category, encrypted_content, folder_id, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            id,
            input.title,
            category,
            enc_content,
            input.folder_id,
            now,
            now,
        ],
    )
    .map_err(|e| format!("Failed to create secure note: {}", e))?;

    get_secure_note(conn, key, &id)
}

/// Get a single secure note by ID with decrypted content.
pub fn get_secure_note(conn: &Connection, key: &[u8; 32], id: &str) -> Result<SecureNote, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, category, encrypted_content, folder_id,
                    is_favorite, is_pinned, created_at, updated_at
             FROM secure_notes WHERE id = ?1",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let note = stmt
        .query_row(params![id], |row| {
            let enc_content: Option<String> = row.get(3)?;

            Ok(SecureNote {
                id: row.get(0)?,
                title: row.get(1)?,
                category: row.get(2)?,
                content: enc_content.and_then(|e| decrypt_string(key, &e).ok()),
                folder_id: row.get(4)?,
                is_favorite: row.get::<_, i32>(5)? != 0,
                is_pinned: row.get::<_, i32>(6)? != 0,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
                tags: Vec::new(),
            })
        })
        .map_err(|e| format!("Secure note not found: {}", e))?;

    // Load tags
    let mut stmt = conn
        .prepare("SELECT tag_id FROM secure_note_tags WHERE note_id = ?1")
        .map_err(|e| format!("Failed to prepare tag query: {}", e))?;
    let tags: Vec<String> = stmt
        .query_map(params![id], |row| row.get(0))
        .map_err(|e| format!("Failed to query tags: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(SecureNote { tags, ..note })
}

/// List all secure notes (lightweight, no decrypted content).
pub fn list_secure_notes(
    conn: &Connection,
    folder_id: Option<&str>,
) -> Result<Vec<SecureNoteListItem>, String> {
    let mut stmt = if folder_id.is_some() {
        conn.prepare(
            "SELECT id, title, category, folder_id, is_favorite, is_pinned, created_at, updated_at
             FROM secure_notes WHERE folder_id = ?1 AND deleted_at IS NULL ORDER BY is_pinned DESC, updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?
    } else {
        conn.prepare(
            "SELECT id, title, category, folder_id, is_favorite, is_pinned, created_at, updated_at
             FROM secure_notes WHERE deleted_at IS NULL ORDER BY is_pinned DESC, updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?
    };

    let rows = if let Some(fid) = folder_id {
        stmt.query_map(params![fid], map_secure_note_list_item)
    } else {
        stmt.query_map([], map_secure_note_list_item)
    }
    .map_err(|e| format!("Failed to query secure notes: {}", e))?;

    let mut notes = Vec::new();
    for row in rows {
        let note = row.map_err(|e| format!("Failed to read secure note: {}", e))?;
        notes.push(note);
    }

    // Batch load tags for all notes (avoids N+1 queries)
    if !notes.is_empty() {
        let mut tag_stmt = conn
            .prepare(
                "SELECT note_id, tag_id FROM secure_note_tags
                 WHERE note_id IN (SELECT id FROM secure_notes WHERE deleted_at IS NULL)",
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
            if let Ok((note_id, tag_id)) = row {
                tag_map.entry(note_id).or_default().push(tag_id);
            }
        }
        for note in &mut notes {
            note.tags = tag_map.remove(&note.id).unwrap_or_default();
        }
    }

    Ok(notes)
}

fn map_secure_note_list_item(row: &rusqlite::Row) -> rusqlite::Result<SecureNoteListItem> {
    Ok(SecureNoteListItem {
        id: row.get(0)?,
        title: row.get(1)?,
        category: row.get(2)?,
        folder_id: row.get(3)?,
        is_favorite: row.get::<_, i32>(4)? != 0,
        is_pinned: row.get::<_, i32>(5)? != 0,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
        tags: Vec::new(),
    })
}

/// Update an existing secure note.
pub fn update_secure_note(
    conn: &Connection,
    key: &[u8; 32],
    id: &str,
    input: &UpdateSecureNoteInput,
) -> Result<SecureNote, String> {
    let existing = get_secure_note(conn, key, id)?;
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();

    let title = input.title.clone().unwrap_or(existing.title);
    let category = input.category.clone().unwrap_or(existing.category);
    let folder_id = input.folder_id.clone().or(existing.folder_id);
    let is_favorite = input.is_favorite.unwrap_or(existing.is_favorite) as i32;
    let is_pinned = input.is_pinned.unwrap_or(existing.is_pinned) as i32;

    let enc_content = if input.content.is_some() {
        input
            .content
            .as_deref()
            .map(|v| encrypt_string(key, v))
            .transpose()?
    } else {
        None
    };

    conn.execute(
        "UPDATE secure_notes SET
            title = ?2,
            category = ?3,
            encrypted_content = COALESCE(?4, encrypted_content),
            folder_id = ?5,
            is_favorite = ?6,
            is_pinned = ?7,
            updated_at = ?8
         WHERE id = ?1",
        params![
            id,
            title,
            category,
            enc_content,
            folder_id,
            is_favorite,
            is_pinned,
            now,
        ],
    )
    .map_err(|e| format!("Failed to update secure note: {}", e))?;

    get_secure_note(conn, key, id)
}

/// Soft-delete a secure note (move to trash).
pub fn delete_secure_note(conn: &Connection, id: &str) -> Result<(), String> {
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    conn.execute(
        "UPDATE secure_notes SET deleted_at = ?1 WHERE id = ?2",
        params![now, id],
    )
    .map_err(|e| format!("Failed to delete secure note: {}", e))?;
    Ok(())
}

/// List trashed secure notes.
pub fn list_secure_note_trash(conn: &Connection) -> Result<Vec<SecureNoteListItem>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, category, folder_id, is_favorite, is_pinned, created_at, updated_at
             FROM secure_notes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let entries = stmt
        .query_map([], map_secure_note_list_item)
        .map_err(|e| format!("Failed to query trash: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(entries)
}

/// Restore a secure note from trash.
pub fn restore_secure_note(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute(
        "UPDATE secure_notes SET deleted_at = NULL WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to restore secure note: {}", e))?;
    Ok(())
}

/// Permanently delete a secure note.
pub fn permanent_delete_secure_note(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute("DELETE FROM secure_notes WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to permanently delete secure note: {}", e))?;
    Ok(())
}

/// Toggle favorite status.
pub fn toggle_secure_note_favorite(conn: &Connection, id: &str) -> Result<bool, String> {
    conn.execute(
        "UPDATE secure_notes SET is_favorite = NOT is_favorite WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to toggle favorite: {}", e))?;

    let fav: bool = conn
        .query_row(
            "SELECT is_favorite FROM secure_notes WHERE id = ?1",
            params![id],
            |row| Ok(row.get::<_, i32>(0)? != 0),
        )
        .map_err(|e| format!("Secure note not found: {}", e))?;
    Ok(fav)
}

/// Toggle pinned status.
pub fn toggle_secure_note_pin(conn: &Connection, id: &str) -> Result<bool, String> {
    conn.execute(
        "UPDATE secure_notes SET is_pinned = NOT is_pinned WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to toggle pin: {}", e))?;

    let pinned: bool = conn
        .query_row(
            "SELECT is_pinned FROM secure_notes WHERE id = ?1",
            params![id],
            |row| Ok(row.get::<_, i32>(0)? != 0),
        )
        .map_err(|e| format!("Secure note not found: {}", e))?;
    Ok(pinned)
}

/// Assign a tag to a secure note.
pub fn assign_secure_note_tag(
    conn: &Connection,
    note_id: &str,
    tag_id: &str,
) -> Result<(), String> {
    conn.execute(
        "INSERT OR IGNORE INTO secure_note_tags (note_id, tag_id) VALUES (?1, ?2)",
        params![note_id, tag_id],
    )
    .map_err(|e| format!("Failed to assign tag: {}", e))?;
    Ok(())
}

/// Remove a tag from a secure note.
pub fn remove_secure_note_tag(
    conn: &Connection,
    note_id: &str,
    tag_id: &str,
) -> Result<(), String> {
    conn.execute(
        "DELETE FROM secure_note_tags WHERE note_id = ?1 AND tag_id = ?2",
        params![note_id, tag_id],
    )
    .map_err(|e| format!("Failed to remove tag: {}", e))?;
    Ok(())
}
