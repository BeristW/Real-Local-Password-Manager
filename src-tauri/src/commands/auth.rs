use rusqlite::Connection;
use serde::Serialize;
use tauri::State;

use crate::crypto;
use crate::db;
use crate::error::AppError;
use crate::AppState;

#[derive(Serialize)]
pub struct UnlockResponse {
    pub entries_count: usize,
    pub folders: Vec<crate::models::Folder>,
    pub tags: Vec<crate::models::Tag>,
}

/// Check if the master password has been set up.
#[tauri::command]
pub async fn is_setup(state: State<'_, AppState>) -> Result<bool, AppError> {
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;

    if db_lock.is_some() {
        // Already have a connection, check meta table
        let conn = db_lock.as_ref().unwrap();
        let has_meta: bool = conn
            .query_row(
                "SELECT COUNT(*) FROM meta WHERE key = 'master_password_hash'",
                [],
                |row| Ok(row.get::<_, i32>(0)? > 0),
            )
            .unwrap_or(false);
        return Ok(has_meta);
    }

    // No connection yet - check if DB file exists
    Ok(state.db_path.exists())
}

/// Set up the master password for the first time.
#[tauri::command]
pub async fn setup_master_password(
    state: State<'_, AppState>,
    password: String,
    confirm: String,
) -> Result<(), AppError> {
    if password != confirm {
        return Err(AppError::PasswordMismatch);
    }

    if !crypto::master::validate_password_strength(&password) {
        return Err(AppError::PasswordTooWeak);
    }

    // Hash password and derive key
    let (hash, key) = crypto::hash_master_password(&password).map_err(|e| AppError::Crypto(e))?;

    // Create encrypted database
    let conn = db::create_database(&state.db_path, &key).map_err(|e| AppError::Crypto(e))?;

    // Run migrations
    db::migrations::run_migrations(&conn).map_err(|e| AppError::Crypto(e))?;

    // Store master password hash in meta table
    conn.execute(
        "INSERT INTO meta (key, value) VALUES ('master_password_hash', ?1)",
        rusqlite::params![hash],
    )
    .map_err(|e| AppError::Database(e))?;

    // Store key in keychain
    let mut keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    keychain.unlock(key);

    // Store connection
    let mut db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    *db_lock = Some(conn);

    Ok(())
}

/// Unlock the vault with the master password.
#[tauri::command]
pub async fn unlock(
    state: State<'_, AppState>,
    password: String,
) -> Result<UnlockResponse, AppError> {
    // Open the database without encryption key first to read the hash
    let temp_conn = Connection::open(&state.db_path).map_err(|e| AppError::Database(e))?;

    let stored_hash: String = temp_conn
        .query_row(
            "SELECT value FROM meta WHERE key = 'master_password_hash'",
            [],
            |row| row.get(0),
        )
        .map_err(|_| AppError::NotSetup)?;
    drop(temp_conn);

    // Verify password and derive key
    let key = crypto::verify_master_password(&password, &stored_hash)
        .map_err(|_| AppError::InvalidPassword)?;

    // Open encrypted database with key
    let conn = db::open_database(&state.db_path, &key).map_err(|e| AppError::Crypto(e))?;

    // Run any pending migrations
    db::migrations::run_migrations(&conn).map_err(|e| AppError::Crypto(e))?;

    // Load initial data
    let entries = db::entries::list_entries(&conn, None).map_err(|e| AppError::Crypto(e))?;
    let folders = db::folders::list_folders(&conn).map_err(|e| AppError::Crypto(e))?;
    let tags = db::tags::list_tags(&conn).map_err(|e| AppError::Crypto(e))?;

    // Store key and connection
    {
        let mut keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
        keychain.unlock(key);
    }
    {
        let mut db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
        *db_lock = Some(conn);
    }

    Ok(UnlockResponse {
        entries_count: entries.len(),
        folders,
        tags,
    })
}

/// Lock the vault.
#[tauri::command]
pub async fn lock(state: State<'_, AppState>) -> Result<(), AppError> {
    // Zero and clear the key
    {
        let mut keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
        keychain.lock();
    }

    // Close the database connection
    {
        let mut db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
        *db_lock = None;
    }

    Ok(())
}

/// Change the master password. Re-encrypts all sensitive fields.
#[tauri::command]
pub async fn change_master_password(
    state: State<'_, AppState>,
    current_password: String,
    new_password: String,
    confirm: String,
) -> Result<(), AppError> {
    if new_password != confirm {
        return Err(AppError::PasswordMismatch);
    }

    if !crypto::master::validate_password_strength(&new_password) {
        return Err(AppError::PasswordTooWeak);
    }

    // Get current key
    let current_key = {
        let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
        keychain.get_key().ok_or(AppError::Locked)?
    };

    // Verify current password
    let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
    let conn = db_lock.as_ref().ok_or(AppError::Locked)?;

    let stored_hash: String = conn
        .query_row(
            "SELECT value FROM meta WHERE key = 'master_password_hash'",
            [],
            |row| row.get(0),
        )
        .map_err(|_| AppError::NotSetup)?;

    crypto::verify_master_password(&current_password, &stored_hash)
        .map_err(|_| AppError::InvalidPassword)?;

    // Hash new password and derive new key
    let (new_hash, new_key) =
        crypto::hash_master_password(&new_password).map_err(|e| AppError::Crypto(e))?;

    // Re-encrypt all entries
    let entry_ids: Vec<String> = conn
        .prepare("SELECT id FROM entries")
        .map_err(|e| AppError::Database(e))?
        .query_map([], |row| row.get(0))
        .map_err(|e| AppError::Database(e))?
        .filter_map(|r| r.ok())
        .collect();

    for entry_id in &entry_ids {
        // Get decrypted entry with old key
        let entry = db::entries::get_entry(conn, &current_key, entry_id)
            .map_err(|e| AppError::Crypto(e))?;

        // Re-encrypt with new key
        let enc_username = entry
            .username
            .as_deref()
            .map(|v| crypto::encrypt_string(&new_key, v))
            .transpose()
            .map_err(|e| AppError::Crypto(e))?;
        let enc_password = entry
            .password
            .as_deref()
            .map(|v| crypto::encrypt_string(&new_key, v))
            .transpose()
            .map_err(|e| AppError::Crypto(e))?;
        let enc_url = entry
            .url
            .as_deref()
            .map(|v| crypto::encrypt_string(&new_key, v))
            .transpose()
            .map_err(|e| AppError::Crypto(e))?;
        let enc_notes = entry
            .notes
            .as_deref()
            .map(|v| crypto::encrypt_string(&new_key, v))
            .transpose()
            .map_err(|e| AppError::Crypto(e))?;

        conn.execute(
            "UPDATE entries SET encrypted_username = ?2, encrypted_password = ?3, encrypted_url = ?4, encrypted_notes = ?5 WHERE id = ?1",
            rusqlite::params![entry_id, enc_username, enc_password, enc_url, enc_notes],
        )
        .map_err(|e| AppError::Database(e))?;
    }

    // Re-encrypt all API keys
    let api_key_ids: Vec<String> = conn
        .prepare("SELECT id FROM api_keys")
        .map_err(|e| AppError::Database(e))?
        .query_map([], |row| row.get(0))
        .map_err(|e| AppError::Database(e))?
        .filter_map(|r| r.ok())
        .collect();

    for api_key_id in &api_key_ids {
        let api_key = db::api_keys::get_api_key(conn, &current_key, api_key_id)
            .map_err(|e| AppError::Crypto(e))?;

        let enc_api_key = api_key
            .api_key
            .as_deref()
            .map(|v| crypto::encrypt_string(&new_key, v))
            .transpose()
            .map_err(|e| AppError::Crypto(e))?;
        let enc_notes = api_key
            .notes
            .as_deref()
            .map(|v| crypto::encrypt_string(&new_key, v))
            .transpose()
            .map_err(|e| AppError::Crypto(e))?;

        conn.execute(
            "UPDATE api_keys SET encrypted_api_key = ?2, encrypted_notes = ?3 WHERE id = ?1",
            rusqlite::params![api_key_id, enc_api_key, enc_notes],
        )
        .map_err(|e| AppError::Database(e))?;
    }

    // Re-encrypt all images (encrypted_notes field)
    let image_ids: Vec<String> = conn
        .prepare("SELECT id FROM images")
        .map_err(|e| AppError::Database(e))?
        .query_map([], |row| row.get(0))
        .map_err(|e| AppError::Database(e))?
        .filter_map(|r| r.ok())
        .collect();

    for image_id in &image_ids {
        let image =
            db::images::get_image(conn, &current_key, image_id).map_err(|e| AppError::Crypto(e))?;

        let enc_notes = image
            .notes
            .as_deref()
            .map(|v| crypto::encrypt_string(&new_key, v))
            .transpose()
            .map_err(|e| AppError::Crypto(e))?;

        conn.execute(
            "UPDATE images SET encrypted_notes = ?2 WHERE id = ?1",
            rusqlite::params![image_id, enc_notes],
        )
        .map_err(|e| AppError::Database(e))?;
    }

    // Update master password hash
    conn.execute(
        "UPDATE meta SET value = ?1 WHERE key = 'master_password_hash'",
        rusqlite::params![new_hash],
    )
    .map_err(|e| AppError::Database(e))?;

    // Update keychain with new key
    drop(db_lock);
    let mut keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
    keychain.lock(); // Zero old key
    keychain.unlock(new_key);

    Ok(())
}

/// Get the database file path.
#[tauri::command]
pub async fn get_db_path(state: State<'_, AppState>) -> Result<String, AppError> {
    Ok(state.db_path.to_string_lossy().to_string())
}

/// Create a backup by copying the database file to the specified path.
#[tauri::command]
/// Backup file format (v1):
/// [MAGIC: 8 bytes "PASSMAN1"]
///
/// PASSMAN1 is intentionally kept as the legacy backup format magic for
/// restore compatibility with backups created before the app rename.
/// [nonce: 12 bytes]
/// [encrypted_data: variable]
///
/// The data is encrypted with AES-256-GCM using the master key.
pub async fn create_backup(
    state: State<'_, AppState>,
    destination: String,
) -> Result<(), AppError> {
    let dest = std::path::PathBuf::from(&destination);

    // Get the encryption key
    let key = {
        let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
        keychain.get_key().ok_or(AppError::Locked)?
    };

    // Flush WAL
    {
        let db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
        if let Some(conn) = db_lock.as_ref() {
            let _ = conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
        }
    }

    // Read database file
    let db_data = std::fs::read(&state.db_path).map_err(|e| AppError::Io(e))?;

    // Encrypt with AES-256-GCM
    let blob = crate::crypto::encrypt(&key, &db_data).map_err(|e| AppError::Crypto(e))?;

    // Write backup: MAGIC + nonce + ciphertext
    let magic = b"PASSMAN1";
    let mut output = Vec::with_capacity(8 + blob.nonce.len() + blob.ciphertext.len());
    output.extend_from_slice(magic);
    output.extend_from_slice(&blob.nonce);
    output.extend_from_slice(&blob.ciphertext);

    std::fs::write(&dest, &output).map_err(|e| AppError::Io(e))?;

    Ok(())
}

/// Restore from an encrypted backup file.
#[tauri::command]
pub async fn restore_backup(state: State<'_, AppState>, source: String) -> Result<(), AppError> {
    let src = std::path::PathBuf::from(&source);
    if !src.exists() {
        return Err(AppError::NotFound("备份文件不存在".to_string()));
    }

    // Get the encryption key
    let key = {
        let keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
        keychain.get_key().ok_or(AppError::Locked)?
    };

    // Read backup file
    let data = std::fs::read(&src).map_err(|e| AppError::Io(e))?;

    // Verify magic bytes
    if data.len() < 20 || &data[..8] != b"PASSMAN1" {
        return Err(AppError::Validation("无效的备份文件格式".to_string()));
    }

    // Parse: MAGIC(8) + nonce(12) + ciphertext
    let nonce = &data[8..20];
    let ciphertext = &data[20..];

    let blob = crate::crypto::EncryptedBlob {
        nonce: nonce.to_vec(),
        ciphertext: ciphertext.to_vec(),
    };

    // Decrypt
    let db_data = crate::crypto::decrypt(&key, &blob)
        .map_err(|_| AppError::Validation("备份解密失败，密钥不正确".to_string()))?;

    // Lock and close current connection
    {
        let mut keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
        keychain.lock();
    }
    {
        let mut db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
        *db_lock = None;
    }

    // Remove current WAL/SHM
    let wal = state.db_path.with_extension("db-wal");
    let shm = state.db_path.with_extension("db-shm");
    let _ = std::fs::remove_file(&wal);
    let _ = std::fs::remove_file(&shm);

    // Write restored database
    std::fs::write(&state.db_path, &db_data).map_err(|e| AppError::Io(e))?;

    Ok(())
}

/// Reset the vault - delete the database and lock.
#[tauri::command]
pub async fn reset_vault(state: State<'_, AppState>) -> Result<(), AppError> {
    // Lock and clear keychain
    {
        let mut keychain = state.keychain.lock().map_err(|_| AppError::Locked)?;
        keychain.lock();
    }
    {
        let mut db_lock = state.db.lock().map_err(|_| AppError::Locked)?;
        *db_lock = None;
    }

    // Delete the database file
    if state.db_path.exists() {
        std::fs::remove_file(&state.db_path).map_err(|e| AppError::Io(e))?;
    }
    let wal = state.db_path.with_extension("db-wal");
    let shm = state.db_path.with_extension("db-shm");
    let _ = std::fs::remove_file(wal);
    let _ = std::fs::remove_file(shm);

    Ok(())
}
