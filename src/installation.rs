//! Legt RL Hub Ultimate in einem Ordner ab, stellt Verknüpfungen um und macht beides wieder rückgängig.

use crate::verknuepfung::{self, Ziel};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{self, Error};
use std::path::{Path, PathBuf};
use winreg::RegKey;
use winreg::enums::HKEY_CURRENT_USER;

include!(concat!(env!("OUT_DIR"), "/addon.rs"));

pub const EXE: &str = "RL Hub Ultimate.exe";
const VERZEICHNIS: &str = "install.json";

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Art {
    Voll,
    Erweiterung,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct Umgestellt {
    pub pfad: PathBuf,
    /// Leer, wenn es die Verknüpfung vorher nicht gab.
    pub vorher: Option<Ziel>,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct Installation {
    pub version: String,
    pub art: Art,
    pub hub: PathBuf,
    pub dateien: Vec<PathBuf>,
    pub verknuepfungen: Vec<Umgestellt>,
}

/// Orte auf diesem PC. Tests setzen eigene ein.
pub struct Umgebung {
    pub desktop: PathBuf,
    pub startmenue: PathBuf,
    pub taskleiste: PathBuf,
    /// Schlüssel unter HKCU für Windows „Apps“
    pub eintrag: String,
}

impl Umgebung {
    pub fn echt() -> Option<Self> {
        Some(Self {
            desktop: verknuepfung::desktop()?,
            startmenue: verknuepfung::startmenue()?,
            taskleiste: verknuepfung::taskleiste()?,
            eintrag: r"Software\Microsoft\Windows\CurrentVersion\Uninstall\RLHubUltimate".into(),
        })
    }
}

pub struct Auftrag {
    pub ordner: PathBuf,
    pub art: Art,
    pub hub: PathBuf,
    pub desktop: bool,
    pub startmenue: bool,
    /// Nur bei der Vollinstallation: Sprache, auf die der ganze Hub umgestellt wird
    pub sprache: String,
}

pub fn lesen(ordner: &Path) -> Option<Installation> {
    serde_json::from_slice(&fs::read(ordner.join(VERZEICHNIS)).ok()?).ok()
}

pub fn vorhandene(u: &Umgebung) -> Option<(PathBuf, Installation)> {
    let ordner: String = RegKey::predef(HKEY_CURRENT_USER).open_subkey(&u.eintrag).ok()?.get_value("InstallLocation").ok()?;
    let ordner = PathBuf::from(ordner);
    Some((ordner.clone(), lesen(&ordner)?))
}

/// Prüft durch Ausprobieren, ob wir hier schreiben dürfen, und räumt wieder auf.
pub fn beschreibbar(ordner: &Path) -> bool {
    let vorher = ordner.ancestors().find(|p| p.exists()).map(Path::to_path_buf);
    let probe = ordner.join(".rlhu-probe");
    let ok = ordner.is_absolute() && fs::create_dir_all(ordner).is_ok() && fs::write(&probe, b"").is_ok() && fs::remove_file(&probe).is_ok();
    for neu in ordner.ancestors().take_while(|p| Some(*p) != vorher.as_deref()) {
        let _ = fs::remove_dir(neu);
    }
    ok
}

/// Tauscht eine Datei aus, auch wenn sie gerade läuft. Die bisherige liegt danach als `.alt` daneben.
pub fn tauschen(ziel: &Path, quelle: &Path) -> io::Result<()> {
    let alt = ziel.with_extension("alt");
    let _ = fs::remove_file(&alt);
    let gab_es = ziel.exists();
    if gab_es {
        fs::rename(ziel, &alt)?;
    }
    if let Err(e) = fs::copy(quelle, ziel) {
        let _ = fs::remove_file(ziel);
        if gab_es {
            zurueckholen(ziel)?;
        }
        return Err(e);
    }
    Ok(())
}

/// Macht `tauschen` rückgängig. Läuft die bisherige EXE noch, lässt sie sich umbenennen, aber weder löschen noch überschreiben.
pub fn zurueckholen(ziel: &Path) -> io::Result<()> {
    fs::rename(ziel.with_extension("alt"), ziel)
}

fn ersetzen(ziel: &Path, quelle: &Path) -> io::Result<()> {
    tauschen(ziel, quelle)?;
    // Läuft die alte noch, bleibt sie liegen und verschwindet beim nächsten Start.
    let _ = fs::remove_file(ziel.with_extension("alt"));
    Ok(())
}

/// Alles, was in dieser Version zu uns gehört.
fn eigene_dateien() -> Vec<PathBuf> {
    std::iter::once(EXE.into()).chain(ADDON.iter().map(|(name, _)| Path::new("addon").join(name))).collect()
}

/// Addon auspacken. Dateien, die es in dieser Version nicht mehr gibt, verschwinden.
fn addon_schreiben(ordner: &Path, bisher: &[PathBuf]) -> io::Result<()> {
    fs::create_dir_all(ordner.join("addon"))?;
    for (name, inhalt) in ADDON {
        fs::write(ordner.join("addon").join(name), inhalt)?;
    }
    let neu = eigene_dateien();
    for alt in bisher.iter().filter(|p| !neu.contains(p)) {
        let _ = fs::remove_file(ordner.join(alt));
    }
    Ok(())
}

fn speichern(ordner: &Path, i: &Installation) -> io::Result<()> {
    // Erst daneben schreiben: Ein Absturz mittendrin darf das Verzeichnis nicht zerstören.
    let neu = ordner.join("install.neu");
    fs::write(&neu, serde_json::to_vec_pretty(i)?)?;
    fs::rename(neu, ordner.join(VERZEICHNIS))
}

fn umstellen(u: &Umgebung, a: &Auftrag, stand: &mut Installation) -> io::Result<()> {
    let exe = a.ordner.join(EXE);
    let mut setze = |pfad: PathBuf, ziel: &Ziel| {
        let vorher = pfad.is_file().then(|| verknuepfung::lesen(&pfad).ok()).flatten();
        verknuepfung::schreiben(&pfad, ziel).map(|()| stand.verknuepfungen.push(Umgestellt { pfad, vorher })).map_err(Error::other)
    };
    match a.art {
        Art::Voll => {
            let ziel = Ziel::neu(&exe, &exe);
            for (an, ort) in [(a.desktop, &u.desktop), (a.startmenue, &u.startmenue)] {
                if an {
                    setze(ort.join("RL Hub Ultimate.lnk"), &ziel)?;
                }
            }
        }
        Art::Erweiterung => {
            let ziel = Ziel::neu(&exe, &a.hub);
            let vorhandene = verknuepfung::die_zeigen_auf(&a.hub, &[u.desktop.clone(), u.startmenue.clone(), u.taskleiste.clone()]);
            if vorhandene.is_empty() {
                // Ohne Verknüpfung käme niemand an die Funktionen heran.
                return setze(u.startmenue.join("RL Career Hub.lnk"), &ziel);
            }
            for pfad in vorhandene {
                setze(pfad, &ziel)?;
            }
        }
    }
    Ok(())
}

fn zuruckstellen(ordner: &Path, i: &Installation) {
    let exe = ordner.join(EXE);
    for v in &i.verknuepfungen {
        // Hat jemand die Verknüpfung inzwischen gelöscht oder selbst geändert, bleibt es dabei.
        if !verknuepfung::lesen(&v.pfad).is_ok_and(|z| z.programm == exe) {
            continue;
        }
        let _ = match &v.vorher {
            Some(ziel) => verknuepfung::schreiben(&v.pfad, ziel).map_err(Error::other),
            None => fs::remove_file(&v.pfad),
        };
    }
}

fn anmelden(u: &Umgebung, ordner: &Path, i: &Installation) -> io::Result<()> {
    let exe = ordner.join(EXE);
    let text = |p: &Path| p.to_string_lossy().into_owned();
    let groesse: u64 = i.dateien.iter().filter_map(|d| fs::metadata(ordner.join(d)).ok()).map(|m| m.len()).sum();
    let (schluessel, _) = RegKey::predef(HKEY_CURRENT_USER).create_subkey(&u.eintrag)?;
    let name = if i.art == Art::Voll { "RL Hub Ultimate" } else { "RL Hub Ultimate (RL Career Hub)" };
    schluessel.set_value("DisplayName", &name)?;
    schluessel.set_value("DisplayVersion", &i.version)?;
    schluessel.set_value("Publisher", &"MecryTv")?;
    schluessel.set_value("DisplayIcon", &text(&exe))?;
    schluessel.set_value("InstallLocation", &text(ordner))?;
    schluessel.set_value("UninstallString", &format!("\"{}\" --uninstall", text(&exe)))?;
    schluessel.set_value("URLInfoAbout", &"https://github.com/MecryTv/RL-Hub-Ultimate")?;
    schluessel.set_value("EstimatedSize", &((groesse / 1024) as u32))?;
    schluessel.set_value("NoModify", &1u32)?;
    schluessel.set_value("NoRepair", &1u32)
}

/// Verknüpfungen wieder auf eine Installation zeigen lassen, die schon einmal eingerichtet war.
fn wieder_anwenden(ordner: &Path, i: &Installation) {
    let exe = ordner.join(EXE);
    let ziel = Ziel::neu(&exe, if i.art == Art::Voll { &exe } else { &i.hub });
    for v in &i.verknuepfungen {
        let _ = verknuepfung::schreiben(&v.pfad, &ziel);
    }
}

/// Richtet ein, stellt um oder zieht um. Scheitert etwas, gilt wieder der Stand von vorher.
pub fn einrichten(u: &Umgebung, a: &Auftrag, eigene_exe: &Path) -> io::Result<()> {
    let alt = vorhandene(u);
    if let Some((ordner, i)) = &alt {
        zuruckstellen(ordner, i);
    }
    let umzug = alt.as_ref().is_none_or(|(ordner, _)| *ordner != a.ordner);
    let bisher = alt.as_ref().filter(|_| !umzug).map(|(_, i)| i.dateien.clone()).unwrap_or_default();
    let mut stand = Installation {
        version: env!("CARGO_PKG_VERSION").into(),
        art: a.art,
        hub: a.hub.clone(),
        dateien: eigene_dateien(),
        verknuepfungen: Vec::new(),
    };
    let ergebnis = (|| {
        fs::create_dir_all(&a.ordner)?;
        let exe = a.ordner.join(EXE);
        if eigene_exe != exe {
            ersetzen(&exe, eigene_exe)?;
        }
        addon_schreiben(&a.ordner, &bisher)?;
        umstellen(u, a, &mut stand)?;
        speichern(&a.ordner, &stand)?;
        anmelden(u, &a.ordner, &stand)
    })();

    match (&ergebnis, alt) {
        (Ok(()), Some((ordner, i))) if umzug => {
            let _ = dateien_loeschen(&ordner, &i);
        }
        (Ok(()), _) => {}
        (Err(_), alt) => {
            zuruckstellen(&a.ordner, &stand);
            if umzug {
                let _ = dateien_loeschen(&a.ordner, &stand);
            }
            if let Some((ordner, i)) = alt {
                wieder_anwenden(&ordner, &i);
                let _ = speichern(&ordner, &i);
                let _ = anmelden(u, &ordner, &i);
            } else {
                abmelden(u);
            }
        }
    }
    ergebnis
}

/// Nach einem Update: Addon der neuen EXE auspacken und die Version eintragen. Alles andere bleibt.
pub fn auffrischen(u: &Umgebung, ordner: &Path) -> io::Result<()> {
    let mut stand = lesen(ordner).ok_or_else(|| Error::other("install.json fehlt"))?;
    addon_schreiben(ordner, &stand.dateien)?;
    stand.dateien = eigene_dateien();
    stand.version = env!("CARGO_PKG_VERSION").into();
    speichern(ordner, &stand)?;
    anmelden(u, ordner, &stand)
}

/// Haben wir den Hub mitinstalliert, gab es nur unser Symbol. Nach dem Entfernen braucht er ein eigenes.
fn hub_erreichbar_halten(u: &Umgebung, hub: &Path) {
    let orte = [vec![u.desktop.clone(), u.startmenue.clone(), u.taskleiste.clone()], verknuepfung::fuer_alle()].concat();
    if hub.is_file() && verknuepfung::die_zeigen_auf(hub, &orte).is_empty() {
        let _ = verknuepfung::schreiben(&u.startmenue.join("RL Career Hub.lnk"), &Ziel::neu(hub, hub));
    }
}

fn abmelden(u: &Umgebung) {
    let _ = RegKey::predef(HKEY_CURRENT_USER).delete_subkey_all(&u.eintrag);
}

/// Entfernt nur, was wir selbst angelegt haben.
pub fn entfernen(u: &Umgebung, ordner: &Path) -> io::Result<()> {
    let stand = lesen(ordner).ok_or_else(|| Error::other("install.json fehlt"))?;
    zuruckstellen(ordner, &stand);
    hub_erreichbar_halten(u, &stand.hub);
    dateien_loeschen(ordner, &stand)?;
    abmelden(u);
    Ok(())
}

fn dateien_loeschen(ordner: &Path, stand: &Installation) -> io::Result<()> {
    let mut fehler = None;
    for datei in stand.dateien.iter().map(PathBuf::as_path).chain(["RL Hub Ultimate.alt", "log.txt"].map(Path::new)).map(|d| ordner.join(d)) {
        if let Err(e) = fs::remove_file(&datei)
            && e.kind() != io::ErrorKind::NotFound
        {
            fehler = Some(e);
        }
    }
    if let Some(e) = fehler {
        // Das Verzeichnis bleibt, damit ein zweiter Versuch den Rest noch findet.
        return Err(e);
    }
    let _ = fs::remove_file(ordner.join(VERZEICHNIS));
    let _ = fs::remove_dir(ordner.join("addon"));
    let _ = fs::remove_dir(ordner);
    Ok(())
}

/// Der Hub kann seine Verknüpfungen bei einem eigenen Update neu anlegen. Dann wieder auf uns zeigen lassen.
pub fn erweiterung_auffrischen(ordner: &Path) {
    let Some(stand) = lesen(ordner).filter(|s| s.art == Art::Erweiterung) else { return };
    let ziel = Ziel::neu(&ordner.join(EXE), &stand.hub);
    for v in &stand.verknuepfungen {
        if verknuepfung::lesen(&v.pfad).is_ok_and(|z| z.programm == stand.hub) {
            let _ = verknuepfung::schreiben(&v.pfad, &ziel);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};

    struct Pc {
        ordner: tempfile::TempDir,
        u: Umgebung,
        hub: PathBuf,
        exe: PathBuf,
    }

    impl Drop for Pc {
        fn drop(&mut self) {
            let _ = RegKey::predef(HKEY_CURRENT_USER).delete_subkey_all(&self.u.eintrag);
        }
    }

    fn pc() -> Pc {
        static NR: AtomicU32 = AtomicU32::new(0);
        let ordner = verknuepfung::probeordner();
        let o = |n: &str| {
            let p = ordner.path().join(n);
            fs::create_dir_all(&p).unwrap();
            p
        };
        let u = Umgebung {
            desktop: o("Desktop"),
            startmenue: o("Start"),
            taskleiste: o("Taskleiste"),
            eintrag: format!(r"Software\RLHubUltimateTest-{}-{}", std::process::id(), NR.fetch_add(1, Ordering::Relaxed)),
        };
        let hub = o("RL Career Hub").join("RL Career Hub.exe");
        fs::write(&hub, b"hub").unwrap();
        let exe = ordner.path().join("Setup.exe");
        fs::write(&exe, b"neue exe").unwrap();
        verknuepfung::schreiben(&u.desktop.join("RL Career Hub.lnk"), &Ziel::neu(&hub, &hub)).unwrap();
        verknuepfung::schreiben(&u.taskleiste.join("RL Career Hub.lnk"), &Ziel { argumente: "--eigene".into(), ..Ziel::neu(&hub, &hub) }).unwrap();
        Pc { ordner, u, hub, exe }
    }

    impl Pc {
        fn ziel(&self) -> PathBuf {
            self.ordner.path().join("RL Hub Ultimate")
        }
        fn auftrag(&self, art: Art) -> Auftrag {
            Auftrag { ordner: self.ziel(), art, hub: self.hub.clone(), desktop: true, startmenue: true, sprache: "de".into() }
        }
        fn zeigt_auf(&self, lnk: &Path) -> PathBuf {
            verknuepfung::lesen(lnk).unwrap().programm
        }
    }

    #[test]
    fn vollinstallation_und_wieder_weg() {
        let pc = pc();
        einrichten(&pc.u, &pc.auftrag(Art::Voll), &pc.exe).unwrap();
        let ziel = pc.ziel();
        assert_eq!(fs::read(ziel.join(EXE)).unwrap(), b"neue exe");
        assert!(ziel.join("addon/main.js").is_file() && ziel.join("addon/icon.ico").is_file());
        assert_eq!(pc.zeigt_auf(&pc.u.desktop.join("RL Hub Ultimate.lnk")), ziel.join(EXE));
        assert!(pc.u.startmenue.join("RL Hub Ultimate.lnk").is_file());
        assert_eq!(pc.zeigt_auf(&pc.u.desktop.join("RL Career Hub.lnk")), pc.hub, "der normale Hub bleibt, wie er ist");
        assert_eq!(vorhandene(&pc.u).unwrap().0, ziel);

        entfernen(&pc.u, &ziel).unwrap();
        assert!(!ziel.exists());
        assert!(!pc.u.desktop.join("RL Hub Ultimate.lnk").exists() && !pc.u.startmenue.join("RL Hub Ultimate.lnk").exists());
        assert!(vorhandene(&pc.u).is_none() && pc.hub.is_file());
    }

    #[test]
    fn erweiterung_behaelt_name_und_symbol_und_kommt_sauber_zurueck() {
        let pc = pc();
        let leiste = pc.u.taskleiste.join("RL Career Hub.lnk");
        einrichten(&pc.u, &pc.auftrag(Art::Erweiterung), &pc.exe).unwrap();
        for lnk in [&pc.u.desktop.join("RL Career Hub.lnk"), &leiste] {
            let z = verknuepfung::lesen(lnk).unwrap();
            assert_eq!((z.programm, z.symbol), (pc.ziel().join(EXE), pc.hub.clone()));
        }
        assert!(!pc.u.desktop.join("RL Hub Ultimate.lnk").exists());
        entfernen(&pc.u, &pc.ziel()).unwrap();
        assert_eq!(pc.zeigt_auf(&pc.u.desktop.join("RL Career Hub.lnk")), pc.hub);
        assert_eq!(verknuepfung::lesen(&leiste).unwrap().argumente, "--eigene");
    }

    #[test]
    fn umstellen_in_beide_richtungen() {
        let pc = pc();
        let hub_lnk = pc.u.desktop.join("RL Career Hub.lnk");
        einrichten(&pc.u, &pc.auftrag(Art::Erweiterung), &pc.exe).unwrap();
        einrichten(&pc.u, &pc.auftrag(Art::Voll), &pc.exe).unwrap();
        assert_eq!(pc.zeigt_auf(&hub_lnk), pc.hub);
        assert!(pc.u.desktop.join("RL Hub Ultimate.lnk").is_file());
        einrichten(&pc.u, &pc.auftrag(Art::Erweiterung), &pc.exe).unwrap();
        assert_eq!(pc.zeigt_auf(&hub_lnk), pc.ziel().join(EXE));
        assert!(!pc.u.desktop.join("RL Hub Ultimate.lnk").exists());
        entfernen(&pc.u, &pc.ziel()).unwrap();
        assert_eq!(pc.zeigt_auf(&hub_lnk), pc.hub);
    }

    #[test]
    fn erweiterung_ohne_verknuepfung_legt_eine_an() {
        let pc = pc();
        fs::remove_file(pc.u.desktop.join("RL Career Hub.lnk")).unwrap();
        fs::remove_file(pc.u.taskleiste.join("RL Career Hub.lnk")).unwrap();
        einrichten(&pc.u, &pc.auftrag(Art::Erweiterung), &pc.exe).unwrap();
        let lnk = pc.u.startmenue.join("RL Career Hub.lnk");
        assert_eq!(pc.zeigt_auf(&lnk), pc.ziel().join(EXE));
        entfernen(&pc.u, &pc.ziel()).unwrap();
        assert_eq!(pc.zeigt_auf(&lnk), pc.hub, "der Hub bleibt erreichbar");
    }

    #[test]
    fn anderer_ordner_zieht_um() {
        let pc = pc();
        einrichten(&pc.u, &pc.auftrag(Art::Voll), &pc.exe).unwrap();
        let neu = pc.ordner.path().join("Woanders");
        einrichten(&pc.u, &Auftrag { ordner: neu.clone(), ..pc.auftrag(Art::Voll) }, &pc.exe).unwrap();
        assert!(!pc.ziel().exists() && neu.join(EXE).is_file());
        assert_eq!(pc.zeigt_auf(&pc.u.desktop.join("RL Hub Ultimate.lnk")), neu.join(EXE));
    }

    #[test]
    fn fremde_dateien_und_eigene_aenderungen_bleiben() {
        let pc = pc();
        einrichten(&pc.u, &pc.auftrag(Art::Voll), &pc.exe).unwrap();
        fs::write(pc.ziel().join("Notizen.txt"), b"meins").unwrap();
        let lnk = pc.u.desktop.join("RL Hub Ultimate.lnk");
        verknuepfung::schreiben(&lnk, &Ziel::neu(&pc.hub, &pc.hub)).unwrap();
        entfernen(&pc.u, &pc.ziel()).unwrap();
        assert!(pc.ziel().join("Notizen.txt").is_file() && !pc.ziel().join(EXE).exists());
        assert_eq!(pc.zeigt_auf(&lnk), pc.hub);
    }

    #[test]
    fn scheitern_laesst_nichts_halbes_zurueck() {
        let pc = pc();
        let fehlt = pc.ordner.path().join("gibt es nicht.exe");
        assert!(einrichten(&pc.u, &pc.auftrag(Art::Erweiterung), &fehlt).is_err());
        assert!(!pc.ziel().exists() && vorhandene(&pc.u).is_none());
        assert_eq!(pc.zeigt_auf(&pc.u.desktop.join("RL Career Hub.lnk")), pc.hub);
    }

    #[test]
    fn scheitert_der_umzug_laeuft_die_alte_installation_weiter() {
        for art in [Art::Voll, Art::Erweiterung] {
            let pc = pc();
            einrichten(&pc.u, &pc.auftrag(art), &pc.exe).unwrap();
            let neu = pc.ordner.path().join("Woanders");
            let fehlt = pc.ordner.path().join("gibt es nicht.exe");
            assert!(einrichten(&pc.u, &Auftrag { ordner: neu.clone(), ..pc.auftrag(Art::Voll) }, &fehlt).is_err());
            assert!(!neu.exists());
            let (ordner, stand) = vorhandene(&pc.u).unwrap();
            assert_eq!((ordner, stand.art), (pc.ziel(), art));
            assert!(pc.ziel().join(EXE).is_file() && pc.ziel().join("addon/main.js").is_file());
            let lnk = if art == Art::Voll { "RL Hub Ultimate.lnk" } else { "RL Career Hub.lnk" };
            assert_eq!(pc.zeigt_auf(&pc.u.desktop.join(lnk)), pc.ziel().join(EXE));
            entfernen(&pc.u, &pc.ziel()).unwrap();
            assert_eq!(pc.zeigt_auf(&pc.u.desktop.join("RL Career Hub.lnk")), pc.hub);
        }
    }

    #[test]
    fn halb_ausgepacktes_addon_bleibt_nicht_liegen() {
        let pc = pc();
        // Ein Ordner an der Stelle einer Addon-Datei lässt das Auspacken mittendrin scheitern.
        let (letzte, _) = ADDON[ADDON.len() - 1];
        fs::create_dir_all(pc.ziel().join("addon").join(letzte).join("x")).unwrap();
        assert!(einrichten(&pc.u, &pc.auftrag(Art::Voll), &pc.exe).is_err());
        assert!(!pc.ziel().join(EXE).exists() && !pc.ziel().join("addon/main.js").exists());
        assert!(vorhandene(&pc.u).is_none());
    }

    #[test]
    fn auffrischen_nach_update_raeumt_alte_addon_dateien_weg() {
        let pc = pc();
        einrichten(&pc.u, &pc.auftrag(Art::Voll), &pc.exe).unwrap();
        let mut stand = lesen(&pc.ziel()).unwrap();
        stand.version = "0.0.1".into();
        stand.dateien.push("addon/frueher.js".into());
        speichern(&pc.ziel(), &stand).unwrap();
        fs::write(pc.ziel().join("addon/frueher.js"), b"").unwrap();
        fs::write(pc.ziel().join("addon/main.js"), b"alt").unwrap();
        auffrischen(&pc.u, &pc.ziel()).unwrap();
        let neu = lesen(&pc.ziel()).unwrap();
        assert_eq!((neu.version.as_str(), neu.art), (env!("CARGO_PKG_VERSION"), Art::Voll));
        assert!(!pc.ziel().join("addon/frueher.js").exists());
        assert_ne!(fs::read(pc.ziel().join("addon/main.js")).unwrap(), b"alt");
        entfernen(&pc.u, &pc.ziel()).unwrap();
        assert!(!pc.ziel().exists());
    }

    #[test]
    fn neue_hub_verknuepfung_wird_wieder_erweitert() {
        let pc = pc();
        einrichten(&pc.u, &pc.auftrag(Art::Erweiterung), &pc.exe).unwrap();
        let lnk = pc.u.desktop.join("RL Career Hub.lnk");
        verknuepfung::schreiben(&lnk, &Ziel::neu(&pc.hub, &pc.hub)).unwrap();
        erweiterung_auffrischen(&pc.ziel());
        assert_eq!(pc.zeigt_auf(&lnk), pc.ziel().join(EXE));
    }

    #[test]
    fn ersetzen_rollt_zurueck() {
        let ordner = tempfile::tempdir().unwrap();
        let ziel = ordner.path().join("a.exe");
        fs::write(&ziel, b"alt").unwrap();
        assert!(ersetzen(&ziel, &ordner.path().join("fehlt")).is_err());
        assert_eq!(fs::read(&ziel).unwrap(), b"alt");
    }

    #[test]
    fn laufende_exe_tauschen_und_zurueckholen() {
        let ordner = tempfile::tempdir().unwrap();
        let (exe, neu) = (ordner.path().join("a.exe"), ordner.path().join("neu"));
        let ping = verknuepfung::system32("ping.exe");
        fs::copy(&ping, &exe).unwrap();
        fs::write(&neu, b"neu").unwrap();
        let mut laeuft = std::process::Command::new(&exe).args(["-n", "60", "127.0.0.1"]).stdout(std::process::Stdio::null()).spawn().unwrap();
        for verschwunden in [false, true] {
            tauschen(&exe, &neu).unwrap();
            assert_eq!(fs::read(&exe).unwrap(), b"neu");
            if verschwunden {
                fs::remove_file(&exe).unwrap();
            }
            zurueckholen(&exe).unwrap();
            assert_eq!(fs::read(&exe).unwrap(), fs::read(&ping).unwrap());
        }
        let noch_an = laeuft.try_wait().unwrap().is_none();
        laeuft.kill().unwrap();
        laeuft.wait().unwrap();
        assert!(noch_an, "die Probe muss bis zum Ende laufen");
    }

    #[test]
    fn beschreibbar_raeumt_auf() {
        let ordner = tempfile::tempdir().unwrap();
        let tief = ordner.path().join("a").join("b");
        assert!(beschreibbar(&tief));
        assert!(!ordner.path().join("a").exists());
        assert!(!beschreibbar(Path::new("relativ")));
        assert!(!beschreibbar(Path::new(r"Z:\gibt\es\nicht")));
    }
}
