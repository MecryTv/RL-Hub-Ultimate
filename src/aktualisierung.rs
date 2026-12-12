//! Holt ein neues Release von GitHub und tauscht die EXE aus.

use crate::laden::{self, Fehler};
use semver::Version;
use serde_json::Value;

const ADRESSE: &str = "https://api.github.com/repos/MecryTv/RL-Hub-Ultimate/releases/latest";
const ANHANG: &str = "RL-Hub-Ultimate-Setup.exe";

#[derive(Debug, PartialEq)]
pub struct Release {
    pub version: String,
    pub url: String,
    pub groesse: u64,
    pub sha256: String,
}

pub fn neuer(a: &str, als: &str) -> bool {
    match (Version::parse(a), Version::parse(als)) {
        (Ok(a), Ok(b)) => a > b,
        _ => false,
    }
}

/// Nur Releases mit unserem Setup und einer Prüfsumme von GitHub.
fn release_aus(json: &Value) -> Option<Release> {
    let anhang = json["assets"].as_array()?.iter().find(|a| a["name"] == ANHANG)?;
    let url = anhang["browser_download_url"].as_str()?;
    if !url.starts_with("https://github.com/MecryTv/RL-Hub-Ultimate/releases/download/") {
        return None;
    }
    Some(Release {
        version: json["tag_name"].as_str()?.trim_start_matches('v').to_owned(),
        url: url.to_owned(),
        groesse: anhang["size"].as_u64()?,
        sha256: anhang["digest"].as_str()?.strip_prefix("sha256:")?.to_owned(),
    })
}

/// `None`: Es gibt nichts Neueres.
pub fn neuestes() -> Result<Option<Release>, Fehler> {
    let verbindung = |e: ureq::Error| Fehler::Verbindung(e.to_string());
    let text = laden::agent()
        .get(ADRESSE)
        .header("Accept", "application/vnd.github+json")
        .call()
        .map_err(verbindung)?
        .body_mut()
        .read_to_string()
        .map_err(verbindung)?;
    let json = serde_json::from_str(&text).map_err(|e| Fehler::Verbindung(e.to_string()))?;
    Ok(release_aus(&json).filter(|r| neuer(&r.version, env!("CARGO_PKG_VERSION"))))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn versionen_vergleichen() {
        assert!(neuer("0.2.0", "0.1.9"));
        assert!(neuer("0.2.0-beta.39", "0.2.0-beta.38"));
        assert!(neuer("0.2.0-beta.100", "0.2.0-beta.38"));
        assert!(neuer("0.2.0", "0.2.0-beta.38"));
        assert!(!neuer("0.1.0", "0.1.0"));
        assert!(!neuer("Unsinn", "0.1.0"));
    }

    #[test]
    fn release_lesen() {
        let anhang = |name: &str, url: &str, digest: Value| json!({ "name": name, "browser_download_url": url, "size": 5, "digest": digest });
        let gut = "https://github.com/MecryTv/RL-Hub-Ultimate/releases/download/v0.2.0/RL-Hub-Ultimate-Setup.exe";
        let release = |a: Value| release_aus(&json!({ "tag_name": "v0.2.0", "assets": [anhang("notes.txt", gut, json!("sha256:b")), a] }));
        assert_eq!(
            release(anhang(ANHANG, gut, json!("sha256:abc"))),
            Some(Release { version: "0.2.0".into(), url: gut.into(), groesse: 5, sha256: "abc".into() })
        );
        assert_eq!(release(anhang(ANHANG, gut, Value::Null)), None, "ohne Prüfsumme kein Update");
        assert_eq!(release(anhang(ANHANG, "https://example.com/RL-Hub-Ultimate-Setup.exe", json!("sha256:abc"))), None);
        assert_eq!(release_aus(&json!({ "tag_name": "v0.2.0", "assets": [] })), None);
    }
}
