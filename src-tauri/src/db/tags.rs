use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::models::{CreateTagInput, Tag};

/// Create a new tag.
pub fn create_tag(conn: &Connection, input: &CreateTagInput) -> Result<Tag, String> {
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let color = input.color.clone().unwrap_or_else(|| "#6366f1".to_string());

    conn.execute(
        "INSERT INTO tags (id, name, color, created_at) VALUES (?1, ?2, ?3, ?4)",
        params![id, input.name, color, now],
    )
    .map_err(|e| format!("Failed to create tag: {}", e))?;

    Ok(Tag {
        id,
        name: input.name.clone(),
        color,
        created_at: now,
        entry_count: Some(0),
    })
}

/// List all tags with entry counts.
pub fn list_tags(conn: &Connection) -> Result<Vec<Tag>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT t.id, t.name, t.color, t.created_at,
                    (SELECT COUNT(*) FROM entry_tags et WHERE et.tag_id = t.id) as entry_count
             FROM tags t ORDER BY t.name",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let tags = stmt
        .query_map([], |row| {
            Ok(Tag {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
                created_at: row.get(3)?,
                entry_count: row.get(4)?,
            })
        })
        .map_err(|e| format!("Failed to query tags: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(tags)
}

/// Delete a tag and all its associations.
pub fn delete_tag(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute("DELETE FROM tags WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete tag: {}", e))?;
    Ok(())
}

/// Assign a tag to an entry.
pub fn assign_tag(conn: &Connection, entry_id: &str, tag_id: &str) -> Result<(), String> {
    conn.execute(
        "INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?1, ?2)",
        params![entry_id, tag_id],
    )
    .map_err(|e| format!("Failed to assign tag: {}", e))?;
    Ok(())
}

/// Remove a tag from an entry.
pub fn remove_tag(conn: &Connection, entry_id: &str, tag_id: &str) -> Result<(), String> {
    conn.execute(
        "DELETE FROM entry_tags WHERE entry_id = ?1 AND tag_id = ?2",
        params![entry_id, tag_id],
    )
    .map_err(|e| format!("Failed to remove tag: {}", e))?;
    Ok(())
}
