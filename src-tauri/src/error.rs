use serde::Serialize;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Vault is locked")]
    Locked,
    #[error("Invalid master password")]
    InvalidPassword,
    #[error("Master password not set")]
    NotSetup,
    #[error("Passwords do not match")]
    PasswordMismatch,
    #[error(
        "Password too weak: minimum 12 characters with uppercase, lowercase, digit, and symbol"
    )]
    PasswordTooWeak,
    #[error("Database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("Encryption error: {0}")]
    Crypto(String),
    #[error("Not found: {0}")]
    NotFound(String),
    #[error("Validation error: {0}")]
    Validation(String),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("{0}")]
    Other(String),
}

impl From<String> for AppError {
    fn from(s: String) -> Self {
        AppError::Other(s)
    }
}

// Tauri requires errors to implement Serialize
impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}
