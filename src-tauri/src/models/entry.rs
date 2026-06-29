use serde::{Deserialize, Serialize};

/// Full password entry with decrypted fields (for detail view).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PasswordEntry {
    pub id: String,
    pub title: String,
    pub username: Option<String>,
    pub password: Option<String>,
    pub url: Option<String>,
    pub notes: Option<String>,
    pub category: String,
    pub folder_id: Option<String>,
    pub is_favorite: bool,
    pub is_pinned: bool,
    pub strength_score: u32,
    pub access_count: u32,
    pub created_at: String,
    pub updated_at: String,
    pub last_accessed_at: Option<String>,
    pub expires_at: Option<String>,
    pub tags: Vec<String>, // tag IDs
    pub totp_secret: Option<String>,
}

/// Lightweight entry for list view (no decrypted sensitive fields).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EntryListItem {
    pub id: String,
    pub title: String,
    pub category: String,
    pub folder_id: Option<String>,
    pub is_favorite: bool,
    pub is_pinned: bool,
    pub strength_score: u32,
    pub access_count: u32,
    pub created_at: String,
    pub updated_at: String,
    pub expires_at: Option<String>,
    pub tags: Vec<String>,
}

/// Input for creating a new entry.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateEntryInput {
    pub title: String,
    pub username: Option<String>,
    pub password: Option<String>,
    pub url: Option<String>,
    pub notes: Option<String>,
    pub category: Option<String>,
    pub folder_id: Option<String>,
    pub expires_at: Option<String>,
    pub totp_secret: Option<String>,
}

/// Input for updating an entry.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateEntryInput {
    pub title: Option<String>,
    pub username: Option<String>,
    pub password: Option<String>,
    pub url: Option<String>,
    pub notes: Option<String>,
    pub category: Option<String>,
    pub folder_id: Option<String>,
    pub is_favorite: Option<bool>,
    pub is_pinned: Option<bool>,
    pub expires_at: Option<String>,
    pub totp_secret: Option<String>,
}
