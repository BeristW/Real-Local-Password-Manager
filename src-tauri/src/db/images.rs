use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::crypto::{decrypt_string, encrypt_string};
use crate::models::{CreateImageInput, ImageAsset, ImageAssetListItem, UpdateImageInput};

use std::path::PathBuf;

/// Get the images storage directory (App data dir / images).
fn get_images_dir(db_path: &PathBuf) -> PathBuf {
    db_path
        .parent()
        .unwrap_or(&PathBuf::from("."))
        .join("images")
}

/// Create a new image entry. Copies source file to app storage.
pub fn create_image(
    conn: &Connection,
    key: &[u8; 32],
    db_path: &PathBuf,
    input: &CreateImageInput,
) -> Result<ImageAsset, String> {
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let category = input
        .category
        .clone()
        .unwrap_or_else(|| "other".to_string());

    let source = PathBuf::from(&input.source_path);
    if !source.exists() {
        return Err(format!("Source file not found: {}", input.source_path));
    }

    let file_name = source
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("unknown")
        .to_string();

    // Determine mime type from extension
    let mime_type = match source
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase()
        .as_str()
    {
        "jpg" | "jpeg" => Some("image/jpeg".to_string()),
        "png" => Some("image/png".to_string()),
        "gif" => Some("image/gif".to_string()),
        "webp" => Some("image/webp".to_string()),
        "bmp" => Some("image/bmp".to_string()),
        "pdf" => Some("application/pdf".to_string()),
        _ => None,
    };

    // Create images directory
    let images_dir = get_images_dir(db_path);
    std::fs::create_dir_all(&images_dir)
        .map_err(|e| format!("Failed to create images directory: {}", e))?;

    // Copy source file to app storage with UUID-based name
    let ext = source.extension().and_then(|e| e.to_str()).unwrap_or("bin");
    let dest_name = format!("{}.{}", id, ext);
    let dest_path = images_dir.join(&dest_name);

    std::fs::copy(&source, &dest_path).map_err(|e| format!("Failed to copy image file: {}", e))?;

    let file_size = std::fs::metadata(&dest_path)
        .map(|m| m.len() as i64)
        .unwrap_or(0);

    let file_path_str = dest_path.to_string_lossy().to_string();

    // Generate thumbnail (base64 encoded, max 200px longest edge)
    let thumbnail_data = generate_thumbnail(&dest_path);

    // Encrypt notes if provided
    let enc_notes = input
        .notes
        .as_deref()
        .map(|v| encrypt_string(key, v))
        .transpose()?;

    conn.execute(
        "INSERT INTO images (id, title, category, file_name, file_path, thumbnail_data, file_size, mime_type, encrypted_notes, folder_id, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
        params![
            id,
            input.title,
            category,
            file_name,
            file_path_str,
            thumbnail_data,
            file_size,
            mime_type,
            enc_notes,
            input.folder_id,
            now,
            now,
        ],
    )
    .map_err(|e| format!("Failed to create image entry: {}", e))?;

    get_image(conn, key, &id)
}

/// Get a single image by ID.
pub fn get_image(conn: &Connection, key: &[u8; 32], id: &str) -> Result<ImageAsset, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, category, file_name, file_path, thumbnail_data, file_size, mime_type,
                    encrypted_notes, folder_id, is_favorite, created_at, updated_at
             FROM images WHERE id = ?1",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let entry = stmt
        .query_row(params![id], |row| {
            let enc_notes: Option<String> = row.get(8)?;

            Ok(ImageAsset {
                id: row.get(0)?,
                title: row.get(1)?,
                category: row.get(2)?,
                file_name: row.get(3)?,
                file_path: row.get(4)?,
                thumbnail_data: row.get(5)?,
                file_size: row.get(6)?,
                mime_type: row.get(7)?,
                notes: enc_notes.and_then(|e| decrypt_string(key, &e).ok()),
                folder_id: row.get(9)?,
                is_favorite: row.get::<_, i32>(10)? != 0,
                created_at: row.get(11)?,
                updated_at: row.get(12)?,
                tags: Vec::new(),
            })
        })
        .map_err(|e| format!("Image not found: {}", e))?;

    let tags = get_image_tags(conn, id).unwrap_or_default();
    Ok(ImageAsset { tags, ..entry })
}

/// List all images (lightweight).
pub fn list_images(
    conn: &Connection,
    folder_id: Option<&str>,
) -> Result<Vec<ImageAssetListItem>, String> {
    let mut stmt = if folder_id.is_some() {
        conn.prepare(
            "SELECT id, title, category, file_name, thumbnail_data, file_size, folder_id, is_favorite, created_at, updated_at
             FROM images WHERE folder_id = ?1 AND deleted_at IS NULL ORDER BY created_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?
    } else {
        conn.prepare(
            "SELECT id, title, category, file_name, thumbnail_data, file_size, folder_id, is_favorite, created_at, updated_at
             FROM images WHERE deleted_at IS NULL ORDER BY created_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?
    };

    let rows = if let Some(fid) = folder_id {
        stmt.query_map(params![fid], map_image_list_item)
    } else {
        stmt.query_map([], map_image_list_item)
    }
    .map_err(|e| format!("Failed to query images: {}", e))?;

    let mut entries = Vec::new();
    for row in rows {
        let entry = row.map_err(|e| format!("Failed to read image: {}", e))?;
        entries.push(entry);
    }

    // Batch load tags for all images (avoids N+1 queries)
    if !entries.is_empty() {
        let mut tag_stmt = conn
            .prepare(
                "SELECT image_id, tag_id FROM image_tags
                 WHERE image_id IN (SELECT id FROM images WHERE deleted_at IS NULL)",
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
            if let Ok((image_id, tag_id)) = row {
                tag_map.entry(image_id).or_default().push(tag_id);
            }
        }
        for entry in &mut entries {
            entry.tags = tag_map.remove(&entry.id).unwrap_or_default();
        }
    }

    Ok(entries)
}

fn map_image_list_item(row: &rusqlite::Row) -> rusqlite::Result<ImageAssetListItem> {
    Ok(ImageAssetListItem {
        id: row.get(0)?,
        title: row.get(1)?,
        category: row.get(2)?,
        file_name: row.get(3)?,
        thumbnail_data: row.get(4)?,
        file_size: row.get(5)?,
        folder_id: row.get(6)?,
        is_favorite: row.get::<_, i32>(7)? != 0,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
        tags: Vec::new(),
    })
}

fn get_image_tags(conn: &Connection, image_id: &str) -> Result<Vec<String>, String> {
    let mut stmt = conn
        .prepare("SELECT tag_id FROM image_tags WHERE image_id = ?1")
        .map_err(|e| format!("Failed to prepare tag query: {}", e))?;
    let tags: Vec<String> = stmt
        .query_map(params![image_id], |row| row.get(0))
        .map_err(|e| format!("Failed to query tags: {}", e))?
        .filter_map(|r| r.ok())
        .collect();
    Ok(tags)
}

/// Update an image entry.
pub fn update_image(
    conn: &Connection,
    key: &[u8; 32],
    id: &str,
    input: &UpdateImageInput,
) -> Result<ImageAsset, String> {
    let existing = get_image(conn, key, id)?;
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();

    let title = input.title.clone().unwrap_or(existing.title);
    let category = input.category.clone().unwrap_or(existing.category);
    let folder_id = input.folder_id.clone().or(existing.folder_id);
    let is_favorite = input.is_favorite.unwrap_or(existing.is_favorite) as i32;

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
        "UPDATE images SET
            title = ?2,
            category = ?3,
            encrypted_notes = COALESCE(?4, encrypted_notes),
            folder_id = ?5,
            is_favorite = ?6,
            updated_at = ?7
         WHERE id = ?1",
        params![id, title, category, enc_notes, folder_id, is_favorite, now,],
    )
    .map_err(|e| format!("Failed to update image: {}", e))?;

    get_image(conn, key, id)
}

/// Soft-delete an image.
pub fn delete_image(conn: &Connection, id: &str) -> Result<(), String> {
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();
    conn.execute(
        "UPDATE images SET deleted_at = ?1 WHERE id = ?2",
        params![now, id],
    )
    .map_err(|e| format!("Failed to delete image: {}", e))?;
    Ok(())
}

/// List trashed images.
pub fn list_image_trash(conn: &Connection) -> Result<Vec<ImageAssetListItem>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, category, file_name, thumbnail_data, file_size, folder_id, is_favorite, created_at, updated_at
             FROM images WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC",
        )
        .map_err(|e| format!("Failed to prepare statement: {}", e))?;

    let entries = stmt
        .query_map([], map_image_list_item)
        .map_err(|e| format!("Failed to query trash: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(entries)
}

/// Restore an image from trash.
pub fn restore_image(conn: &Connection, id: &str) -> Result<(), String> {
    conn.execute(
        "UPDATE images SET deleted_at = NULL WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to restore image: {}", e))?;
    Ok(())
}

/// Permanently delete an image (DB record + physical files).
pub fn permanent_delete_image(conn: &Connection, id: &str) -> Result<(), String> {
    // Get file path before deleting record
    let file_path: Option<String> = conn
        .query_row(
            "SELECT file_path FROM images WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .ok();

    conn.execute("DELETE FROM images WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to permanently delete image: {}", e))?;

    // Delete physical file
    if let Some(path) = file_path {
        let _ = std::fs::remove_file(&path);
    }

    Ok(())
}

/// Toggle favorite status.
pub fn toggle_image_favorite(conn: &Connection, id: &str) -> Result<bool, String> {
    conn.execute(
        "UPDATE images SET is_favorite = NOT is_favorite WHERE id = ?1",
        params![id],
    )
    .map_err(|e| format!("Failed to toggle favorite: {}", e))?;

    let fav: bool = conn
        .query_row(
            "SELECT is_favorite FROM images WHERE id = ?1",
            params![id],
            |row| Ok(row.get::<_, i32>(0)? != 0),
        )
        .map_err(|e| format!("Image not found: {}", e))?;
    Ok(fav)
}

/// Assign a tag to an image.
pub fn assign_image_tag(conn: &Connection, image_id: &str, tag_id: &str) -> Result<(), String> {
    conn.execute(
        "INSERT OR IGNORE INTO image_tags (image_id, tag_id) VALUES (?1, ?2)",
        params![image_id, tag_id],
    )
    .map_err(|e| format!("Failed to assign tag: {}", e))?;
    Ok(())
}

/// Remove a tag from an image.
pub fn remove_image_tag(conn: &Connection, image_id: &str, tag_id: &str) -> Result<(), String> {
    conn.execute(
        "DELETE FROM image_tags WHERE image_id = ?1 AND tag_id = ?2",
        params![image_id, tag_id],
    )
    .map_err(|e| format!("Failed to remove tag: {}", e))?;
    Ok(())
}

/// Generate a base64-encoded thumbnail for an image file.
/// Resizes to max 200px longest edge and encodes as JPEG.
/// Returns None if the file is not a supported image type or generation fails.
fn generate_thumbnail(file_path: &PathBuf) -> Option<String> {
    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    // Only generate thumbnails for image types
    match ext.as_str() {
        "jpg" | "jpeg" | "png" | "gif" | "webp" | "bmp" => {}
        _ => return None,
    }

    // Open and resize image to max 200px longest edge
    let img = image::open(file_path).ok()?;
    let thumbnail = img.thumbnail(200, 200);
    let rgb = thumbnail.to_rgb8();

    // Encode as JPEG for compact storage
    let mut buf = std::io::Cursor::new(Vec::new());
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut buf, 75)
        .encode_image(&rgb)
        .ok()?;

    use base64::Engine;
    Some(base64::engine::general_purpose::STANDARD.encode(buf.into_inner()))
}
