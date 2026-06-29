-- Secure notes table for storing encrypted text notes

CREATE TABLE IF NOT EXISTS secure_notes (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'personal',
    encrypted_content TEXT,
    folder_id TEXT,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS secure_note_tags (
    note_id TEXT NOT NULL,
    tag_id TEXT NOT NULL,
    PRIMARY KEY (note_id, tag_id),
    FOREIGN KEY (note_id) REFERENCES secure_notes(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_secure_notes_folder ON secure_notes(folder_id);
CREATE INDEX IF NOT EXISTS idx_secure_notes_category ON secure_notes(category);
CREATE INDEX IF NOT EXISTS idx_secure_notes_deleted ON secure_notes(deleted_at);
CREATE INDEX IF NOT EXISTS idx_secure_notes_title ON secure_notes(title);
