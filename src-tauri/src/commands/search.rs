use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use tauri::State;

use crate::crypto;
use crate::error::AppError;
use crate::models::EntryListItem;
use crate::AppState;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchAllResult {
    pub id: String,
    pub title: String,
    pub category: String,
    pub result_type: String,
    pub score: i32,
    pub updated_at: String,
}

/// Search all top-level vault item types with weighted ordering.
#[tauri::command]
pub async fn search_all(
    state: State<'_, AppState>,
    query: String,
    folder_id: Option<String>,
    limit: Option<u32>,
) -> Result<Vec<SearchAllResult>, AppError> {
    let trimmed = query.trim().to_string();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }

    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    let query_lower = trimmed.to_lowercase();
    let search_pattern = format!("%{}%", trimmed);
    let max_results = limit.unwrap_or(50).clamp(1, 100) as usize;
    let mut results = Vec::new();

    search_passwords(
        conn,
        &key,
        &query_lower,
        &search_pattern,
        folder_id.as_deref(),
        &mut results,
    )?;
    search_api_keys(
        conn,
        &key,
        &query_lower,
        &search_pattern,
        folder_id.as_deref(),
        &mut results,
    )?;
    search_images(
        conn,
        &query_lower,
        &search_pattern,
        folder_id.as_deref(),
        &mut results,
    )?;
    search_secure_notes(
        conn,
        &key,
        &query_lower,
        &search_pattern,
        folder_id.as_deref(),
        &mut results,
    )?;

    results.sort_by(|a, b| {
        b.score
            .cmp(&a.score)
            .then_with(|| b.updated_at.cmp(&a.updated_at))
            .then_with(|| a.title.to_lowercase().cmp(&b.title.to_lowercase()))
    });
    results.truncate(max_results);

    Ok(results)
}

/// Search entries across title, username, URL, and notes.
#[tauri::command]
pub async fn search_entries(
    state: State<'_, AppState>,
    query: String,
    folder_id: Option<String>,
) -> Result<Vec<EntryListItem>, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;
    let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    let key = keychain.get_key().ok_or(AppError::Locked)?;

    let query_lower = query.to_lowercase();
    let search_pattern = format!("%{}%", query);

    let (title_sql, title_params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) = if let Some(
        ref fid,
    ) = folder_id
    {
        (
                "SELECT id, title, category, folder_id, is_favorite, is_pinned, strength_score, access_count, created_at, updated_at, expires_at
             FROM entries WHERE title LIKE ?1 AND folder_id = ?2 AND deleted_at IS NULL".to_string(),
                vec![Box::new(search_pattern.clone()), Box::new(fid.clone())],
            )
    } else {
        (
                "SELECT id, title, category, folder_id, is_favorite, is_pinned, strength_score, access_count, created_at, updated_at, expires_at
             FROM entries WHERE title LIKE ?1 AND deleted_at IS NULL".to_string(),
                vec![Box::new(search_pattern)],
            )
    };

    let mut stmt = conn
        .prepare(&title_sql)
        .map_err(|e| format!("Search prepare failed: {}", e))?;
    let title_refs: Vec<&dyn rusqlite::types::ToSql> =
        title_params.iter().map(|p| p.as_ref()).collect();

    let title_results: Vec<EntryListItem> = stmt
        .query_map(title_refs.as_slice(), map_list_item)
        .map_err(|e| format!("Search failed: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    let title_ids: HashSet<String> = title_results.iter().map(|e| e.id.clone()).collect();

    let (all_sql, all_params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) = if let Some(
        ref fid,
    ) = folder_id
    {
        (
                "SELECT id, title, category, folder_id, is_favorite, is_pinned, strength_score, access_count, created_at, updated_at, encrypted_username, encrypted_url, encrypted_notes
             FROM entries WHERE folder_id = ?1 AND deleted_at IS NULL".to_string(),
                vec![Box::new(fid.clone())],
            )
    } else {
        ("SELECT id, title, category, folder_id, is_favorite, is_pinned, strength_score, access_count, created_at, updated_at, encrypted_username, encrypted_url, encrypted_notes FROM entries WHERE deleted_at IS NULL".to_string(), vec![])
    };

    let mut stmt2 = conn
        .prepare(&all_sql)
        .map_err(|e| format!("Search prepare failed: {}", e))?;
    let all_refs: Vec<&dyn rusqlite::types::ToSql> =
        all_params.iter().map(|p| p.as_ref()).collect();

    let field_results: Vec<EntryListItem> = stmt2
        .query_map(all_refs.as_slice(), |row| {
            let id: String = row.get(0)?;
            let title: String = row.get(1)?;
            let category: String = row.get(2)?;
            let folder_id: Option<String> = row.get(3)?;
            let is_favorite: bool = row.get::<_, i32>(4)? != 0;
            let is_pinned: bool = row.get::<_, i32>(5)? != 0;
            let strength_score: u32 = row.get::<_, i32>(6)? as u32;
            let access_count: u32 = row.get::<_, i32>(7)? as u32;
            let created_at: String = row.get(8)?;
            let updated_at: String = row.get(9)?;
            let enc_username: Option<String> = row.get(10)?;
            let enc_url: Option<String> = row.get(11)?;
            let enc_notes: Option<String> = row.get(12)?;
            Ok((
                id,
                title,
                category,
                folder_id,
                is_favorite,
                is_pinned,
                strength_score,
                access_count,
                created_at,
                updated_at,
                enc_username,
                enc_url,
                enc_notes,
            ))
        })
        .map_err(|e| format!("Search failed: {}", e))?
        .filter_map(|r| r.ok())
        .filter(|(id, _, _, _, _, _, _, _, _, _, enc_u, enc_url, enc_n)| {
            if title_ids.contains(id) {
                return false;
            }
            let matches_field = |enc: &Option<String>| -> bool {
                enc.as_ref()
                    .and_then(|e| crypto::decrypt_string(&key, e).ok())
                    .map(|s| s.to_lowercase().contains(&query_lower))
                    .unwrap_or(false)
            };
            matches_field(enc_u) || matches_field(enc_url) || matches_field(enc_n)
        })
        .map(
            |(
                id,
                title,
                category,
                folder_id,
                is_favorite,
                is_pinned,
                strength_score,
                access_count,
                created_at,
                updated_at,
                _,
                _,
                _,
            )| EntryListItem {
                id,
                title,
                category,
                folder_id,
                is_favorite,
                is_pinned,
                strength_score,
                access_count,
                created_at,
                updated_at,
                expires_at: None,
                tags: Vec::new(),
            },
        )
        .collect();

    let mut results = title_results;
    results.extend(field_results);
    results.truncate(50);

    Ok(results)
}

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

fn search_passwords(
    conn: &rusqlite::Connection,
    key: &[u8; 32],
    query_lower: &str,
    search_pattern: &str,
    folder_id: Option<&str>,
    results: &mut Vec<SearchAllResult>,
) -> Result<(), String> {
    let (title_sql, title_params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) =
        if let Some(fid) = folder_id {
            (
                "SELECT id, title, category, updated_at FROM entries
             WHERE title LIKE ?1 AND folder_id = ?2 AND deleted_at IS NULL"
                    .to_string(),
                vec![
                    Box::new(search_pattern.to_string()),
                    Box::new(fid.to_string()),
                ],
            )
        } else {
            (
                "SELECT id, title, category, updated_at FROM entries
             WHERE title LIKE ?1 AND deleted_at IS NULL"
                    .to_string(),
                vec![Box::new(search_pattern.to_string())],
            )
        };

    let mut stmt = conn
        .prepare(&title_sql)
        .map_err(|e| format!("Search prepare failed: {}", e))?;
    let title_refs: Vec<&dyn rusqlite::types::ToSql> =
        title_params.iter().map(|p| p.as_ref()).collect();
    let mut seen = HashSet::new();

    let title_rows = stmt
        .query_map(title_refs.as_slice(), |row| {
            Ok(SearchAllResult {
                id: row.get(0)?,
                title: row.get(1)?,
                category: row.get(2)?,
                result_type: "password".to_string(),
                score: 0,
                updated_at: row.get(3)?,
            })
        })
        .map_err(|e| format!("Search failed: {}", e))?;

    for row in title_rows {
        let mut result = row.map_err(|e| format!("Search failed: {}", e))?;
        result.score = score_match(&result.title, query_lower, 100);
        seen.insert(result.id.clone());
        results.push(result);
    }

    let (field_sql, field_params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) = if let Some(
        fid,
    ) = folder_id
    {
        (
                "SELECT id, title, category, updated_at, encrypted_username, encrypted_url, encrypted_notes
             FROM entries WHERE folder_id = ?1 AND deleted_at IS NULL"
                    .to_string(),
                vec![Box::new(fid.to_string())],
            )
    } else {
        (
                "SELECT id, title, category, updated_at, encrypted_username, encrypted_url, encrypted_notes
             FROM entries WHERE deleted_at IS NULL"
                    .to_string(),
                vec![],
            )
    };

    let mut stmt = conn
        .prepare(&field_sql)
        .map_err(|e| format!("Search prepare failed: {}", e))?;
    let field_refs: Vec<&dyn rusqlite::types::ToSql> =
        field_params.iter().map(|p| p.as_ref()).collect();
    let field_rows = stmt
        .query_map(field_refs.as_slice(), |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, Option<String>>(4)?,
                row.get::<_, Option<String>>(5)?,
                row.get::<_, Option<String>>(6)?,
            ))
        })
        .map_err(|e| format!("Search failed: {}", e))?;

    for row in field_rows {
        let (id, title, category, updated_at, enc_username, enc_url, enc_notes) =
            row.map_err(|e| format!("Search failed: {}", e))?;
        if seen.contains(&id) {
            continue;
        }

        let score = encrypted_score(key, &enc_username, query_lower, 70)
            .max(encrypted_score(key, &enc_url, query_lower, 60))
            .max(encrypted_score(key, &enc_notes, query_lower, 40));
        if score > 0 {
            results.push(SearchAllResult {
                id,
                title,
                category,
                result_type: "password".to_string(),
                score,
                updated_at,
            });
        }
    }

    Ok(())
}

fn search_api_keys(
    conn: &rusqlite::Connection,
    key: &[u8; 32],
    query_lower: &str,
    search_pattern: &str,
    folder_id: Option<&str>,
    results: &mut Vec<SearchAllResult>,
) -> Result<(), String> {
    let (sql, params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) = if let Some(fid) = folder_id
    {
        (
                "SELECT id, title, COALESCE(organization, 'API Key'), updated_at, organization, base_url
             FROM api_keys
             WHERE deleted_at IS NULL AND folder_id = ?2
               AND (title LIKE ?1 OR organization LIKE ?1 OR base_url LIKE ?1)"
                    .to_string(),
                vec![Box::new(search_pattern.to_string()), Box::new(fid.to_string())],
            )
    } else {
        (
                "SELECT id, title, COALESCE(organization, 'API Key'), updated_at, organization, base_url
             FROM api_keys
             WHERE deleted_at IS NULL
               AND (title LIKE ?1 OR organization LIKE ?1 OR base_url LIKE ?1)"
                    .to_string(),
                vec![Box::new(search_pattern.to_string())],
            )
    };

    query_plain_rows(
        conn,
        &sql,
        &params,
        "api_key",
        query_lower,
        |row| {
            let title: String = row.get(1)?;
            let organization: Option<String> = row.get(4)?;
            let base_url: Option<String> = row.get(5)?;
            Ok(score_match(&title, query_lower, 95)
                .max(score_option(&organization, query_lower, 65))
                .max(score_option(&base_url, query_lower, 45)))
        },
        results,
    )?;

    let mut seen: HashSet<String> = results
        .iter()
        .filter(|result| result.result_type == "api_key")
        .map(|result| result.id.clone())
        .collect();

    let (field_sql, field_params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) =
        if let Some(fid) = folder_id {
            (
                "SELECT id, title, COALESCE(organization, 'API Key'), updated_at, encrypted_api_key, encrypted_notes
             FROM api_keys
             WHERE deleted_at IS NULL AND folder_id = ?1"
                    .to_string(),
                vec![Box::new(fid.to_string())],
            )
        } else {
            (
                "SELECT id, title, COALESCE(organization, 'API Key'), updated_at, encrypted_api_key, encrypted_notes
             FROM api_keys
             WHERE deleted_at IS NULL"
                    .to_string(),
                vec![],
            )
        };

    let mut stmt = conn
        .prepare(&field_sql)
        .map_err(|e| format!("Search prepare failed: {}", e))?;
    let field_refs: Vec<&dyn rusqlite::types::ToSql> =
        field_params.iter().map(|p| p.as_ref()).collect();
    let field_rows = stmt
        .query_map(field_refs.as_slice(), |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, Option<String>>(4)?,
                row.get::<_, Option<String>>(5)?,
            ))
        })
        .map_err(|e| format!("Search failed: {}", e))?;

    for row in field_rows {
        let (id, title, category, updated_at, enc_api_key, enc_notes) =
            row.map_err(|e| format!("Search failed: {}", e))?;
        if seen.contains(&id) {
            continue;
        }

        let score = encrypted_score(key, &enc_api_key, query_lower, 75)
            .max(encrypted_score(key, &enc_notes, query_lower, 40));
        if score > 0 {
            seen.insert(id.clone());
            results.push(SearchAllResult {
                id,
                title,
                category,
                result_type: "api_key".to_string(),
                score,
                updated_at,
            });
        }
    }

    Ok(())
}

fn search_images(
    conn: &rusqlite::Connection,
    query_lower: &str,
    search_pattern: &str,
    folder_id: Option<&str>,
    results: &mut Vec<SearchAllResult>,
) -> Result<(), String> {
    let (sql, params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) = if let Some(fid) = folder_id
    {
        (
            "SELECT id, title, category, updated_at, file_name
             FROM images
             WHERE deleted_at IS NULL AND folder_id = ?2
               AND (title LIKE ?1 OR category LIKE ?1 OR file_name LIKE ?1)"
                .to_string(),
            vec![
                Box::new(search_pattern.to_string()),
                Box::new(fid.to_string()),
            ],
        )
    } else {
        (
            "SELECT id, title, category, updated_at, file_name
             FROM images
             WHERE deleted_at IS NULL
               AND (title LIKE ?1 OR category LIKE ?1 OR file_name LIKE ?1)"
                .to_string(),
            vec![Box::new(search_pattern.to_string())],
        )
    };

    query_plain_rows(
        conn,
        &sql,
        &params,
        "image",
        query_lower,
        |row| {
            let title: String = row.get(1)?;
            let category: String = row.get(2)?;
            let file_name: String = row.get(4)?;
            Ok(score_match(&title, query_lower, 90)
                .max(score_match(&category, query_lower, 55))
                .max(score_match(&file_name, query_lower, 50)))
        },
        results,
    )
}

fn search_secure_notes(
    conn: &rusqlite::Connection,
    key: &[u8; 32],
    query_lower: &str,
    search_pattern: &str,
    folder_id: Option<&str>,
    results: &mut Vec<SearchAllResult>,
) -> Result<(), String> {
    let (sql, params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) = if let Some(fid) = folder_id
    {
        (
            "SELECT id, title, category, updated_at
             FROM secure_notes
             WHERE deleted_at IS NULL AND folder_id = ?2
               AND (title LIKE ?1 OR category LIKE ?1)"
                .to_string(),
            vec![
                Box::new(search_pattern.to_string()),
                Box::new(fid.to_string()),
            ],
        )
    } else {
        (
            "SELECT id, title, category, updated_at
             FROM secure_notes
             WHERE deleted_at IS NULL
               AND (title LIKE ?1 OR category LIKE ?1)"
                .to_string(),
            vec![Box::new(search_pattern.to_string())],
        )
    };

    query_plain_rows(
        conn,
        &sql,
        &params,
        "secure_note",
        query_lower,
        |row| {
            let title: String = row.get(1)?;
            let category: String = row.get(2)?;
            Ok(score_match(&title, query_lower, 85).max(score_match(&category, query_lower, 50)))
        },
        results,
    )?;

    let mut seen: HashSet<String> = results
        .iter()
        .filter(|result| result.result_type == "secure_note")
        .map(|result| result.id.clone())
        .collect();

    let (field_sql, field_params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) =
        if let Some(fid) = folder_id {
            (
                "SELECT id, title, category, updated_at, encrypted_content
             FROM secure_notes
             WHERE deleted_at IS NULL AND folder_id = ?1"
                    .to_string(),
                vec![Box::new(fid.to_string())],
            )
        } else {
            (
                "SELECT id, title, category, updated_at, encrypted_content
             FROM secure_notes
             WHERE deleted_at IS NULL"
                    .to_string(),
                vec![],
            )
        };

    let mut stmt = conn
        .prepare(&field_sql)
        .map_err(|e| format!("Search prepare failed: {}", e))?;
    let field_refs: Vec<&dyn rusqlite::types::ToSql> =
        field_params.iter().map(|p| p.as_ref()).collect();
    let field_rows = stmt
        .query_map(field_refs.as_slice(), |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, Option<String>>(4)?,
            ))
        })
        .map_err(|e| format!("Search failed: {}", e))?;

    for row in field_rows {
        let (id, title, category, updated_at, enc_content) =
            row.map_err(|e| format!("Search failed: {}", e))?;
        if seen.contains(&id) {
            continue;
        }

        let score = encrypted_score(key, &enc_content, query_lower, 60);
        if score > 0 {
            seen.insert(id.clone());
            results.push(SearchAllResult {
                id,
                title,
                category,
                result_type: "secure_note".to_string(),
                score,
                updated_at,
            });
        }
    }

    Ok(())
}

fn query_plain_rows<F>(
    conn: &rusqlite::Connection,
    sql: &str,
    params: &[Box<dyn rusqlite::types::ToSql>],
    result_type: &str,
    query_lower: &str,
    score_row: F,
    results: &mut Vec<SearchAllResult>,
) -> Result<(), String>
where
    F: Fn(&rusqlite::Row) -> rusqlite::Result<i32>,
{
    let mut stmt = conn
        .prepare(sql)
        .map_err(|e| format!("Search prepare failed: {}", e))?;
    let refs: Vec<&dyn rusqlite::types::ToSql> = params.iter().map(|p| p.as_ref()).collect();
    let rows = stmt
        .query_map(refs.as_slice(), |row| {
            Ok(SearchAllResult {
                id: row.get(0)?,
                title: row.get(1)?,
                category: row.get(2)?,
                result_type: result_type.to_string(),
                score: score_row(row)?.max(score_match(&row.get::<_, String>(1)?, query_lower, 1)),
                updated_at: row.get(3)?,
            })
        })
        .map_err(|e| format!("Search failed: {}", e))?;

    for row in rows {
        results.push(row.map_err(|e| format!("Search failed: {}", e))?);
    }

    Ok(())
}

fn encrypted_score(
    key: &[u8; 32],
    encrypted: &Option<String>,
    query_lower: &str,
    weight: i32,
) -> i32 {
    encrypted
        .as_ref()
        .and_then(|value| crypto::decrypt_string(key, value).ok())
        .map(|value| score_match(&value, query_lower, weight))
        .unwrap_or(0)
}

fn score_option(value: &Option<String>, query_lower: &str, weight: i32) -> i32 {
    value
        .as_deref()
        .map(|value| score_match(value, query_lower, weight))
        .unwrap_or(0)
}

fn score_match(value: &str, query_lower: &str, weight: i32) -> i32 {
    let value_lower = value.to_lowercase();
    if value_lower == query_lower {
        weight + 30
    } else if value_lower.starts_with(query_lower) {
        weight + 15
    } else if value_lower.contains(query_lower) {
        weight
    } else {
        0
    }
}
