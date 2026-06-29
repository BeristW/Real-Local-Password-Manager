use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::models::{CreateFolderInput, Folder};

/// Create a new folder.
pub fn create_folder(conn: &Connection, input: &CreateFolderInput) -> Result<Folder, String> {
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let icon = input.icon.clone().unwrap_or_else(|| "folder".to_string());
    let color = input.color.clone().unwrap_or_else(|| "#6366f1".to_string());

    conn.execute(
        "INSERT INTO folders (id, name, icon, color, parent_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![id, input.name, icon, color, input.parent_id, now],
    )
    .map_err(|e| format!("Failed to create folder: {}", e))?;

    Ok(Folder {
        id,
        name: input.name.clone(),
        icon,
        color,
        parent_id: input.parent_id.clone(),
        sort_order: 0,
        created_at: now,
        entry_count: Some(0),
    })
}

/// List all folders with entry counts.
pub fn list_folders(conn: &Connection) -> Result<Vec<Folder>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT f.id, f.name, f.icon, f.color, f.parent_id, f.sort_order, f.created_at,
                    (SELECT COUNT(*) FROM entries e WHERE e.folder_id = f.id) as entry_count
             FROM folders f ORDER BY f.sort_order, f.name",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let folders = stmt
        .query_map([], |row| {
            Ok(Folder {
                id: row.get(0)?,
                name: row.get(1)?,
                icon: row.get(2)?,
                color: row.get(3)?,
                parent_id: row.get(4)?,
                sort_order: row.get(5)?,
                created_at: row.get(6)?,
                entry_count: row.get(7)?,
            })
        })
        .map_err(|e| format!("Failed to query folders: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(folders)
}

/// Rename a folder.
pub fn rename_folder(conn: &Connection, id: &str, new_name: &str) -> Result<(), String> {
    conn.execute(
        "UPDATE folders SET name = ?1 WHERE id = ?2",
        params![new_name, id],
    )
    .map_err(|e| format!("Failed to rename folder: {}", e))?;
    Ok(())
}

/// Delete a folder. Entries in this folder will have their folder_id set to NULL.
pub fn delete_folder(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute("DELETE FROM folders WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete folder: {}", e))?;
    Ok(())
}
