/// One download attempt. Byte counts convey progress only, never verification
/// or permission to install. Create a fresh value when retrying.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct UpdateProgress {
    downloaded: u64,
    total: Option<u64>,
}

impl UpdateProgress {
    /// Missing and zero lengths both signal indeterminate progress.
    pub fn new(total: Option<u64>) -> Self {
        Self {
            downloaded: 0,
            total: total.filter(|&bytes| bytes > 0),
        }
    }

    /// Add a chunk length, saturating at the largest representable count.
    pub fn advance(&mut self, bytes: u64) {
        self.downloaded = self.downloaded.saturating_add(bytes);
    }

    pub fn downloaded(&self) -> u64 {
        self.downloaded
    }

    pub fn total(&self) -> Option<u64> {
        self.total
    }

    /// Rounded down and capped at 100, even if a server underreported the total.
    pub fn percentage(&self) -> Option<u8> {
        let total = u128::from(self.total?);
        Some((u128::from(self.downloaded) * 100 / total).min(100) as u8)
    }
}
