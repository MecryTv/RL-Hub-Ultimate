//! What happens during an installation and in which order: the hub, BakkesMod, then ourselves.

use crate::bestandteile::{BAKKESMOD, Datei, HUB, HUB_VERSION};
use crate::hub::{self, Fund};
use crate::installation::{self, Art, Auftrag, Umgebung};
use crate::laden::{self, Fehler};
use crate::{aktualisierung, verknuepfung};
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::AtomicBool;
use windows::Win32::Foundation::{CloseHandle, ERROR_CANCELLED};
use windows::Win32::System::Threading::{INFINITE, WaitForSingleObject};
use windows::Win32::UI::Shell::{SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW, ShellExecuteExW};
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
use windows::core::{HSTRING, PCWSTR, w};
use winreg::RegKey;
use winreg::enums::HKEY_CURRENT_USER;

pub struct Plan {
    pub hub: Option<Fund>,
    pub hub_laden: bool,
    pub bakkesmod_laden: bool,
}

#[derive(Debug)]
pub enum Grund {
    Laden(Fehler),
    HubLaeuft,
    Sonst(String),
}

impl From<Fehler> for Grund {
    fn from(f: Fehler) -> Self {
        Grund::Laden(f)
    }
}

impl From<std::io::Error> for Grund {
    fn from(e: std::io::Error) -> Self {
        Grund::Sonst(e.to_string())
    }
}

pub fn zwischenlager() -> PathBuf {
    std::env::temp_dir().join("rl-hub-ultimate")
}

/// The setup writes `InstallPath`, BakkesMod itself adds `BakkesModPath` on its first start.
/// If another account granted the administrator rights, `InstallPath` is stored there, so the usual folder is checked as well.
fn bakkesmod_da() -> bool {
    let wert = |schluessel: &str, name: &str| RegKey::predef(HKEY_CURRENT_USER).open_subkey(schluessel).and_then(|k| k.get_value::<String, _>(name)).map(PathBuf::from).ok();
    let programme = std::env::var_os("ProgramFiles").map(|p| PathBuf::from(p).join("BakkesMod"));
    [wert(r"Software\BakkesMod", "InstallPath"), programme].iter().flatten().any(|o| o.join("BakkesMod.exe").is_file())
        || wert(r"Software\BakkesMod\AppPath", "BakkesModPath").is_some_and(|o| o.is_dir())
}

pub fn rocket_league_da() -> bool {
    let steam = RegKey::predef(HKEY_CURRENT_USER).open_subkey(r"Software\Valve\Steam\Apps\252950").is_ok_and(|k| k.get_value::<u32, _>("Installed").unwrap_or(1) == 1);
    let epic = || {
        let ordner = PathBuf::from(std::env::var_os("ProgramData").unwrap_or_default()).join(r"Epic\EpicGamesLauncher\Data\Manifests");
        fs::read_dir(ordner).into_iter().flatten().flatten().any(|e| fs::read_to_string(e.path()).is_ok_and(|t| t.contains("\"Sugar\"")))
    };
    steam || epic()
}

pub fn veraltet(fund: &Fund) -> bool {
    fund.version.as_deref().is_some_and(|v| aktualisierung::neuer(HUB_VERSION, v))
}

pub fn planen() -> Plan {
    let hub = hub::finden(None);
    Plan { hub_laden: hub.as_ref().is_none_or(veraltet), bakkesmod_laden: !bakkesmod_da(), hub }
}

impl Plan {
    /// Text keys of the steps, in the order `installieren` reports them.
    pub fn schritte(&self, art: Art) -> Vec<&'static str> {
        let mut s = Vec::new();
        if self.hub_laden {
            s.extend(["Downloading RL Career Hub", "Setting up RL Career Hub"]);
        }
        if self.bakkesmod_laden {
            s.push("Setting up BakkesMod");
        }
        s.push(if art == Art::Voll { "Setting up RL Hub Ultimate" } else { "Extending RL Career Hub" });
        s
    }
}

fn holen(d: &Datei, abbruch: &AtomicBool, melde: &dyn Fn(f32)) -> Result<PathBuf, Grund> {
    let ziel = zwischenlager().join(d.name);
    laden::laden(d.url, d.groesse, d.sha256, &ziel, abbruch, &|n| melde(n as f32 / d.groesse as f32))?;
    Ok(ziel)
}

/// Runs a setup with administrator rights and waits for it. `false`: the user declined.
fn mit_adminrechten(exe: &Path, argumente: &str) -> Result<bool, Grund> {
    let (datei, argumente) = (HSTRING::from(exe), HSTRING::from(argumente));
    let mut info = SHELLEXECUTEINFOW {
        cbSize: size_of::<SHELLEXECUTEINFOW>() as u32,
        fMask: SEE_MASK_NOCLOSEPROCESS,
        lpVerb: w!("runas"),
        lpFile: PCWSTR(datei.as_ptr()),
        lpParameters: PCWSTR(argumente.as_ptr()),
        nShow: SW_SHOWNORMAL.0,
        ..Default::default()
    };
    // SAFETY: `info` and the strings outlive the call, and we own the process handle afterwards.
    unsafe {
        if let Err(e) = ShellExecuteExW(&mut info) {
            return if e.code() == ERROR_CANCELLED.to_hresult() { Ok(false) } else { Err(Grund::Sonst(e.message())) };
        }
        WaitForSingleObject(info.hProcess, INFINITE);
        let _ = CloseHandle(info.hProcess);
    }
    Ok(true)
}

/// Downloads the official hub and installs it silently into `ordner`.
pub fn hub_einrichten(ordner: &Path, abbruch: &AtomicBool, melde: &dyn Fn(usize, f32)) -> Result<PathBuf, Grund> {
    let (setup, sha256) = match holen(&HUB, abbruch, &|a| melde(0, a)) {
        // The tested version is no longer online, so take the latest official one.
        Err(Grund::Laden(Fehler::Fehlt)) => {
            let neu = aktualisierung::neuester_hub()?;
            let ziel = zwischenlager().join("RLCareerHub-Setup.exe");
            laden::laden(&neu.url, neu.groesse, &neu.sha256, &ziel, abbruch, &|n| melde(0, n as f32 / neu.groesse as f32))?;
            (ziel, neu.sha256)
        }
        setup => (setup?, HUB.sha256.to_owned()),
    };
    if hub::laeuft() {
        return Err(Grund::HubLaeuft);
    }
    melde(1, 0.0);
    let _halten = laden::gesichert(&setup, &sha256)?;
    // The setup (electron-builder) parses /D a second time. Without quotes around the whole argument
    // it cuts the path at the first space and silently installs the hub into the wrong folder.
    let ende = Command::new(&setup).raw_arg(format!("/S /currentuser \"/D={}\"", ordner.display())).status()?;
    let exe = ordner.join(hub::EXE);
    if !ende.success() || !exe.is_file() {
        return Err(Grund::Sonst(format!("RL Career Hub: {ende}")));
    }
    Ok(exe)
}

/// `false`: BakkesMod is not there afterwards, for whatever reason. Everything else carries on.
fn bakkesmod_einrichten(abbruch: &AtomicBool, melde: &dyn Fn(f32)) -> bool {
    let versuch = || -> Result<bool, Grund> {
        let setup = holen(&BAKKESMOD, abbruch, melde)?;
        let _halten = laden::gesichert(&setup, BAKKESMOD.sha256)?;
        // Without installfromdll the setup asks questions even in silent mode. BakkesMod's own updater calls it the same way.
        mit_adminrechten(&setup, "/installfromdll=true /VERYSILENT /SUPPRESSMSGBOXES /NORESTART")
    };
    versuch().is_ok_and(|erlaubt| erlaubt) && bakkesmod_da()
}

/// Returns the text keys of notes to show at the end.
pub fn installieren(u: &Umgebung, plan: &Plan, auftrag: &mut Auftrag, abbruch: &AtomicBool, melde: &dyn Fn(usize, f32)) -> Result<Vec<&'static str>, Grund> {
    let mut schritt = 0;
    let mut hinweise = Vec::new();
    let mut vom_hub_angelegt = Vec::new();
    if plan.hub_laden {
        let ordner = plan.hub.as_ref().and_then(|f| f.exe.parent()).map_or_else(|| auftrag.ordner.join("RL Career Hub"), Path::to_path_buf);
        let orte = [u.desktop.clone(), u.startmenue.clone()];
        let vorher = verknuepfung::die_zeigen_auf(&ordner.join(hub::EXE), &orte);
        auftrag.hub = hub_einrichten(&ordner, abbruch, melde)?;
        if plan.hub.is_none() {
            vom_hub_angelegt = verknuepfung::die_zeigen_auf(&auftrag.hub, &orte);
            vom_hub_angelegt.retain(|p| !vorher.contains(p));
        }
        schritt = 2;
    }
    if plan.bakkesmod_laden {
        melde(schritt, 0.0);
        if !bakkesmod_einrichten(abbruch, &|a| melde(schritt, a * 0.5)) {
            hinweise.push("BakkesMod was not installed. Without it, match results are not counted. You can get it from bakkesmod.com.");
        }
        schritt += 1;
    }
    melde(schritt, 0.0);
    installation::einrichten(u, auftrag, &std::env::current_exe()?)?;
    // The extension leaves the hub's language alone. Ultimate follows it in both cases.
    if auftrag.art == Art::Voll {
        // There should be one icon only, ours. Not earlier, because something could still fail before this point.
        for lnk in vom_hub_angelegt {
            let _ = fs::remove_file(lnk);
        }
        hub::sprache_setzen(&hub::sprachdatei(), &auftrag.sprache)?;
    } else if !verknuepfung::die_zeigen_auf(&auftrag.hub, &verknuepfung::fuer_alle()).is_empty() {
        hinweise.push("The icon for all users still starts RL Career Hub without the new features. Use your own icon on the desktop or in the start menu.");
    }
    melde(schritt, 1.0);
    let _ = fs::remove_dir_all(zwischenlager());
    if !rocket_league_da() {
        hinweise.push("Rocket League was not found on this PC. You need it to play matches.");
    }
    Ok(hinweise)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fund(version: &str) -> Fund {
        Fund { exe: r"C:\Hub\RL Career Hub.exe".into(), version: Some(version.into()) }
    }

    #[test]
    fn nur_aeltere_hubs_werden_nachgezogen() {
        assert!(veraltet(&fund("0.2.0-beta.37")));
        assert!(!veraltet(&fund(HUB_VERSION)));
        assert!(!veraltet(&fund("0.2.0-beta.99")));
        assert!(!veraltet(&Fund { version: None, ..fund("x") }));
    }

    #[test]
    fn schritte_je_nach_ausgangslage() {
        let leer = Plan { hub: None, hub_laden: true, bakkesmod_laden: true };
        assert_eq!(leer.schritte(Art::Voll).len(), 4);
        let fertig = Plan { hub: Some(fund(HUB_VERSION)), hub_laden: false, bakkesmod_laden: false };
        assert_eq!(fertig.schritte(Art::Erweiterung), ["Extending RL Career Hub"]);
    }
}
