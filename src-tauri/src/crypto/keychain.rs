use zeroize::{Zeroize, Zeroizing};

/// In-memory key store that holds the derived encryption key
/// only while the vault is unlocked. Key material is automatically
/// zeroed when locked or when the Keychain is dropped.
pub struct Keychain {
    key: Option<Zeroizing<[u8; 32]>>,
}

impl Keychain {
    pub fn new() -> Self {
        Self { key: None }
    }

    /// Store the encryption key (vault is now unlocked).
    pub fn unlock(&mut self, key: [u8; 32]) {
        self.key = Some(Zeroizing::new(key));
    }

    /// Get the current encryption key. Returns None if locked.
    ///
    /// # Security Note
    /// This returns a stack copy of the key that is NOT protected by Zeroize.
    /// Callers should use the key promptly and avoid storing the copy.
    /// The original key in the Keychain remains Zeroize-protected.
    pub fn get_key(&self) -> Option<[u8; 32]> {
        self.key.as_ref().map(|k| **k)
    }

    /// Check if the vault is currently unlocked.
    pub fn is_unlocked(&self) -> bool {
        self.key.is_some()
    }

    /// Lock the vault by zeroing and clearing the key.
    pub fn lock(&mut self) {
        if let Some(ref mut key) = self.key {
            key.zeroize();
        }
        self.key = None;
    }
}

impl Drop for Keychain {
    fn drop(&mut self) {
        self.lock();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_unlock_lock_cycle() {
        let mut keychain = Keychain::new();
        assert!(!keychain.is_unlocked());
        assert!(keychain.get_key().is_none());

        let key = [0x42u8; 32];
        keychain.unlock(key);
        assert!(keychain.is_unlocked());
        assert_eq!(keychain.get_key(), Some(key));

        keychain.lock();
        assert!(!keychain.is_unlocked());
        assert!(keychain.get_key().is_none());
    }

    #[test]
    fn test_lock_zeros_key() {
        let mut keychain = Keychain::new();
        let key = [0xABu8; 32];
        keychain.unlock(key);

        keychain.lock();

        // After lock, the key should be zeroed and None
        assert!(keychain.get_key().is_none());
        // The original memory should have been zeroed before being freed
        // (we can't directly verify this after the Option is set to None,
        // but zeroize's contract guarantees it)
    }

    #[test]
    fn test_re_unlock() {
        let mut keychain = Keychain::new();

        keychain.unlock([0x01u8; 32]);
        assert_eq!(keychain.get_key(), Some([0x01u8; 32]));

        keychain.lock();
        assert!(keychain.get_key().is_none());

        keychain.unlock([0x02u8; 32]);
        assert_eq!(keychain.get_key(), Some([0x02u8; 32]));
    }
}
