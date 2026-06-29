use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};

use super::kdf::derive_key;

/// Hash a master password for storage (PHC string format).
/// Returns (phc_hash_string, derived_encryption_key).
pub fn hash_master_password(password: &str) -> Result<(String, [u8; 32]), String> {
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();

    // Hash for authentication (PHC format)
    let password_hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| format!("Password hashing failed: {}", e))?
        .to_string();

    // Derive encryption key (raw bytes)
    let key = derive_key(password.as_bytes(), salt.as_str().as_bytes())?;

    Ok((password_hash, key))
}

/// Verify a master password against a stored PHC hash.
/// If valid, returns the derived encryption key.
pub fn verify_master_password(password: &str, stored_hash: &str) -> Result<[u8; 32], String> {
    let parsed_hash =
        PasswordHash::new(stored_hash).map_err(|e| format!("Invalid stored hash: {}", e))?;

    // Verify password
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed_hash)
        .map_err(|_| "Invalid master password".to_string())?;

    // Extract the salt from the PHC string and derive the encryption key
    let salt = parsed_hash.salt.ok_or("No salt in stored hash")?.as_str();
    let key = derive_key(password.as_bytes(), salt.as_bytes())?;

    Ok(key)
}

/// Validate master password strength.
/// Returns true if the password meets minimum requirements:
/// - At least 12 characters
/// - Contains uppercase letter
/// - Contains lowercase letter
/// - Contains digit
/// - Contains symbol
pub fn validate_password_strength(password: &str) -> bool {
    if password.len() < 12 {
        return false;
    }

    let has_upper = password.chars().any(|c| c.is_uppercase());
    let has_lower = password.chars().any(|c| c.is_lowercase());
    let has_digit = password.chars().any(|c| c.is_ascii_digit());
    let has_symbol = password.chars().any(|c| !c.is_alphanumeric());

    has_upper && has_lower && has_digit && has_symbol
}

/// Calculate a password strength score (0-100).
pub fn password_strength_score(password: &str) -> u32 {
    if password.is_empty() {
        return 0;
    }

    let mut score = 0u32;

    // Length score (up to 30 points)
    score += (password.len() as u32).min(30);

    // Character variety (up to 40 points)
    let has_upper = password.chars().any(|c| c.is_uppercase());
    let has_lower = password.chars().any(|c| c.is_lowercase());
    let has_digit = password.chars().any(|c| c.is_ascii_digit());
    let has_symbol = password.chars().any(|c| !c.is_alphanumeric());

    if has_upper {
        score += 10;
    }
    if has_lower {
        score += 10;
    }
    if has_digit {
        score += 10;
    }
    if has_symbol {
        score += 10;
    }

    // Unique character ratio (up to 20 points)
    let unique_chars: std::collections::HashSet<char> = password.chars().collect();
    let unique_ratio = unique_chars.len() as f64 / password.len() as f64;
    score += (unique_ratio * 20.0) as u32;

    // Length bonus (up to 10 points)
    if password.len() >= 16 {
        score += 5;
    }
    if password.len() >= 20 {
        score += 5;
    }

    score.min(100)
}

/// Get a strength label from score.
pub fn strength_label(score: u32) -> &'static str {
    match score {
        0..=20 => "Very Weak",
        21..=40 => "Weak",
        41..=60 => "Fair",
        61..=80 => "Strong",
        _ => "Excellent",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_hash_and_verify() {
        let password = "MyStr0ng!Pass#2024";
        let (hash, key) = hash_master_password(password).unwrap();

        // Verify correct password
        let derived_key = verify_master_password(password, &hash).unwrap();
        assert_eq!(key, derived_key, "Key should be same on verify");
    }

    #[test]
    fn test_wrong_password_fails() {
        let password = "MyStr0ng!Pass#2024";
        let (hash, _key) = hash_master_password(password).unwrap();

        let result = verify_master_password("WrongPassword1!", &hash);
        assert!(result.is_err(), "Wrong password should fail verification");
    }

    #[test]
    fn test_password_validation() {
        assert!(!validate_password_strength("short"));
        assert!(!validate_password_strength("alllowercase1!"));
        assert!(!validate_password_strength("ALLUPPERCASE1!"));
        assert!(!validate_password_strength("NoDigitsHere!"));
        assert!(!validate_password_strength("NoSymbols1234"));
        assert!(validate_password_strength("Valid!Pass123"));
    }

    #[test]
    fn test_strength_score() {
        assert_eq!(password_strength_score(""), 0);
        assert!(password_strength_score("abc") < password_strength_score("MyStr0ng!Pass"));
        assert!(
            password_strength_score("MyStr0ng!Pass#2024ExtraLong")
                > password_strength_score("MyStr0ng!Pass")
        );
    }

    #[test]
    fn test_strength_labels() {
        assert_eq!(strength_label(0), "Very Weak");
        assert_eq!(strength_label(30), "Weak");
        assert_eq!(strength_label(50), "Fair");
        assert_eq!(strength_label(70), "Strong");
        assert_eq!(strength_label(90), "Excellent");
    }
}
