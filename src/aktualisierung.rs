//! Liest Releases von GitHub: unser eigenes und, wenn die getestete Version verschwunden ist, das neueste des Hubs.

use crate::laden::{self, Fehler};
use semver::Version;
use serde_json::Value;

const WIR: &str = "MecryTv/RL-Hub-Ultimate";
const HUB: &str = "Elekid123/RLCareerHub-releases";

fn ist_unser_setup(name: &str) -> bool {
    name == "RL-Hub-Ultimate-Setup.exe"
}

fn ist_hub_setup(name: &str) -> bool {
    name.starts_with("RLCareerHub-Setup-") && name.ends_with(".exe")
}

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

/// Nur Releases mit dem gesuchten Setup und einer Prüfsumme von GitHub.
fn release_aus(json: &Value, repo: &str, passt: fn(&str) -> bool) -> Option<Release> {
    let anhang = json["assets"].as_array()?.iter().find(|a| a["name"].as_str().is_some_and(passt))?;
    let url = anhang["browser_download_url"].as_str()?;
    if !url.starts_with(&format!("https://github.com/{repo}/releases/download/")) {
        return None;
    }
    Some(Release {
        version: json["tag_name"].as_str()?.trim_start_matches('v').to_owned(),
        url: url.to_owned(),
        groesse: anhang["size"].as_u64()?,
        sha256: anhang["digest"].as_str()?.strip_prefix("sha256:")?.to_owned(),
    })
}

fn abfragen(repo: &str, passt: fn(&str) -> bool) -> Result<Option<Release>, Fehler> {
    let verbindung = |e: ureq::Error| Fehler::Verbindung(e.to_string());
    let text = laden::agent()
        .get(format!("https://api.github.com/repos/{repo}/releases/latest"))
        .header("Accept", "application/vnd.github+json")
        .call()
        .map_err(verbindung)?
        .body_mut()
        .read_to_string()
        .map_err(verbindung)?;
    let json = serde_json::from_str(&text).map_err(|e| Fehler::Verbindung(e.to_string()))?;
    Ok(release_aus(&json, repo, passt))
}

/// `None`: Es gibt nichts Neueres.
pub fn neuestes() -> Result<Option<Release>, Fehler> {
    Ok(abfragen(WIR, ist_unser_setup)?.filter(|r| neuer(&r.version, env!("CARGO_PKG_VERSION"))))
}

pub fn neuester_hub() -> Result<Release, Fehler> {
    abfragen(HUB, ist_hub_setup)?.ok_or(Fehler::Fehlt)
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
        const ANHANG: &str = "RL-Hub-Ultimate-Setup.exe";
        let release = |a: Value| release_aus(&json!({ "tag_name": "v0.2.0", "assets": [anhang("notes.txt", gut, json!("sha256:b")), a] }), WIR, ist_unser_setup);
        assert_eq!(
            release(anhang(ANHANG, gut, json!("sha256:abc"))),
            Some(Release { version: "0.2.0".into(), url: gut.into(), groesse: 5, sha256: "abc".into() })
        );
        assert_eq!(release(anhang(ANHANG, gut, Value::Null)), None, "ohne Prüfsumme kein Update");
        assert_eq!(release(anhang(ANHANG, "https://example.com/RL-Hub-Ultimate-Setup.exe", json!("sha256:abc"))), None);
        assert_eq!(release_aus(&json!({ "tag_name": "v0.2.0", "assets": [] }), WIR, ist_unser_setup), None);
    }

    #[test]
    fn hub_release_nimmt_das_setup_und_nicht_die_blockmap() {
        let anhang = |name: &str| json!({ "name": name, "browser_download_url": format!("https://github.com/{HUB}/releases/download/v0.3.0/{name}"), "size": 5, "digest": "sha256:abc" });
        let json = json!({ "tag_name": "v0.3.0", "assets": [anhang("beta.yml"), anhang("RLCareerHub-Setup-0.3.0.exe.blockmap"), anhang("RLCareerHub-Setup-0.3.0.exe")] });
        assert!(release_aus(&json, HUB, ist_hub_setup).unwrap().url.ends_with("RLCareerHub-Setup-0.3.0.exe"));
        assert_eq!(release_aus(&json, WIR, ist_hub_setup), None, "nur aus dem richtigen Repo");
    }

    #[test]
    #[ignore = "braucht Internet"]
    fn neuester_hub_ist_abrufbar() {
        let r = neuester_hub().unwrap();
        println!("{r:?}");
        assert!(r.groesse > 100_000_000 && r.sha256.len() == 64);
    }
}
