//! Lädt eine Datei, setzt abgebrochene Downloads fort und gibt sie nur mit richtiger Prüfsumme frei.

use sha2::{Digest, Sha256};
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::os::windows::fs::OpenOptionsExt;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use ureq::tls::{RootCerts, TlsConfig, TlsProvider};

pub const KENNUNG: &str = "RL-Hub-Ultimate";

#[derive(Debug, PartialEq)]
pub enum Fehler {
    Abgebrochen,
    /// Kein Internet, Server nicht erreichbar, Verbindung weg. Ein neuer Versuch macht weiter.
    Verbindung(String),
    /// Die Adresse gibt es nicht mehr.
    Fehlt,
    Pruefsumme,
    Datei(String),
}

pub fn agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .user_agent(KENNUNG)
        // Verschlüsselung und Zertifikate von Windows
        .tls_config(TlsConfig::builder().provider(TlsProvider::NativeTls).root_certs(RootCerts::PlatformVerifier).build())
        .timeout_connect(Some(Duration::from_secs(15)))
        .timeout_recv_response(Some(Duration::from_secs(30)))
        // Gilt je Lesevorgang: Eine tote Verbindung endet, ein langsamer Download nicht.
        .timeout_per_read(Some(Duration::from_secs(30)))
        .build()
        .into()
}

pub fn pruefsumme(datei: &Path) -> std::io::Result<String> {
    let mut hash = Sha256::new();
    let mut quelle = File::open(datei)?;
    let mut stueck = vec![0; 64 * 1024];
    loop {
        match quelle.read(&mut stueck)? {
            0 => break,
            n => hash.update(&stueck[..n]),
        }
    }
    Ok(hash.finalize().iter().map(|b| format!("{b:02x}")).collect())
}

/// Hält die Datei bis zum Ende offen und für andere gesperrt, damit sie zwischen Prüfen und Ausführen niemand tauscht.
pub fn gesichert(datei: &Path, sha256: &str) -> Result<File, Fehler> {
    const NUR_LESEN_ERLAUBT: u32 = 1;
    let halten = OpenOptions::new().read(true).share_mode(NUR_LESEN_ERLAUBT).open(datei).map_err(|e| Fehler::Datei(e.to_string()))?;
    if pruefsumme(datei).map_err(|e| Fehler::Datei(e.to_string()))? != sha256 {
        return Err(Fehler::Pruefsumme);
    }
    Ok(halten)
}

pub fn laden(url: &str, groesse: u64, sha256: &str, ziel: &Path, abbruch: &AtomicBool, fortschritt: &dyn Fn(u64)) -> Result<(), Fehler> {
    let datei = |e: std::io::Error| Fehler::Datei(e.to_string());
    if ziel.is_file() && pruefsumme(ziel).is_ok_and(|s| s == sha256) {
        fortschritt(groesse);
        return Ok(());
    }
    fs::create_dir_all(ziel.parent().unwrap_or(Path::new("."))).map_err(datei)?;
    let teil = ziel.with_extension("teil");
    let mut da = fs::metadata(&teil).map_or(0, |m| m.len());
    if da > groesse {
        da = 0;
    }

    if da < groesse {
        let verbindung = |e| if matches!(e, ureq::Error::StatusCode(404)) { Fehler::Fehlt } else { Fehler::Verbindung(e.to_string()) };
        let mut anfrage = agent().get(url);
        if da > 0 {
            anfrage = anfrage.header("Range", format!("bytes={da}-"));
        }
        let mut antwort = anfrage.call().map_err(verbindung)?;
        // Ohne 206 schickt der Server alles von vorn.
        if antwort.status() != 206 {
            da = 0;
        }
        let mut raus = OpenOptions::new().create(true).write(true).append(da > 0).truncate(da == 0).open(&teil).map_err(datei)?;
        let mut strom = antwort.body_mut().with_config().limit(u64::MAX).reader();
        let mut stueck = vec![0; 64 * 1024];
        loop {
            if abbruch.load(Ordering::Relaxed) {
                return Err(Fehler::Abgebrochen);
            }
            let n = strom.read(&mut stueck).map_err(|e| Fehler::Verbindung(e.to_string()))?;
            if n == 0 {
                break;
            }
            raus.write_all(&stueck[..n]).map_err(datei)?;
            da += n as u64;
            fortschritt(da.min(groesse));
            if da > groesse {
                break;
            }
        }
        if da < groesse {
            return Err(Fehler::Verbindung("Verbindung abgebrochen".into()));
        }
    }

    if da != groesse || pruefsumme(&teil).map_err(datei)? != sha256 {
        let _ = fs::remove_file(&teil);
        return Err(Fehler::Pruefsumme);
    }
    fs::rename(&teil, ziel).map_err(datei)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;
    use std::io::{BufRead, BufReader};
    use std::net::TcpListener;
    use std::sync::mpsc;

    const INHALT: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";

    fn summe() -> String {
        Sha256::digest(INHALT).iter().map(|b| format!("{b:02x}")).collect()
    }

    /// Kleiner Server. `kappe`: so viele Bytes schickt er beim ersten Mal, dann bricht er ab.
    fn server(kappe: Option<usize>, kann_range: bool) -> (String, mpsc::Receiver<Option<usize>>) {
        let lauscher = TcpListener::bind("127.0.0.1:0").unwrap();
        let adresse = format!("http://{}/datei", lauscher.local_addr().unwrap());
        let (sender, empfaenger) = mpsc::channel();
        std::thread::spawn(move || {
            for (i, strom) in lauscher.incoming().enumerate() {
                let mut strom = strom.unwrap();
                let mut ab = None;
                for zeile in BufReader::new(&strom).lines() {
                    let zeile = zeile.unwrap();
                    if let Some(r) = zeile.to_ascii_lowercase().strip_prefix("range: bytes=") {
                        ab = r.trim_end_matches('-').parse::<usize>().ok();
                    }
                    if zeile.is_empty() {
                        break;
                    }
                }
                let _ = sender.send(ab);
                let start = if kann_range { ab.unwrap_or(0) } else { 0 };
                let status = if start > 0 { "206 Partial Content" } else { "200 OK" };
                let rest = &INHALT[start..];
                write!(strom, "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", rest.len()).unwrap();
                strom.write_all(&rest[..kappe.filter(|_| i == 0).unwrap_or(rest.len())]).unwrap();
            }
        });
        (adresse, empfaenger)
    }

    fn lauf(url: &str, summe: &str, ziel: &Path) -> Result<(), Fehler> {
        laden(url, INHALT.len() as u64, summe, ziel, &AtomicBool::new(false), &|_| {})
    }

    #[test]
    fn laedt_und_meldet_fortschritt() {
        let ordner = tempfile::tempdir().unwrap();
        let ziel = ordner.path().join("neu").join("x.exe");
        let (url, _) = server(None, true);
        let stand = Cell::new(0);
        laden(&url, INHALT.len() as u64, &summe(), &ziel, &AtomicBool::new(false), &|n| stand.set(n)).unwrap();
        assert_eq!(fs::read(&ziel).unwrap(), INHALT);
        assert_eq!(stand.get(), INHALT.len() as u64);
        assert!(!ziel.with_extension("teil").exists());
    }

    #[test]
    fn macht_nach_einem_abbruch_weiter() {
        let ordner = tempfile::tempdir().unwrap();
        let ziel = ordner.path().join("x.exe");
        let (url, anfragen) = server(Some(10), true);
        assert!(matches!(lauf(&url, &summe(), &ziel), Err(Fehler::Verbindung(_))));
        assert!(!ziel.exists());
        lauf(&url, &summe(), &ziel).unwrap();
        assert_eq!(fs::read(&ziel).unwrap(), INHALT);
        assert_eq!((anfragen.recv().unwrap(), anfragen.recv().unwrap()), (None, Some(10)));
    }

    #[test]
    fn faengt_von_vorn_an_wenn_der_server_nicht_fortsetzen_kann() {
        let ordner = tempfile::tempdir().unwrap();
        let ziel = ordner.path().join("x.exe");
        let (url, _) = server(Some(10), false);
        assert!(lauf(&url, &summe(), &ziel).is_err());
        lauf(&url, &summe(), &ziel).unwrap();
        assert_eq!(fs::read(&ziel).unwrap(), INHALT);
    }

    #[test]
    fn falsche_pruefsumme_gibt_nichts_frei() {
        let ordner = tempfile::tempdir().unwrap();
        let ziel = ordner.path().join("x.exe");
        let (url, _) = server(None, true);
        assert_eq!(lauf(&url, &"0".repeat(64), &ziel), Err(Fehler::Pruefsumme));
        assert!(!ziel.exists() && !ziel.with_extension("teil").exists());
    }

    #[test]
    fn abbrechen_und_kein_server() {
        let ordner = tempfile::tempdir().unwrap();
        let ziel = ordner.path().join("x.exe");
        let (url, _) = server(None, true);
        assert_eq!(laden(&url, INHALT.len() as u64, &summe(), &ziel, &AtomicBool::new(true), &|_| {}), Err(Fehler::Abgebrochen));
        assert!(matches!(lauf("http://127.0.0.1:1/x", &summe(), &ziel), Err(Fehler::Verbindung(_))));
    }

    #[test]
    fn verschwundene_datei_ist_kein_verbindungsfehler() {
        let ordner = tempfile::tempdir().unwrap();
        let lauscher = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/weg", lauscher.local_addr().unwrap());
        std::thread::spawn(move || {
            let (mut strom, _) = lauscher.accept().unwrap();
            let _ = BufReader::new(&strom).lines().map_while(Result::ok).find(|z| z.is_empty());
            strom.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").unwrap();
        });
        assert_eq!(lauf(&url, &summe(), &ordner.path().join("x.exe")), Err(Fehler::Fehlt));
    }

    #[test]
    fn gesicherte_datei_laesst_sich_nicht_tauschen() {
        let ordner = tempfile::tempdir().unwrap();
        let ziel = ordner.path().join("x.exe");
        fs::write(&ziel, INHALT).unwrap();
        assert_eq!(gesichert(&ziel, &"0".repeat(64)).err(), Some(Fehler::Pruefsumme));
        let halten = gesichert(&ziel, &summe()).unwrap();
        assert!(fs::write(&ziel, b"anderes").is_err() && fs::rename(&ziel, ordner.path().join("y")).is_err());
        assert_eq!(fs::read(&ziel).unwrap(), INHALT);
        drop(halten);
        fs::write(&ziel, b"anderes").unwrap();
    }

    #[test]
    fn schon_geladene_datei_wird_nicht_noch_einmal_geholt() {
        let ordner = tempfile::tempdir().unwrap();
        let ziel = ordner.path().join("x.exe");
        fs::write(&ziel, INHALT).unwrap();
        lauf("http://127.0.0.1:1/x", &summe(), &ziel).unwrap();
    }
}
