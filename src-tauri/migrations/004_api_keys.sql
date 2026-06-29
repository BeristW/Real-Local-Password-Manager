-- API Keys table for storing API credentials
-- Sensitive fields (api_key, notes) are encrypted with AES-256-GCM

CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    encrypted_api_key TEXT,
    base_url TEXT,
    organization TEXT,
    encrypted_notes TEXT,
    folder_id TEXT,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
);

-- Junction table for API key - tag many-to-many relationship
CREATE TABLE IF NOT EXISTS api_key_tags (
    api_key_id TEXT NOT NULL,
    tag_id TEXT NOT NULL,
    PRIMARY KEY (api_key_id, tag_id),
    FOREIGN KEY (api_key_id) REFERENCES api_keys(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_api_keys_folder ON api_keys(folder_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_favorite ON api_keys(is_favorite);
CREATE INDEX IF NOT EXISTS idx_api_keys_pinned ON api_keys(is_pinned);
CREATE INDEX IF NOT EXISTS idx_api_keys_deleted ON api_keys(deleted_at);
CREATE INDEX IF NOT EXISTS idx_api_keys_title ON api_keys(title);
CREATE INDEX IF NOT EXISTS idx_api_key_tags_key ON api_key_tags(api_key_id);
CREATE INDEX IF NOT EXISTS idx_api_key_tags_tag ON api_key_tags(tag_id);
