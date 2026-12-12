//! Findet den installierten RL Career Hub.

use crate::{texte, verknuepfung};
use serde_json::Value;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant};
use winreg::RegKey;
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};

pub const EXE: &str = "RL Career Hub.exe";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Clone, Debug)]
pub struct Fund {
    pub exe: PathBuf,
    /// Unbekannt, wenn der Hub nicht bei Windows eingetragen ist.
    pub version: Option<String>,
}

/// Der Hub trägt nur den Befehl zum Deinstallieren ein, `InstallLocation` bleibt leer.
pub fn pfad_aus_uninstall(befehl: &str) -> Option<PathBuf> {
    let befehl = befehl.trim();
    let datei = match befehl.strip_prefix('"') {
        Some(rest) => rest.split('"').next()?,
        None => &befehl[..befehl.to_ascii_lowercase().find(".exe")? + 4],
    };
    Some(Path::new(datei).parent()?.join(EXE))
}

fn aus_registry() -> Option<Fund> {
    const PFADE: [&str; 2] = [
        r"Software\Microsoft\Windows\CurrentVersion\Uninstall",
        r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall",
    ];
    [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE]
        .into_iter()
        .flat_map(|wurzel| PFADE.map(|p| RegKey::predef(wurzel).open_subkey(p)))
        .flatten()
        .find_map(|liste| {
            liste.enum_keys().flatten().find_map(|name| {
                let eintrag = liste.open_subkey(name).ok()?;
                let titel: String = eintrag.get_value("DisplayName").ok()?;
                if !titel.starts_with("RL Career Hub") {
                    return None;
                }
                let befehl: String = eintrag.get_value("UninstallString").ok()?;
                let exe = pfad_aus_uninstall(&befehl).filter(|p| p.is_file())?;
                Some(Fund { exe, version: eintrag.get_value("DisplayVersion").ok() })
            })
        })
}

/// `bekannt` ist der Pfad aus der letzten Installation. Die Version kennt nur der Windows-Eintrag.
pub fn finden(bekannt: Option<PathBuf>) -> Option<Fund> {
    let ueblich = [("LOCALAPPDATA", r"Programs\RL Career Hub"), ("ProgramFiles", "RL Career Hub")];
    let eingetragen = aus_registry();
    let bekannt = bekannt.filter(|p| p.is_file());
    if eingetragen.is_some() && bekannt.as_ref().is_none_or(|p| Some(p) == eingetragen.as_ref().map(|f| &f.exe)) {
        return eingetragen;
    }
    bekannt
        .or_else(|| {
            ueblich.iter().find_map(|(basis, rest)| {
                let pfad = PathBuf::from(std::env::var_os(basis)?).join(rest).join(EXE);
                pfad.is_file().then_some(pfad)
            })
        })
        .map(|exe| Fund { exe, version: None })
}

pub fn laeuft() -> bool {
    Command::new(verknuepfung::system32("tasklist.exe"))
        .args(["/NH", "/FO", "CSV", "/FI", &format!("IMAGENAME eq {EXE}")])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .is_ok_and(|o| String::from_utf8_lossy(&o.stdout).contains(EXE))
}

/// Hier merkt sich der Hub, was unter Einrichtung als Sprache gewählt ist.
pub fn sprachdatei() -> PathBuf {
    PathBuf::from(std::env::var_os("APPDATA").unwrap_or_default()).join(r"rl-career-hub\language.json")
}

pub fn sprache_lesen(datei: &Path) -> Option<&'static str> {
    let json: Value = serde_json::from_slice(&std::fs::read(datei).ok()?).ok()?;
    texte::gueltig(json["language"].as_str()?)
}

pub fn sprache_setzen(datei: &Path, sprache: &str) -> std::io::Result<()> {
    let alt = std::fs::read(datei).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok()).filter(Value::is_object);
    let mut json = alt.unwrap_or_else(|| serde_json::json!({}));
    json["language"] = sprache.into();
    std::fs::create_dir_all(datei.parent().unwrap_or(Path::new(".")))?;
    std::fs::write(datei, json.to_string())
}

pub fn ende_abwarten(frist: Duration) -> bool {
    let beginn = Instant::now();
    while laeuft() {
        if beginn.elapsed() > frist {
            return false;
        }
        std::thread::sleep(Duration::from_millis(300));
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pfad_mit_anfuehrungszeichen_und_schalter() {
        assert_eq!(
            pfad_aus_uninstall(r#""D:\RLCareer\RL Career Hub\Uninstall RL Career Hub.exe" /currentuser"#),
            Some(PathBuf::from(r"D:\RLCareer\RL Career Hub\RL Career Hub.exe"))
        );
    }

    #[test]
    fn pfad_ohne_anfuehrungszeichen_mit_umlaut() {
        assert_eq!(
            pfad_aus_uninstall(r"C:\Spiele\Überordner\Uninstall RL Career Hub.exe /S"),
            Some(PathBuf::from(r"C:\Spiele\Überordner\RL Career Hub.exe"))
        );
    }

    #[test]
    #[ignore = "braucht einen installierten Hub"]
    fn findet_den_installierten_hub() {
        let fund = finden(None).expect("Hub");
        println!("{fund:?} läuft: {}", laeuft());
        assert!(fund.exe.ends_with(EXE) && fund.version.is_some());
    }

    #[test]
    fn sprache_des_hubs_lesen_und_setzen() {
        let ordner = tempfile::tempdir().unwrap();
        let datei = ordner.path().join("rl-career-hub").join("language.json");
        assert_eq!(sprache_lesen(&datei), None);
        sprache_setzen(&datei, "fr").unwrap();
        assert_eq!(std::fs::read_to_string(&datei).unwrap(), r#"{"language":"fr"}"#);
        std::fs::write(&datei, r#"{"language":"de","anderes":1}"#).unwrap();
        assert_eq!(sprache_lesen(&datei), Some("de"));
        sprache_setzen(&datei, "ar").unwrap();
        let json: Value = serde_json::from_slice(&std::fs::read(&datei).unwrap()).unwrap();
        assert_eq!((json["language"].as_str(), json["anderes"].as_i64()), (Some("ar"), Some(1)));
        std::fs::write(&datei, "{kaputt").unwrap();
        assert_eq!(sprache_lesen(&datei), None);
        sprache_setzen(&datei, "es").unwrap();
        assert_eq!(sprache_lesen(&datei), Some("es"));
    }

    #[test]
    fn leer_oder_unsinn_ergibt_nichts() {
        assert_eq!(pfad_aus_uninstall(""), None);
        assert_eq!(pfad_aus_uninstall("MsiExec /X{123}"), None);
    }
}
