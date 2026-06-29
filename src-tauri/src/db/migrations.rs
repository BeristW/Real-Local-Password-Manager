use rusqlite::Connection;

/// Run all database migrations in order.
/// Uses a schema_version table to track applied migrations.
pub fn run_migrations(conn: &Connection) -> Result<(), String> {
    // Create schema_version table if it doesn't exist
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_version (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )
    .map_err(|e| format!("Failed to create schema_version table: {}", e))?;

    let current_version: i32 = conn
        .query_row(
            "SELECT COALESCE(MAX(version), 0) FROM schema_version",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to get schema version: {}", e))?;

    let migrations = get_migrations();

    for (version, sql) in migrations {
        if version > current_version {
            conn.execute_batch(sql)
                .map_err(|e| format!("Migration {} failed: {}", version, e))?;
            conn.execute(
                "INSERT INTO schema_version (version) VALUES (?1)",
                [version],
            )
            .map_err(|e| format!("Failed to record migration {}: {}", version, e))?;
        }
    }

    Ok(())
}

fn get_migrations() -> Vec<(i32, &'static str)> {
    vec![
        (1, include_str!("../../migrations/001_initial_schema.sql")),
        (2, include_str!("../../migrations/002_add_tags_tables.sql")),
        (3, include_str!("../../migrations/003_recycle_bin.sql")),
        (4, include_str!("../../migrations/004_api_keys.sql")),
        (5, include_str!("../../migrations/005_images.sql")),
        (6, include_str!("../../migrations/006_secure_notes.sql")),
        (7, include_str!("../../migrations/007_totp.sql")),
    ]
}
