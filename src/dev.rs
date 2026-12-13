#![windows_subsystem = "windows"]
//! RL Hub Ultimate (Dev), for trying out new things. Starts the hub with the addon straight from the project folder
//! and with its own data folder, so the real careers stay untouched. Not part of the releases.
//!
//! Needs a `dev.json` next to the EXE: `{ "hub": "C:\\…\\RL Career Hub.exe", "addon": "C:\\…\\addon" }`

#[path = "anhaengen.rs"]
mod anhaengen;
#[allow(dead_code)]
#[path = "hub.rs"]
mod hub;
#[path = "sparen.rs"]
mod sparen;
#[allow(dead_code)]
#[path = "texte.rs"]
mod texte;
#[allow(dead_code)]
#[path = "verknuepfung.rs"]
mod verknuepfung;

use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};
use std::time::UNIX_EPOCH;
use std::{env, fs, io};
use windows::Win32::UI::WindowsAndMessaging::{IDNO, IDYES, MB_ICONINFORMATION, MB_ICONQUESTION, MB_SETFOREGROUND, MB_YESNOCANCEL, MESSAGEBOX_STYLE, MessageBoxW};
use windows::core::HSTRING;

const NAME: &str = "RL Hub Ultimate (Dev)";
/// What the hub needs from the real data folder. Everything else it creates again by itself.
const KOPIEREN: [&str; 8] = ["saves", "worlds", "custom-art", "profile.json", "appearance.json", "language.json", "platform.json", "kickoff.json"];
const GEMERKT: &str = "uebernommen.txt";

#[derive(serde::Deserialize)]
struct Plan {
    hub: PathBuf,
    addon: PathBuf,
}

#[derive(PartialEq)]
enum Wahl {
    Neu,
    Behalten,
    Abbruch,
}

fn kasten(text: &str, art: MESSAGEBOX_STYLE) -> i32 {
    // SAFETY: both strings outlive the call.
    unsafe { MessageBoxW(None, &HSTRING::from(text), &HSTRING::from(NAME), art | MB_SETFOREGROUND).0 }
}

fn kopieren(von: &Path, nach: &Path) -> io::Result<()> {
    if !von.is_dir() {
        return fs::copy(von, nach).map(drop);
    }
    fs::create_dir_all(nach)?;
    for e in fs::read_dir(von)? {
        let e = e?;
        kopieren(&e.path(), &nach.join(e.file_name()))?;
    }
    Ok(())
}

/// When a career was last saved, in seconds.
fn zuletzt(saves: &Path) -> u64 {
    fs::read_dir(saves)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.path().extension().is_some_and(|x| x == "json"))
        .filter_map(|e| Some(e.metadata().ok()?.modified().ok()?.duration_since(UNIX_EPOCH).ok()?.as_secs()))
        .max()
        .unwrap_or(0)
}

/// Copies the careers on the first start and later only after asking. `false` means cancelled.
fn vorbereiten(echt: &Path, daten: &Path, fragen: impl Fn() -> Wahl) -> io::Result<bool> {
    fs::create_dir_all(daten)?;
    let (stand, gemerkt) = (zuletzt(&echt.join("saves")), daten.join(GEMERKT));
    let erstes_mal = !daten.join("saves").is_dir();
    let bekannt = fs::read_to_string(&gemerkt).ok().and_then(|t| t.trim().parse().ok()).unwrap_or(0);
    if !erstes_mal && stand <= bekannt {
        return Ok(true);
    }
    let wahl = if erstes_mal { Wahl::Neu } else { fragen() };
    if wahl == Wahl::Abbruch {
        return Ok(false);
    }
    if wahl == Wahl::Neu {
        for name in KOPIEREN {
            let (von, nach, neu) = (echt.join(name), daten.join(name), daten.join(format!("{name}.neu")));
            if !von.exists() {
                continue;
            }
            // Left over from an interrupted copy.
            if neu.is_dir() {
                fs::remove_dir_all(&neu)?;
            }
            // The old copy only goes once the new one is complete.
            kopieren(&von, &neu)?;
            if nach.is_dir() {
                fs::remove_dir_all(&nach)?;
            }
            fs::rename(&neu, &nach)?;
        }
    }
    fs::write(gemerkt, stand.to_string())?;
    Ok(true)
}

/// Bots and prepared arenas take up several GB and contain nothing personal. Both hubs use the same folders through junctions.
fn verbinden(echt: &Path, daten: &Path) -> io::Result<()> {
    for name in ["rlbot", "boards"] {
        let (von, nach) = (echt.join(name), daten.join(name));
        if !von.is_dir() || nach.exists() {
            continue;
        }
        if !Command::new(verknuepfung::system32("cmd.exe")).args(["/c", "mklink", "/J"]).arg(&nach).arg(&von).output()?.status.success() {
            return Err(io::Error::other(format!("mklink {name}")));
        }
    }
    Ok(())
}

fn lauf() -> Result<(), String> {
    let exe = env::current_exe().map_err(|e| e.to_string())?;
    let ordner = exe.parent().ok_or("folder")?;
    let datei = ordner.join("dev.json");
    let text = fs::read_to_string(&datei).map_err(|e| format!("{}: {e}", datei.display()))?;
    let plan: Plan = serde_json::from_str(&text).map_err(|e| format!("{}: {e}", datei.display()))?;
    let deutsch = hub::sprache_lesen(&hub::sprachdatei()) == Some("de");
    let t = |de: &str, en: &str| if deutsch { de.to_owned() } else { en.to_owned() };
    if hub::laeuft() {
        return Err(t("RL Career Hub läuft schon. Schließ ihn und starte dann neu.", "RL Career Hub is already running. Close it and start again."));
    }
    let sprachdatei = hub::sprachdatei();
    let echt = sprachdatei.parent().ok_or("APPDATA")?;
    let daten = ordner.join("daten");
    let fragen = || {
        let text = t(
            "Deine echte Karriere ist neuer als die Kopie in der Dev-App.\n\nJa: neu kopieren, der Dev-Stand geht dabei verloren.\nNein: mit dem Dev-Stand weiterspielen.",
            "Your real career is newer than the copy in the dev app.\n\nYes: copy it again, the dev career is lost.\nNo: continue with the dev career.",
        );
        match kasten(&text, MB_YESNOCANCEL | MB_ICONQUESTION) {
            x if x == IDYES.0 => Wahl::Neu,
            x if x == IDNO.0 => Wahl::Behalten,
            _ => Wahl::Abbruch,
        }
    };
    if !vorbereiten(echt, &daten, fragen).map_err(|e| e.to_string())? {
        return Ok(());
    }
    verbinden(echt, &daten).map_err(|e| e.to_string())?;
    // SAFETY: nothing else is running in this process yet.
    unsafe { env::set_var("RLHU_DEV", &exe) };
    anhaengen::starten(&plan.hub, &plan.addon, &[format!("--user-data-dir={}", daten.display())])
}

fn main() -> ExitCode {
    let argumente: Vec<String> = env::args().skip(1).collect();
    if argumente.first().is_some_and(|a| a == "--sparen") {
        return if sparen::aus_argumenten(&argumente).is_ok() { ExitCode::SUCCESS } else { ExitCode::FAILURE };
    }
    let Err(text) = lauf() else { return ExitCode::SUCCESS };
    kasten(&text, MB_ICONINFORMATION);
    ExitCode::FAILURE
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    fn echter_ordner(p: &Path) -> PathBuf {
        let echt = p.join("echt");
        fs::create_dir_all(echt.join("saves/sicherung")).unwrap();
        fs::create_dir_all(echt.join("rlbot/botpack")).unwrap();
        fs::write(echt.join("saves/carrier.json"), "echt 1").unwrap();
        fs::write(echt.join("saves/sicherung/alt.json"), "alt").unwrap();
        fs::write(echt.join("rlbot/botpack/bot.exe"), "bot").unwrap();
        fs::write(echt.join("profile.json"), "ich").unwrap();
        fs::write(echt.join("hub.log"), "log").unwrap();
        echt
    }

    #[test]
    fn kopiert_beim_ersten_start_und_fragt_erst_wenn_es_neuere_gibt() {
        let o = verknuepfung::probeordner();
        let (echt, daten) = (echter_ordner(o.path()), o.path().join("daten"));
        let gefragt = Cell::new(0);
        let starte = |wahl: fn() -> Wahl| {
            vorbereiten(&echt, &daten, || {
                gefragt.set(gefragt.get() + 1);
                wahl()
            })
            .unwrap()
        };
        let lies = || fs::read_to_string(daten.join("saves/carrier.json")).unwrap();

        assert!(starte(|| Wahl::Abbruch));
        assert_eq!((lies().as_str(), gefragt.get()), ("echt 1", 0));
        assert!(daten.join("saves/sicherung/alt.json").is_file() && daten.join("profile.json").is_file());
        assert!(!daten.join("hub.log").exists() && !daten.join("rlbot").exists());

        fs::write(daten.join("saves/carrier.json"), "dev").unwrap();
        fs::write(daten.join("saves/nur-dev.json"), "dev").unwrap();
        assert!(starte(|| Wahl::Neu));
        assert_eq!((lies().as_str(), gefragt.get()), ("dev", 0), "nothing new, nothing to ask");

        let spaeter = |s: u64| {
            fs::write(echt.join("saves/carrier.json"), "echt 2").unwrap();
            let f = fs::File::options().write(true).open(echt.join("saves/carrier.json")).unwrap();
            f.set_modified(std::time::SystemTime::now() + std::time::Duration::from_secs(s)).unwrap();
        };
        spaeter(60);
        assert!(!starte(|| Wahl::Abbruch));
        assert!(starte(|| Wahl::Behalten));
        assert_eq!((lies().as_str(), gefragt.get()), ("dev", 2), "cancelling asks again, keeping does not");
        assert!(starte(|| Wahl::Neu));
        assert_eq!(gefragt.get(), 2);

        spaeter(120);
        assert!(starte(|| Wahl::Neu));
        assert_eq!((lies().as_str(), gefragt.get()), ("echt 2", 3));
        assert!(!daten.join("saves/nur-dev.json").exists());
    }

    #[test]
    fn bots_sind_verbunden_und_nicht_kopiert() {
        let o = verknuepfung::probeordner();
        let (echt, daten) = (echter_ordner(o.path()), o.path().join("daten"));
        fs::create_dir_all(&daten).unwrap();
        verbinden(&echt, &daten).unwrap();
        verbinden(&echt, &daten).unwrap();
        fs::write(echt.join("rlbot/neu.txt"), "neu").unwrap();
        assert_eq!(fs::read_to_string(daten.join("rlbot/neu.txt")).unwrap(), "neu");
        fs::remove_dir(daten.join("rlbot")).unwrap();
        assert!(echt.join("rlbot/botpack/bot.exe").is_file(), "removing the junction keeps the bots");
    }
}
