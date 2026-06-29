use serde::{Deserialize, Serialize};

/// Full image asset with all fields.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImageAsset {
    pub id: String,
    pub title: String,
    pub category: String,
    pub file_name: String,
    pub file_path: String,
    pub thumbnail_data: Option<String>,
    pub file_size: i64,
    pub mime_type: Option<String>,
    pub notes: Option<String>,
    pub folder_id: Option<String>,
    pub is_favorite: bool,
    pub created_at: String,
    pub updated_at: String,
    pub tags: Vec<String>,
}

/// Lightweight image for list view.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImageAssetListItem {
    pub id: String,
    pub title: String,
    pub category: String,
    pub file_name: String,
    pub thumbnail_data: Option<String>,
    pub file_size: i64,
    pub folder_id: Option<String>,
    pub is_favorite: bool,
    pub created_at: String,
    pub updated_at: String,
    pub tags: Vec<String>,
}

/// Input for creating a new image entry.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateImageInput {
    pub title: String,
    pub category: Option<String>,
    pub source_path: String,
    pub notes: Option<String>,
    pub folder_id: Option<String>,
}

/// Input for updating an image entry.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateImageInput {
    pub title: Option<String>,
    pub category: Option<String>,
    pub notes: Option<String>,
    pub folder_id: Option<String>,
    pub is_favorite: Option<bool>,
}
