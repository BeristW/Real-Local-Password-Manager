use rand::rngs::OsRng;
use rand::Rng;
use serde::Deserialize;
use tauri::State;

use crate::error::AppError;
use crate::AppState;

#[derive(Debug, Deserialize)]
pub struct GeneratorOptions {
    pub length: u32,
    pub uppercase: bool,
    pub lowercase: bool,
    pub digits: bool,
    pub symbols: bool,
    pub exclude_ambiguous: bool,
}

const UPPERCASE: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWERCASE: &[u8] = b"abcdefghijklmnopqrstuvwxyz";
const DIGITS: &[u8] = b"0123456789";
const SYMBOLS: &[u8] = b"!@#$%^&*()_+-=[]{}|;:,.<>?";
const AMBIGUOUS: &[u8] = b"0O1lI|";

/// Generate a cryptographically random password.
#[tauri::command]
pub async fn generate_password(
    _state: State<'_, AppState>,
    options: GeneratorOptions,
) -> Result<String, AppError> {
    let length = options.length.clamp(4, 128) as usize;

    // Build character pool
    let mut pool: Vec<u8> = Vec::new();

    if options.uppercase {
        pool.extend_from_slice(UPPERCASE);
    }
    if options.lowercase {
        pool.extend_from_slice(LOWERCASE);
    }
    if options.digits {
        pool.extend_from_slice(DIGITS);
    }
    if options.symbols {
        pool.extend_from_slice(SYMBOLS);
    }

    if pool.is_empty() {
        return Err(AppError::Validation(
            "At least one character type must be enabled".to_string(),
        ));
    }

    // Remove ambiguous characters if requested
    if options.exclude_ambiguous {
        pool.retain(|c| !AMBIGUOUS.contains(c));
    }

    if pool.is_empty() {
        return Err(AppError::Validation(
            "Character pool is empty after removing ambiguous characters".to_string(),
        ));
    }

    // Generate password using OsRng (cryptographically secure)
    let mut rng = OsRng;
    let password: String = (0..length)
        .map(|_| {
            let idx = rng.gen_range(0..pool.len());
            pool[idx] as char
        })
        .collect();

    // Ensure at least one character from each enabled set
    let mut chars: Vec<char> = password.chars().collect();
    let mut required: Vec<&[u8]> = Vec::new();

    if options.uppercase {
        required.push(UPPERCASE);
    }
    if options.lowercase {
        required.push(LOWERCASE);
    }
    if options.digits {
        required.push(DIGITS);
    }
    if options.symbols {
        required.push(SYMBOLS);
    }

    // Place one character from each required set at random positions
    for (i, charset) in required.iter().enumerate() {
        if i < chars.len() {
            let pos = rng.gen_range(0..chars.len());
            let filtered: Vec<u8> = if options.exclude_ambiguous {
                charset
                    .iter()
                    .filter(|c| !AMBIGUOUS.contains(c))
                    .copied()
                    .collect()
            } else {
                charset.to_vec()
            };
            if !filtered.is_empty() {
                let idx = rng.gen_range(0..filtered.len());
                chars[pos] = filtered[idx] as char;
            }
        }
    }

    Ok(chars.into_iter().collect())
}
