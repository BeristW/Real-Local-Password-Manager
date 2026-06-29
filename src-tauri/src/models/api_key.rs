use serde::{Deserialize, Serialize};

/// Full API key entry with decrypted fields (for detail view).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiKey {
    pub id: String,
    pub title: String,
    pub api_key: Option<String>,
    pub base_url: Option<String>,
    pub organization: Option<String>,
    pub notes: Option<String>,
    pub folder_id: Option<String>,
    pub is_favorite: bool,
    pub is_pinned: bool,
    pub expires_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub tags: Vec<String>,
}

/// Lightweight API key for list view (no decrypted sensitive fields).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiKeyListItem {
    pub id: String,
    pub title: String,
    pub organization: Option<String>,
    pub folder_id: Option<String>,
    pub is_favorite: bool,
    pub is_pinned: bool,
    pub created_at: String,
    pub updated_at: String,
    pub expires_at: Option<String>,
    pub tags: Vec<String>,
}

/// Input for creating a new API key.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateApiKeyInput {
    pub title: String,
    pub api_key: Option<String>,
    pub base_url: Option<String>,
    pub organization: Option<String>,
    pub notes: Option<String>,
    pub folder_id: Option<String>,
    pub expires_at: Option<String>,
}

/// Input for updating an API key.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateApiKeyInput {
    pub title: Option<String>,
    pub api_key: Option<String>,
    pub base_url: Option<String>,
    pub organization: Option<String>,
    pub notes: Option<String>,
    pub folder_id: Option<String>,
    pub is_favorite: Option<bool>,
    pub is_pinned: Option<bool>,
    pub expires_at: Option<String>,
}
