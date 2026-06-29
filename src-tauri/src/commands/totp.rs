use tauri::State;

use crate::db;
use crate::AppState;

/// Generate a TOTP code for an entry.
/// Returns (6-digit code, remaining seconds).
#[tauri::command]
pub async fn generate_totp_code(
    state: State<'_, AppState>,
    entry_id: String,
) -> Result<(String, u32), String> {
    let db_lock = state.db.lock().map_err(|_| "Vault is locked".to_string())?;
    let conn = db_lock.as_ref().ok_or("Vault is locked".to_string())?;
    let keychain = state
        .keychain
        .lock()
        .map_err(|_| "Vault is locked".to_string())?;
    let key = keychain.get_key().ok_or("Vault is locked".to_string())?;

    // Get the entry to retrieve the TOTP secret
    let entry = db::entries::get_entry(conn, &key, &entry_id)?;
    let secret = entry
        .totp_secret
        .ok_or_else(|| "No TOTP secret configured".to_string())?;

    if secret.is_empty() {
        return Err("TOTP secret is empty".to_string());
    }

    // Decode the base32 secret
    let secret_bytes = decode_base32(&secret)?;

    // Get current time
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| format!("Time error: {}", e))?;
    let secs = now.as_secs();
    let remaining = 30 - (secs % 30) as u32;

    // Generate TOTP code using totp-lite
    let code = totp_lite::totp_custom::<totp_lite::Sha1>(30, 6, &secret_bytes, secs);

    Ok((code, remaining))
}

/// Simple base32 decoder (RFC 4648)
fn decode_base32(input: &str) -> Result<Vec<u8>, String> {
    let input = input
        .to_uppercase()
        .replace(' ', "")
        .replace('-', "")
        .replace('=', "");

    let alphabet = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let mut bits = 0u64;
    let mut bit_count = 0u32;
    let mut output = Vec::new();

    for ch in input.bytes() {
        let val = alphabet
            .iter()
            .position(|&c| c == ch)
            .ok_or_else(|| format!("Invalid base32 character: {}", ch as char))?
            as u64;

        bits = (bits << 5) | val;
        bit_count += 5;

        if bit_count >= 8 {
            bit_count -= 8;
            output.push((bits >> bit_count) as u8);
            bits &= (1 << bit_count) - 1;
        }
    }

    Ok(output)
}
