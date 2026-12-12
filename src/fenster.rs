//! Verbindet die Fenster aus `ui/fenster.slint` mit dem Ablauf. Gearbeitet wird in einem eigenen Thread.

use crate::ablauf::{self, Grund, Plan};
use crate::aktualisierung;
use crate::bestandteile::{BAKKESMOD, HUB};
use crate::hub;
use crate::installation::{self, Art, Auftrag, EXE, Umgebung};
use crate::laden::{self, Fehler};
use crate::texte::{self, SPRACHEN};
use slint::{CloseRequestResponse, ComponentHandle, Global, ModelRc, PlatformError, SharedString, VecModel};
use std::cell::{Cell, RefCell};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::rc::Rc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Dwm::{DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND, DwmSetWindowAttribute};
use windows::Win32::System::Com::{CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, CoCreateInstance, CoInitializeEx, CoTaskMemFree};
use windows::Win32::UI::Shell::{FOS_FORCEFILESYSTEM, FOS_PICKFOLDERS, FileOpenDialog, IFileOpenDialog, SIGDN_FILESYSPATH};

slint::include_modules!();

fn texte_setzen<C: ComponentHandle>(fenster: &C, sprache: &str)
where
    for<'a> T<'a>: Global<'a, C>,
{
    let global = fenster.global::<T>();
    global.on_t(|sprache, schluessel| texte::t(&sprache, &schluessel).into());
    global.set_sprache(sprache.into());
}

/// Runde Ecken wie bei jedem anderen Fenster. Windows 10 kennt das nicht, dort bleiben sie eckig.
fn runde_ecken(fenster: &slint::Window) {
    use raw_window_handle::{HasWindowHandle, RawWindowHandle};
    let griff = fenster.window_handle();
    if let Ok(RawWindowHandle::Win32(h)) = griff.window_handle().map(|h| h.as_raw()) {
        let rund = DWMWCP_ROUND;
        // SAFETY: Das Fenster lebt, übergeben wird ein einzelner Wert mit passender Größe.
        let _ = unsafe { DwmSetWindowAttribute(HWND(h.hwnd.get() as *mut _), DWMWA_WINDOW_CORNER_PREFERENCE, (&raw const rund).cast(), size_of_val(&rund) as u32) };
    }
}

fn zeigen<C: ComponentHandle + 'static>(fenster: &C) -> Result<(), PlatformError> {
    fenster.show()?;
    let schwach = fenster.as_weak();
    let _ = slint::invoke_from_event_loop(move || {
        if let Some(f) = schwach.upgrade() {
            runde_ecken(f.window());
        }
    });
    slint::run_event_loop()
}

fn liste(sprache: &str, schluessel: &[&str], aktuell: usize) -> ModelRc<Schritt> {
    let schritte = schluessel.iter().enumerate().map(|(i, s)| Schritt { text: texte::t(sprache, s).into(), stand: if i < aktuell { 2 } else { i32::from(i == aktuell) } });
    ModelRc::new(VecModel::from_iter(schritte))
}

/// Anteil am ganzen Balken. Der große Download bekommt den größten Teil.
fn gesamt(schluessel: &[&str], schritt: usize, anteil: f32) -> f32 {
    let gewicht = |s: &&str| if *s == "Downloading RL Career Hub" || *s == "Downloading" { 8.0 } else { 1.0 };
    let summe: f32 = schluessel.iter().map(gewicht).sum();
    let davor: f32 = schluessel[..schritt].iter().map(gewicht).sum();
    (davor + schluessel.get(schritt).map_or(0.0, gewicht) * anteil) / summe
}

fn fehlertext(sprache: &str, grund: &Grund) -> (String, String) {
    let (titel, text) = match grund {
        Grund::Laden(Fehler::Verbindung(_)) => ("The download was interrupted", "Check your internet connection. The setup picks up where it left off."),
        Grund::Laden(Fehler::Fehlt) => ("That didn't work", "The download is no longer available. Look for a newer version of RL Hub Ultimate on GitHub."),
        Grund::Laden(Fehler::Pruefsumme) => ("That didn't work", "The downloaded file is damaged and was not opened."),
        Grund::HubLaeuft => ("That didn't work", "Please close RL Career Hub and try again."),
        Grund::Laden(Fehler::Datei(e)) | Grund::Sonst(e) => ("That didn't work", e.as_str()),
        Grund::Laden(Fehler::Abgebrochen) => ("That didn't work", ""),
    };
    (texte::t(sprache, titel), texte::t(sprache, text))
}

fn ordner_waehlen(start: &Path) -> Option<PathBuf> {
    // SAFETY: Übliche COM-Nutzung im Fenster-Thread, der zurückgegebene Text wird hier freigegeben.
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let dialog: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER).ok()?;
        dialog.SetOptions(FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM).ok()?;
        if let Some(da) = start.ancestors().find(|p| p.is_dir())
            && let Ok(stelle) = windows::Win32::UI::Shell::SHCreateItemFromParsingName(&windows::core::HSTRING::from(da), None)
        {
            let stelle: windows::Win32::UI::Shell::IShellItem = stelle;
            let _ = dialog.SetFolder(&stelle);
        }
        dialog.Show(None::<HWND>).ok()?;
        let name = dialog.GetResult().ok()?.GetDisplayName(SIGDN_FILESYSPATH).ok()?;
        let pfad = name.to_string().ok().map(PathBuf::from);
        CoTaskMemFree(Some(name.0 as *const _));
        pfad
    }
}

/// Wir legen immer einen eigenen Ordner an, damit beim Entfernen nichts Fremdes dazwischenliegt.
fn mit_eigenem_ordner(gewaehlt: PathBuf) -> PathBuf {
    if gewaehlt.file_name().is_some_and(|n| n.eq_ignore_ascii_case("RL Hub Ultimate")) { gewaehlt } else { gewaehlt.join("RL Hub Ultimate") }
}

fn vorgabe(u: &Umgebung, plan: &Plan) -> PathBuf {
    let neben_hub = || plan.hub.as_ref()?.exe.parent()?.parent().map(|p| p.join("RL Hub Ultimate")).filter(|p| installation::beschreibbar(p));
    installation::vorhandene(u)
        .map(|(ordner, _)| ordner)
        .or_else(neben_hub)
        .unwrap_or_else(|| PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join(r"Programs\RL Hub Ultimate"))
}

fn teile(sprache: &str, plan: &Plan) -> ModelRc<Teil> {
    let mb = |groesse: u64| texte::t(sprache, "will be downloaded, {0} MB").replace("{0}", &(groesse as f64 / 1e6).round().to_string());
    let da = texte::t(sprache, "already there");
    let hub = match (&plan.hub, plan.hub_laden) {
        (Some(f), false) => format!("{da}, {}", f.exe.parent().unwrap_or(Path::new("")).display()),
        _ => mb(HUB.groesse),
    };
    let bakkes = if plan.bakkesmod_laden { mb(BAKKESMOD.groesse) } else { da.clone() };
    ModelRc::new(VecModel::from(vec![
        Teil { name: "RL Career Hub".into(), stand: hub.into(), da: !plan.hub_laden },
        Teil { name: "BakkesMod".into(), stand: bakkes.into(), da: !plan.bakkesmod_laden },
    ]))
}

fn assistent_bauen(u: &Umgebung, plan: &Plan, sprache: &str) -> Result<(Assistent, Rc<RefCell<PathBuf>>), PlatformError> {
    let f = Assistent::new()?;
    texte_setzen(&f, sprache);
    let ordner = Rc::new(RefCell::new(vorgabe(u, plan)));
    f.set_hub_da(plan.hub.is_some());
    f.set_erweiterung(plan.hub.is_some() && installation::vorhandene(u).is_some_and(|(_, i)| i.art == Art::Erweiterung));
    f.set_ordner(ordner.borrow().to_string_lossy().as_ref().into());
    f.set_ordner_gut(installation::beschreibbar(&ordner.borrow()));
    f.set_teile(teile(sprache, plan));
    f.set_sprachen(ModelRc::new(VecModel::from_iter(SPRACHEN.iter().map(|(_, n)| SharedString::from(*n)))));
    f.set_sprache_nr(SPRACHEN.iter().position(|(c, _)| *c == sprache).unwrap_or(0) as i32);
    Ok((f, ordner))
}

/// Gibt den Installationsordner zurück, wenn danach gestartet werden soll.
/// Beginnt immer auf Englisch, die erste Frage ist die Sprache.
pub fn assistent() -> Result<Option<PathBuf>, PlatformError> {
    let u = Arc::new(Umgebung::echt().ok_or_else(|| PlatformError::from("Desktop"))?);
    let plan = Arc::new(ablauf::planen());
    let (f, ordner) = assistent_bauen(&u, &plan, "en")?;
    let abbruch = Arc::new(AtomicBool::new(false));
    let starten = Rc::new(Cell::new(false));

    f.on_ordner_waehlen({
        let (schwach, ordner) = (f.as_weak(), ordner.clone());
        move || {
            let f = schwach.unwrap();
            let bisher = ordner.borrow().clone();
            if let Some(neu) = ordner_waehlen(&bisher).map(mit_eigenem_ordner) {
                f.set_ordner(neu.to_string_lossy().as_ref().into());
                f.set_ordner_gut(installation::beschreibbar(&neu));
                *ordner.borrow_mut() = neu;
            }
        }
    });
    f.on_sprache_gewaehlt({
        let (schwach, plan) = (f.as_weak(), plan.clone());
        move |i| {
            let (f, (code, _)) = (schwach.unwrap(), SPRACHEN[i as usize]);
            f.global::<T>().set_sprache(code.into());
            f.set_teile(teile(code, &plan));
        }
    });
    f.on_abbrechen({
        let (schwach, abbruch) = (f.as_weak(), abbruch.clone());
        move || {
            let f = schwach.unwrap();
            if f.get_seite() == "lauf" {
                abbruch.store(true, Ordering::Relaxed);
            } else {
                let _ = f.hide();
            }
        }
    });
    // Alt+F4 und die Taskleiste dürfen eine laufende Installation nicht abwürgen.
    f.window().on_close_requested({
        let schwach = f.as_weak();
        move || {
            let f = schwach.unwrap();
            if f.get_seite() != "lauf" {
                return CloseRequestResponse::HideWindow;
            }
            if f.get_abbrechbar() {
                f.invoke_abbrechen();
            }
            CloseRequestResponse::KeepWindowShown
        }
    });
    f.on_fertigstellen({
        let (schwach, starten) = (f.as_weak(), starten.clone());
        move || {
            let f = schwach.unwrap();
            starten.set(f.get_jetzt_starten());
            let _ = f.hide();
        }
    });
    f.on_installieren({
        let (schwach, ordner) = (f.as_weak(), ordner.clone());
        move || {
            let f = schwach.unwrap();
            let sprache = f.global::<T>().get_sprache().to_string();
            let mut auftrag = Auftrag {
                ordner: ordner.borrow().clone(),
                art: if f.get_erweiterung() { Art::Erweiterung } else { Art::Voll },
                hub: plan.hub.as_ref().map(|h| h.exe.clone()).unwrap_or_default(),
                desktop: f.get_desktop(),
                startmenue: f.get_startmenue(),
                sprache: sprache.clone(),
            };
            let schritte = plan.schritte(auftrag.art);
            abbruch.store(false, Ordering::Relaxed);
            f.set_schritte(liste(&sprache, &schritte, 0));
            f.set_anteil(0.0);
            f.set_abbrechbar(plan.hub_laden);
            f.set_seite("lauf".into());
            let (u, plan, abbruch, schwach) = (u.clone(), plan.clone(), abbruch.clone(), f.as_weak());
            std::thread::spawn(move || {
                let stand = Mutex::new((usize::MAX, -1.0f32));
                let melde = |schritt: usize, anteil: f32| {
                    let ganz = gesamt(&schritte, schritt, anteil);
                    let mut s = stand.lock().unwrap();
                    let neuer_schritt = s.0 != schritt;
                    if !neuer_schritt && ganz - s.1 < 0.002 {
                        return;
                    }
                    *s = (schritt, ganz);
                    let (texte, sprache) = (schritte.clone(), sprache.clone());
                    let _ = schwach.upgrade_in_event_loop(move |f| {
                        if neuer_schritt {
                            f.set_schritte(liste(&sprache, &texte, schritt));
                            f.set_abbrechbar(texte[schritt] == "Downloading RL Career Hub");
                        }
                        f.set_anteil(ganz);
                    });
                };
                let ergebnis = ablauf::installieren(&u, &plan, &mut auftrag, &abbruch, &melde);
                let _ = schwach.upgrade_in_event_loop(move |f| match ergebnis {
                    Ok(hinweise) => {
                        f.set_hinweise(hinweise.iter().map(|h| texte::t(&sprache, h)).collect::<Vec<_>>().join("\n").into());
                        f.set_seite("fertig".into());
                    }
                    Err(Grund::Laden(Fehler::Abgebrochen)) => {
                        let _ = f.hide();
                    }
                    Err(grund) => {
                        let (titel, text) = fehlertext(&sprache, &grund);
                        f.set_fehler_titel(titel.into());
                        f.set_fehler_text(text.into());
                        f.set_seite("fehler".into());
                    }
                });
            });
        }
    });
    zeigen(&f)?;
    Ok(starten.get().then(|| ordner.borrow().clone()))
}

fn klein(sprache: &str) -> Result<Klein, PlatformError> {
    let f = Klein::new()?;
    texte_setzen(&f, sprache);
    let schwach = f.as_weak();
    f.on_nein_gedrueckt(move || {
        let _ = schwach.unwrap().hide();
    });
    let schwach = f.as_weak();
    f.window().on_close_requested(move || if schwach.unwrap().get_laeuft() { CloseRequestResponse::KeepWindowShown } else { CloseRequestResponse::HideWindow });
    Ok(f)
}

fn meldung(f: &Klein, sprache: &str, titel: &str, text: &str, ja: &str) {
    f.set_titel(texte::t(sprache, titel).into());
    f.set_text(texte::t(sprache, text).into());
    f.set_ja(texte::t(sprache, ja).into());
    f.set_nein(if ja == "Close" { "".into() } else { texte::t(sprache, "Close").into() });
    f.set_laeuft(false);
}

fn arbeitet(f: &Klein, sprache: &str, titel: &str, schritte: &[&str]) {
    f.set_titel(texte::t(sprache, titel).into());
    f.set_text(texte::t(sprache, "It restarts on its own afterwards.").into());
    f.set_schritte(liste(sprache, schritte, 0));
    f.set_anteil(0.0);
    f.set_laeuft(true);
}

fn fortschritt(schwach: slint::Weak<Klein>, sprache: String, schritte: &'static [&'static str]) -> impl Fn(usize, f32) {
    let stand = Mutex::new(usize::MAX);
    move |schritt, anteil| {
        let neuer_schritt = std::mem::replace(&mut *stand.lock().unwrap(), schritt) != schritt;
        let (ganz, sprache) = (gesamt(schritte, schritt, anteil), sprache.clone());
        let _ = schwach.upgrade_in_event_loop(move |f| {
            if neuer_schritt {
                f.set_schritte(liste(&sprache, schritte, schritt));
            }
            f.set_anteil(ganz);
        });
    }
}

const UPDATE: &[&str] = &["Downloading", "Installing the update", "Restarting"];
const HUB_UPDATE: &[&str] = &["Downloading RL Career Hub", "Setting up RL Career Hub"];

/// `Ok(false)`: Es gibt nichts Neueres.
fn aktualisieren(ordner: &Path, melde: &dyn Fn(usize, f32)) -> Result<bool, Grund> {
    melde(0, 0.0);
    let Some(release) = aktualisierung::neuestes()? else { return Ok(false) };
    let neu = ablauf::zwischenlager().join("RL-Hub-Ultimate-Setup.exe");
    laden::laden(&release.url, release.groesse, &release.sha256, &neu, &AtomicBool::new(false), &|n| melde(0, n as f32 / release.groesse as f32))?;
    let halten = laden::gesichert(&neu, &release.sha256)?;
    if !hub::ende_abwarten(Duration::from_secs(30)) {
        return Err(Grund::HubLaeuft);
    }
    melde(1, 0.0);
    let exe = ordner.join(EXE);
    installation::tauschen(&exe, &neu)?;
    drop(halten);
    // Das neue Programm packt sein eigenes Addon aus. Klappt das nicht, kommt das alte zurück.
    if !Command::new(&exe).arg("--auffrischen").status().is_ok_and(|s| s.success()) {
        installation::zurueckholen(&exe)?;
        if let Some(u) = Umgebung::echt() {
            installation::auffrischen(&u, ordner)?;
        }
        return Err(Grund::Sonst(String::new()));
    }
    let _ = std::fs::remove_dir_all(ablauf::zwischenlager());
    melde(2, 1.0);
    Ok(true)
}

/// Lädt und tauscht, zeigt dabei das Update-Fenster. `true`: neu starten.
pub fn update(ordner: PathBuf, sprache: &str) -> Result<bool, PlatformError> {
    let f = klein(sprache)?;
    let fertig = Rc::new(Cell::new(false));
    let los = {
        let (schwach, sprache) = (f.as_weak(), sprache.to_owned());
        move || {
            arbeitet(&schwach.unwrap(), &sprache, "RL Hub Ultimate is being updated", UPDATE);
            let (ordner, schwach, sprache) = (ordner.clone(), schwach.clone(), sprache.clone());
            std::thread::spawn(move || {
                let ergebnis = aktualisieren(&ordner, &fortschritt(schwach.clone(), sprache.clone(), UPDATE));
                let _ = schwach.upgrade_in_event_loop(move |f| match ergebnis {
                    Ok(true) => f.invoke_ja_gedrueckt(),
                    Ok(false) => meldung(&f, &sprache, "RL Hub Ultimate is up to date", "", "Close"),
                    Err(Grund::Laden(Fehler::Verbindung(_))) => {
                        meldung(&f, &sprache, "The update could not be loaded", "GitHub can't be reached right now. Your version keeps working.", "Try again");
                    }
                    Err(grund) => {
                        let (_, text) = fehlertext(&sprache, &grund);
                        meldung(&f, &sprache, "That didn't work", &text, "Try again");
                    }
                });
            });
        }
    };
    f.on_ja_gedrueckt({
        let (schwach, fertig, los) = (f.as_weak(), fertig.clone(), los.clone());
        move || {
            let f = schwach.unwrap();
            if f.get_laeuft() {
                fertig.set(true);
                let _ = f.hide();
            } else if f.get_nein().is_empty() {
                let _ = f.hide();
            } else {
                los();
            }
        }
    });
    los();
    zeigen(&f)?;
    Ok(fertig.get())
}

/// Zieht den RL Career Hub auf die getestete Version nach. Klappt es nicht, läuft eben der alte weiter.
pub fn hub_update(ordner: PathBuf, sprache: &str) -> Result<(), PlatformError> {
    let f = klein(sprache)?;
    arbeitet(&f, sprache, "RL Career Hub is being updated", HUB_UPDATE);
    let (schwach, sprache) = (f.as_weak(), sprache.to_owned());
    std::thread::spawn(move || {
        let _ = ablauf::hub_einrichten(&ordner, &AtomicBool::new(false), &fortschritt(schwach.clone(), sprache, HUB_UPDATE));
        let _ = schwach.upgrade_in_event_loop(|f| {
            let _ = f.hide();
        });
    });
    zeigen(&f)
}

pub fn entfernen(ordner: PathBuf, sprache: &str) -> Result<(), PlatformError> {
    let f = klein(sprache)?;
    f.set_titel(texte::t(sprache, "Remove RL Hub Ultimate?").into());
    f.set_text(texte::t(sprache, "RL Career Hub, BakkesMod and your saves stay.").into());
    f.set_nein(texte::t(sprache, "Cancel").into());
    f.set_ja(texte::t(sprache, "Remove").into());
    let (schwach, sprache, entfernt) = (f.as_weak(), sprache.to_owned(), Cell::new(false));
    f.on_ja_gedrueckt(move || {
        let f = schwach.unwrap();
        if entfernt.replace(true) {
            let _ = f.hide();
            return;
        }
        let gut = Umgebung::echt().is_some_and(|u| installation::entfernen(&u, &ordner).is_ok());
        let text = if gut { "RL Career Hub, BakkesMod and your saves stay." } else { "Some files could not be removed." };
        meldung(&f, &sprache, "RL Hub Ultimate was removed", text, "Close");
    });
    zeigen(&f)
}

/// Nur beim Entwickeln: zeichnet alle Seiten außerhalb des Bildschirms und speichert sie als Bild.
#[cfg(feature = "bilder")]
pub fn bilder(ziel: &Path) -> Result<(), PlatformError> {
    use crate::hub::Fund;
    std::fs::create_dir_all(ziel).unwrap();
    let speichern = |name: String, bild: slint::SharedPixelBuffer<slint::Rgba8Pixel>| {
        let mut pam = format!("P7\nWIDTH {}\nHEIGHT {}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", bild.width(), bild.height()).into_bytes();
        pam.extend(bild.as_bytes());
        std::fs::write(ziel.join(name + ".pam"), pam).unwrap();
    };
    let tmp = std::env::temp_dir().join("rlhu-bilder");
    let u = Umgebung { desktop: tmp.clone(), startmenue: tmp.clone(), taskleiste: tmp, eintrag: r"Software\RLHubUltimateBilder".into() };
    let leer = Plan { hub: None, hub_laden: true, bakkesmod_laden: true };
    let da = Plan { hub: Some(Fund { exe: r"D:\RLCareer\RL Career Hub\RL Career Hub.exe".into(), version: None }), hub_laden: false, bakkesmod_laden: false };
    for (sprache, _) in SPRACHEN {
        for (fall, plan, erweiterung, seiten) in [("neu", &leer, false, &["sprache", "ordner", "verknuepfungen", "lauf", "fehler", "fertig"][..]), ("da", &da, false, &["art", "ordner"][..]), ("erw", &da, true, &["art", "ordner", "fertig"][..])] {
            let (f, _) = assistent_bauen(&u, plan, sprache)?;
            f.set_erweiterung(erweiterung);
            f.window().set_position(slint::PhysicalPosition::new(-6000, -6000));
            f.show()?;
            for seite in seiten {
                f.set_seite((*seite).into());
                f.set_schritte(liste(sprache, &plan.schritte(Art::Voll), 1));
                f.set_anteil(0.62);
                let (titel, text) = fehlertext(sprache, &Grund::Laden(Fehler::Verbindung(String::new())));
                f.set_fehler_titel(titel.into());
                f.set_fehler_text(text.into());
                f.set_hinweise(if fall == "neu" { texte::t(sprache, "BakkesMod was not installed. Without it, match results are not counted. You can get it from bakkesmod.com.").into() } else { "".into() });
                speichern(format!("{fall}-{seite}-{sprache}"), f.window().take_snapshot()?);
            }
            f.hide()?;
        }
        for fall in ["update", "fehler"] {
            let f = klein(sprache)?;
            if fall == "update" {
                arbeitet(&f, sprache, "RL Hub Ultimate is being updated", UPDATE);
                f.set_anteil(0.4);
            } else {
                meldung(&f, sprache, "The update could not be loaded", "GitHub can't be reached right now. Your version keeps working.", "Try again");
            }
            f.window().set_position(slint::PhysicalPosition::new(-6000, -6000));
            f.show()?;
            speichern(format!("klein-{fall}-{sprache}"), f.window().take_snapshot()?);
            f.window().dispatch_event(slint::platform::WindowEvent::CloseRequested);
            assert_eq!(f.window().is_visible(), fall == "update", "während der Arbeit bleibt das Fenster offen");
            f.hide()?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use slint::Model;

    #[test]
    fn balken_laeuft_von_null_bis_eins() {
        let s = ["Downloading RL Career Hub", "Setting up RL Career Hub", "Setting up RL Hub Ultimate"];
        assert_eq!(gesamt(&s, 0, 0.0), 0.0);
        assert!((gesamt(&s, 0, 1.0) - 0.8).abs() < 1e-6);
        assert_eq!(gesamt(&s, 0, 1.0), gesamt(&s, 1, 0.0));
        assert!((gesamt(&s, 2, 1.0) - 1.0).abs() < 1e-6);
    }

    #[test]
    fn immer_ein_eigener_ordner() {
        assert_eq!(mit_eigenem_ordner(r"D:\Spiele".into()), PathBuf::from(r"D:\Spiele\RL Hub Ultimate"));
        assert_eq!(mit_eigenem_ordner(r"D:\rl hub ultimate".into()), PathBuf::from(r"D:\rl hub ultimate"));
    }

    #[test]
    fn schrittliste() {
        let l = liste("de", &["Downloading", "Restarting"], 1);
        let zeilen: Vec<_> = l.iter().map(|s| (s.text.to_string(), s.stand)).collect();
        assert_eq!(zeilen, [("Herunterladen".to_string(), 2), ("Neu starten".to_string(), 1)]);
    }
}
