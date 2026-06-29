use argon2::{
    password_hash::{rand_core::OsRng, SaltString},
    Algorithm, Argon2, Params, Version,
};

/// Derives a 256-bit encryption key from a master password and salt using Argon2id.
///
/// Parameters:
/// - Memory cost: 65536 KiB (64 MB)
/// - Time cost: 3 iterations
/// - Parallelism: 4 threads
/// - Output: 32 bytes (256-bit key)
///
/// These parameters are tuned to take ~500ms on a modern CPU,
/// providing strong protection against brute-force attacks.
pub fn derive_key(password: &[u8], salt: &[u8]) -> Result<[u8; 32], String> {
    let params =
        Params::new(65536, 3, 4, None).map_err(|e| format!("Invalid Argon2 params: {}", e))?;
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);

    let mut key = [0u8; 32];
    argon2
        .hash_password_into(password, salt, &mut key)
        .map_err(|e| format!("Key derivation failed: {}", e))?;

    Ok(key)
}

/// Generate a random 32-byte salt for key derivation.
pub fn generate_salt() -> SaltString {
    SaltString::generate(&mut OsRng)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_derive_key_deterministic() {
        let password = b"test_password_123";
        let salt = b"test_salt_16bytes!!"; // at least 8 bytes

        let key1 = derive_key(password, salt).unwrap();
        let key2 = derive_key(password, salt).unwrap();
        assert_eq!(key1, key2, "Same input should produce same key");
    }

    #[test]
    fn test_derive_key_different_passwords() {
        let salt = b"test_salt_16bytes!!";
        let key1 = derive_key(b"password_one_123!", salt).unwrap();
        let key2 = derive_key(b"password_two_123!", salt).unwrap();
        assert_ne!(
            key1, key2,
            "Different passwords should produce different keys"
        );
    }

    #[test]
    fn test_derive_key_different_salts() {
        let password = b"test_password_123";
        let key1 = derive_key(password, b"salt_one_16bytes!").unwrap();
        let key2 = derive_key(password, b"salt_two_16bytes!").unwrap();
        assert_ne!(key1, key2, "Different salts should produce different keys");
    }

    #[test]
    fn test_key_length() {
        let key = derive_key(b"test", b"test_salt_16bytes!").unwrap();
        assert_eq!(key.len(), 32, "Key should be 32 bytes (256 bits)");
    }
}
