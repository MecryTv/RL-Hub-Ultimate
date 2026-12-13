#![windows_subsystem = "windows"]
//! Setup, launcher, updater and uninstaller in one EXE. Plan 3 in docs/superpowers/plans lists the command line arguments.

mod ablauf;
mod aktualisierung;
mod anhaengen;
mod bestandteile;
mod fenster;
mod hub;
mod installation;
mod laden;
mod sparen;
mod texte;
mod verknuepfung;

use installation::{Art, Auftrag, EXE, Umgebung};
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};
use windows::Win32::UI::WindowsAndMessaging::{MB_ICONINFORMATION, MB_SETFOREGROUND, MessageBoxW};
use windows::core::HSTRING;

type Ergebnis = Result<(), String>;

fn melden(text: &str) {
    // SAFETY: both strings outlive the call.
    unsafe { MessageBoxW(None, &HSTRING::from(text), &HSTRING::from("RL Hub Ultimate"), MB_ICONINFORMATION | MB_SETFOREGROUND) };
}

fn rufen(exe: &Path, argumente: &[&str]) -> Ergebnis {
    Command::new(exe).args(argumente).spawn().map(drop).map_err(|e| e.to_string())
}

/// Starts the hub with the addon from `ordner`.
fn starten(ordner: &Path, sprache: &str, nach_update: bool) -> Ergebnis {
    let stand = installation::lesen(ordner).ok_or("install.json")?;
    let t = |schluessel: &str| texte::t(sprache, schluessel);
    let _ = std::fs::remove_file(ordner.join(EXE).with_extension("alt"));
    installation::erweiterung_auffrischen(ordner);
    if hub::laeuft() {
        return Err(t("RL Career Hub is already running. Close it and start again."));
    }
    // If an update was interrupted after swapping the EXE, the matching addon is still missing.
    if stand.version != env!("CARGO_PKG_VERSION")
        && let Some(u) = Umgebung::echt()
    {
        let _ = installation::auffrischen(&u, ordner);
    }
    let fund = hub::finden(Some(stand.hub.clone())).ok_or_else(|| t("RL Career Hub was not found. Run the setup again to install it."))?;
    if nach_update
        && ablauf::veraltet(&fund)
        && let Some(hub_ordner) = fund.exe.parent()
    {
        fenster::hub_update(hub_ordner.into(), sprache).map_err(|e| e.to_string())?;
    }
    anhaengen::starten(&fund.exe, &ordner.join("addon"), &[]).map_err(|e| format!("{}\n\n{e}", t("The extra features could not be loaded.")))
}

fn still(argumente: &[String], sprache: &str) -> Ergebnis {
    let ordner = argumente.get(1).map(PathBuf::from).filter(|p| p.is_absolute()).ok_or("--silent <folder>")?;
    let art = if argumente.iter().any(|a| a == "erweiterung") { Art::Erweiterung } else { Art::Voll };
    let plan = ablauf::planen();
    let mut auftrag = Auftrag {
        ordner,
        art,
        hub: plan.hub.as_ref().map(|h| h.exe.clone()).unwrap_or_default(),
        desktop: true,
        startmenue: true,
        sprache: sprache.into(),
    };
    let u = Umgebung::echt().ok_or("Desktop")?;
    ablauf::installieren(&u, &plan, &mut auftrag, &false.into(), &|_, _| {}).map(drop).map_err(|g| format!("{g:?}"))
}

/// A running EXE cannot delete itself, so a copy in the temp folder takes over.
fn entfernen_vorbereiten(ich: &Path, ordner: &Path) -> Ergebnis {
    let ziel = std::env::temp_dir().join("rl-hub-ultimate-entfernen");
    std::fs::create_dir_all(&ziel).map_err(|e| e.to_string())?;
    let kopie = ziel.join(EXE);
    std::fs::copy(ich, &kopie).map_err(|e| e.to_string())?;
    Command::new(kopie).arg("--entfernen").arg(ordner).current_dir(ziel).spawn().map(drop).map_err(|e| e.to_string())
}

fn lauf(argumente: &[String]) -> Ergebnis {
    let ich = std::env::current_exe().map_err(|e| e.to_string())?;
    let hier = ich.parent().unwrap_or(Path::new("."));
    let stand = installation::lesen(hier);
    let wunsch = argumente.iter().position(|a| a == "--sprache").and_then(|i| argumente.get(i + 1)).and_then(|s| texte::gueltig(s));
    // After the installation, the language set in the hub always applies.
    let sprache = wunsch.or_else(|| hub::sprache_lesen(&hub::sprachdatei())).unwrap_or("en");
    let fenster = |e: slint::PlatformError| e.to_string();

    match argumente.first().map(String::as_str) {
        Some("--silent") => still(argumente, wunsch.unwrap_or("en")),
        Some("--auffrischen") => installation::auffrischen(&Umgebung::echt().ok_or("Desktop")?, hier).map_err(|e| e.to_string()),
        Some("--sparen") => sparen::aus_argumenten(argumente),
        Some("--uninstall") => entfernen_vorbereiten(&ich, hier),
        Some("--entfernen") => {
            let ordner = argumente.get(1).map(PathBuf::from).ok_or("--entfernen <folder>")?;
            if argumente.iter().any(|a| a == "--still") {
                return installation::entfernen(&Umgebung::echt().ok_or("Desktop")?, &ordner).map_err(|e| e.to_string());
            }
            fenster::entfernen(ordner, sprache).map_err(fenster)
        }
        Some("--update") if stand.is_some() => {
            if fenster::update(hier.into(), sprache).map_err(fenster)? { rufen(&hier.join(EXE), &["--nach-update"]) } else { starten(hier, sprache, false) }
        }
        #[cfg(feature = "bilder")]
        Some("--bilder") => fenster::bilder(Path::new(&argumente[1])).map_err(fenster),
        _ if stand.is_some() => starten(hier, sprache, argumente.iter().any(|a| a == "--nach-update")),
        _ => match fenster::assistent().map_err(fenster)? {
            Some(ordner) => rufen(&ordner.join(EXE), &[]),
            None => Ok(()),
        },
    }
}

fn main() -> ExitCode {
    let argumente: Vec<String> = std::env::args().skip(1).collect();
    let Err(text) = lauf(&argumente) else { return ExitCode::SUCCESS };
    if argumente.iter().any(|a| ["--silent", "--auffrischen", "--still", "--bilder", "--sparen"].contains(&a.as_str())) {
        eprintln!("{text}");
    } else {
        melden(&text);
    }
    ExitCode::FAILURE
}
