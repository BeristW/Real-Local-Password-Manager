use serde::{Deserialize, Serialize};

/// Full secure note with decrypted content (for detail view).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecureNote {
    pub id: String,
    pub title: String,
    pub category: String,
    pub content: Option<String>,
    pub folder_id: Option<String>,
    pub is_favorite: bool,
    pub is_pinned: bool,
    pub created_at: String,
    pub updated_at: String,
    pub tags: Vec<String>,
}

/// Lightweight note for list view (no decrypted content).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecureNoteListItem {
    pub id: String,
    pub title: String,
    pub category: String,
    pub folder_id: Option<String>,
    pub is_favorite: bool,
    pub is_pinned: bool,
    pub created_at: String,
    pub updated_at: String,
    pub tags: Vec<String>,
}

/// Input for creating a new secure note.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateSecureNoteInput {
    pub title: String,
    pub category: Option<String>,
    pub content: Option<String>,
    pub folder_id: Option<String>,
}

/// Input for updating a secure note.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateSecureNoteInput {
    pub title: Option<String>,
    pub category: Option<String>,
    pub content: Option<String>,
    pub folder_id: Option<String>,
    pub is_favorite: Option<bool>,
    pub is_pinned: Option<bool>,
}
