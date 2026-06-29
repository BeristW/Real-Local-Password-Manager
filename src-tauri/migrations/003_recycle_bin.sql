-- Add recycle bin support
ALTER TABLE entries ADD COLUMN deleted_at TEXT DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_entries_deleted ON entries(deleted_at);
