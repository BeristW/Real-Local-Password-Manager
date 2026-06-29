use rusqlite::Connection;
use std::path::Path;

/// Open a database connection.
///
/// Encryption is handled at the application level (AES-256-GCM field encryption)
/// rather than database level (SQLCipher). This avoids the OpenSSL dependency
/// while still providing strong encryption for all sensitive data.
///
/// The encryption_key parameter is kept for API compatibility but not used
/// for database-level encryption.
pub fn open_database(path: &Path, _encryption_key: &[u8; 32]) -> Result<Connection, String> {
    let conn = Connection::open(path).map_err(|e| format!("Failed to open database: {}", e))?;

    // Enable foreign keys
    conn.execute_batch("PRAGMA foreign_keys = ON;")
        .map_err(|e| format!("Failed to enable foreign keys: {}", e))?;

    // Enable WAL mode for better concurrent read performance
    conn.execute_batch("PRAGMA journal_mode = WAL;")
        .map_err(|e| format!("Failed to set journal mode: {}", e))?;

    Ok(conn)
}

/// Create a new database (for first-time setup).
pub fn create_database(path: &Path, _encryption_key: &[u8; 32]) -> Result<Connection, String> {
    // Remove existing file if present (fresh start)
    if path.exists() {
        std::fs::remove_file(path).map_err(|e| format!("Failed to remove old database: {}", e))?;
        // Also remove WAL/SHM files if they exist
        let wal_path = path.with_extension("db-wal");
        let shm_path = path.with_extension("db-shm");
        let _ = std::fs::remove_file(wal_path);
        let _ = std::fs::remove_file(shm_path);
    }

    open_database(path, _encryption_key)
}
