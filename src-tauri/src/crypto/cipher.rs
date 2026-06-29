use aes_gcm::{
    aead::{Aead, KeyInit, OsRng},
    Aes256Gcm, Nonce,
};
use rand::RngCore;
use serde::{Deserialize, Serialize};

/// An encrypted blob containing the nonce and ciphertext.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EncryptedBlob {
    pub nonce: Vec<u8>,
    pub ciphertext: Vec<u8>,
}

impl EncryptedBlob {
    /// Encode to base64 for storage/transport.
    pub fn to_base64(&self) -> String {
        let combined: Vec<u8> = self
            .nonce
            .iter()
            .chain(self.ciphertext.iter())
            .copied()
            .collect();
        base64::Engine::encode(&base64::engine::general_purpose::STANDARD, &combined)
    }

    /// Decode from base64.
    pub fn from_base64(s: &str) -> Result<Self, String> {
        let combined = base64::Engine::decode(&base64::engine::general_purpose::STANDARD, s)
            .map_err(|e| format!("Base64 decode error: {}", e))?;

        if combined.len() < 12 {
            return Err("Encrypted data too short".to_string());
        }

        Ok(Self {
            nonce: combined[..12].to_vec(),
            ciphertext: combined[12..].to_vec(),
        })
    }
}

/// Encrypt plaintext using AES-256-GCM.
///
/// A fresh 12-byte random nonce is generated for each encryption.
/// Returns an EncryptedBlob containing the nonce and ciphertext
/// (which includes the 16-byte GCM authentication tag).
pub fn encrypt(key: &[u8; 32], plaintext: &[u8]) -> Result<EncryptedBlob, String> {
    let cipher =
        Aes256Gcm::new_from_slice(key).map_err(|e| format!("Failed to create cipher: {}", e))?;

    // Generate a random 12-byte nonce
    let mut nonce_bytes = [0u8; 12];
    OsRng.fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);

    let ciphertext = cipher
        .encrypt(nonce, plaintext)
        .map_err(|e| format!("Encryption failed: {}", e))?;

    Ok(EncryptedBlob {
        nonce: nonce_bytes.to_vec(),
        ciphertext,
    })
}

/// Decrypt an encrypted blob using AES-256-GCM.
///
/// Verifies the GCM authentication tag. Returns an error if the key
/// is wrong or the data has been tampered with.
pub fn decrypt(key: &[u8; 32], blob: &EncryptedBlob) -> Result<Vec<u8>, String> {
    let cipher =
        Aes256Gcm::new_from_slice(key).map_err(|e| format!("Failed to create cipher: {}", e))?;

    let nonce = Nonce::from_slice(&blob.nonce);

    cipher
        .decrypt(nonce, blob.ciphertext.as_ref())
        .map_err(|e| format!("Decryption failed (wrong key or tampered data): {}", e))
}

/// Convenience: encrypt a string and return base64.
pub fn encrypt_string(key: &[u8; 32], plaintext: &str) -> Result<String, String> {
    let blob = encrypt(key, plaintext.as_bytes())?;
    Ok(blob.to_base64())
}

/// Convenience: decrypt a base64-encoded blob to string.
pub fn decrypt_string(key: &[u8; 32], encoded: &str) -> Result<String, String> {
    let blob = EncryptedBlob::from_base64(encoded)?;
    let plaintext = decrypt(key, &blob)?;
    String::from_utf8(plaintext).map_err(|e| format!("Invalid UTF-8: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_key() -> [u8; 32] {
        [0x42u8; 32] // Fixed key for testing
    }

    #[test]
    fn test_encrypt_decrypt_roundtrip() {
        let key = test_key();
        let plaintext = b"Hello, Real Local Password Manager!";

        let blob = encrypt(&key, plaintext).unwrap();
        let decrypted = decrypt(&key, &blob).unwrap();

        assert_eq!(plaintext.to_vec(), decrypted);
    }

    #[test]
    fn test_encrypt_string_roundtrip() {
        let key = test_key();
        let plaintext = "my_secret_password_123!@#";

        let encoded = encrypt_string(&key, plaintext).unwrap();
        let decrypted = decrypt_string(&key, &encoded).unwrap();

        assert_eq!(plaintext, decrypted);
    }

    #[test]
    fn test_wrong_key_fails() {
        let key1 = test_key();
        let mut key2 = test_key();
        key2[0] = 0xFF; // Different key

        let blob = encrypt(&key1, b"secret").unwrap();
        let result = decrypt(&key2, &blob);

        assert!(result.is_err(), "Wrong key should fail decryption");
    }

    #[test]
    fn test_tampered_data_fails() {
        let key = test_key();
        let mut blob = encrypt(&key, b"secret").unwrap();

        // Tamper with ciphertext
        if !blob.ciphertext.is_empty() {
            blob.ciphertext[0] ^= 0xFF;
        }

        let result = decrypt(&key, &blob);
        assert!(result.is_err(), "Tampered data should fail decryption");
    }

    #[test]
    fn test_unique_nonces() {
        let key = test_key();
        let blob1 = encrypt(&key, b"same data").unwrap();
        let blob2 = encrypt(&key, b"same data").unwrap();

        assert_ne!(
            blob1.nonce, blob2.nonce,
            "Each encryption should use a unique nonce"
        );
    }

    #[test]
    fn test_empty_plaintext() {
        let key = test_key();
        let blob = encrypt(&key, b"").unwrap();
        let decrypted = decrypt(&key, &blob).unwrap();
        assert!(decrypted.is_empty());
    }

    #[test]
    fn test_base64_roundtrip() {
        let key = test_key();
        let blob = encrypt(&key, b"test data for base64").unwrap();
        let encoded = blob.to_base64();
        let decoded = EncryptedBlob::from_base64(&encoded).unwrap();

        assert_eq!(blob.nonce, decoded.nonce);
        assert_eq!(blob.ciphertext, decoded.ciphertext);
    }
}
