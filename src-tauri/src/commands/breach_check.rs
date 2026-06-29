use sha1::Digest;

/// Check if a password has been found in known data breaches using the k-Anonymity model.
/// Returns the number of times the password has been seen (0 = safe).
#[tauri::command]
pub async fn check_password_breach(password: String) -> Result<u32, String> {
    if password.is_empty() {
        return Ok(0);
    }

    // 1. SHA-1 hash the password
    let mut hasher = sha1::Sha1::new();
    hasher.update(password.as_bytes());
    let hash_bytes = hasher.finalize();
    let hash_hex = hex::encode(hash_bytes).to_uppercase();

    // 2. Take first 5 chars as prefix
    let prefix = &hash_hex[..5];
    let suffix = &hash_hex[5..];

    // 3. GET https://api.pwnedpasswords.com/range/{prefix}
    let url = format!("https://api.pwnedpasswords.com/range/{}", prefix);
    let resp = reqwest::get(&url)
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("API returned status {}", resp.status()));
    }

    let body = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read response: {}", e))?;

    // 4. Search response for full hash suffix
    for line in body.lines() {
        let parts: Vec<&str> = line.trim().split(':').collect();
        if parts.len() == 2 && parts[0] == suffix {
            let count: u32 = parts[1]
                .parse()
                .map_err(|_| "Failed to parse count".to_string())?;
            return Ok(count);
        }
    }

    // 5. Not found = safe
    Ok(0)
}
