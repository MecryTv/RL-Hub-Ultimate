//! Fremde Programme, die dazugehören. Sie kommen immer von der offiziellen Seite und werden nur mit passender Prüfsumme ausgeführt.

pub struct Datei {
    pub name: &'static str,
    pub url: &'static str,
    pub groesse: u64,
    pub sha256: &'static str,
}

/// Muss zu `addon/hub-version.json` passen, das prüft ein Test.
pub const HUB_VERSION: &str = "0.2.0-beta.38";
pub const HUB: Datei = Datei {
    name: "RLCareerHub-Setup-0.2.0-beta.38.exe",
    url: "https://github.com/Elekid123/RLCareerHub-releases/releases/download/v0.2.0-beta.38/RLCareerHub-Setup-0.2.0-beta.38.exe",
    groesse: 277_666_821,
    sha256: "511e01fd8b99819c1b1854d44f86b61e3bd6a21c3dc1a2a46e62d2e8f99bbf97",
};
pub const BAKKESMOD: Datei = Datei {
    name: "BakkesModSetup.exe",
    url: "https://github.com/bakkesmodorg/BakkesModInjectorCpp/releases/download/2.0.78/BakkesModSetup.exe",
    groesse: 10_929_141,
    sha256: "a6a23305adaa26a606d5325be34185d7c5bf74ba84e01da17910c39c3d997783",
};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn getestete_hub_version_steht_ueberall_gleich() {
        assert!(include_str!("../addon/hub-version.json").contains(&format!("\"{HUB_VERSION}\"")));
        assert!(HUB.url.ends_with(HUB.name) && HUB.name.contains(HUB_VERSION));
        assert!(BAKKESMOD.url.ends_with(BAKKESMOD.name));
        assert!([HUB, BAKKESMOD].iter().all(|d| d.sha256.len() == 64 && d.url.starts_with("https://github.com/")));
    }
}
