//! Starts the hub with an open inspector and uses it to load the addon into the main process.
//! The inspector only listens on 127.0.0.1, and the addon closes it after one second.

use serde_json::{Value, json};
use std::io::{Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};
use tungstenite::{Message, WebSocket};

const FRIST: Duration = Duration::from_secs(30);
const PAUSE: Duration = Duration::from_millis(100);

pub fn ausdruck(addon: &Path) -> String {
    let main = json!(addon.join("main.js").to_string_lossy());
    let ordner = json!(addon.to_string_lossy());
    format!("process.mainModule ? process.mainModule.require({main}).attach({{ ordner: {ordner} }}) : 'wait'")
}

fn verbinden(port: u16) -> std::io::Result<TcpStream> {
    let strom = TcpStream::connect((Ipv4Addr::LOCALHOST, port))?;
    strom.set_read_timeout(Some(Duration::from_secs(5)))?;
    Ok(strom)
}

fn debugger_adresse(port: u16) -> Option<String> {
    let mut strom = verbinden(port).ok()?;
    write!(strom, "GET /json/list HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n").ok()?;
    let mut antwort = Vec::new();
    let mut stueck = [0; 4096];
    while let Ok(n) = strom.read(&mut stueck) {
        if n == 0 {
            break;
        }
        antwort.extend_from_slice(&stueck[..n]);
        if let Some(adresse) = adresse_aus(&String::from_utf8_lossy(&antwort)) {
            return Some(adresse);
        }
    }
    None
}

fn adresse_aus(antwort: &str) -> Option<String> {
    let liste: Value = serde_json::from_str(antwort.split_once("\r\n\r\n")?.1.trim()).ok()?;
    Some(liste[0]["webSocketDebuggerUrl"].as_str()?.to_owned())
}

fn auswerten(ws: &mut WebSocket<TcpStream>, id: u32, ausdruck: &str) -> Result<String, String> {
    let auftrag = json!({ "id": id, "method": "Runtime.evaluate",
        "params": { "expression": ausdruck, "includeCommandLineAPI": true, "returnByValue": true } });
    ws.send(Message::text(auftrag.to_string())).map_err(|e| e.to_string())?;
    loop {
        let Message::Text(text) = ws.read().map_err(|e| e.to_string())? else { continue };
        let antwort: Value = serde_json::from_str(&text).map_err(|e| e.to_string())?;
        if antwort["id"] != id {
            continue;
        }
        let fehler = &antwort["result"]["exceptionDetails"];
        if !fehler.is_null() {
            return Err(fehler["exception"]["description"].as_str().unwrap_or("Error in the addon").to_owned());
        }
        return Ok(antwort["result"]["result"]["value"].as_str().unwrap_or_default().to_owned());
    }
}

fn verbunden(port: u16, adresse: String) -> Result<WebSocket<TcpStream>, String> {
    let strom = verbinden(port).map_err(|e| e.to_string())?;
    tungstenite::client(adresse, strom).map(|(ws, _)| ws).map_err(|e| e.to_string())
}

/// Normally the addon does this. It must not stay open: any local program could run code in the hub through it.
fn inspector_schliessen(port: u16) {
    const ZU: &str = "setTimeout((i) => i.close(), 100, process.mainModule ? process.mainModule.require('inspector') : require('inspector')), 'ok'";
    if let Some(mut ws) = debugger_adresse(port).and_then(|a| verbunden(port, a).ok()) {
        let _ = auswerten(&mut ws, 1, ZU);
    }
}

/// Makes the hub lighter: no separate process for the network, and a function to free memory that `addon/sparsam.js` uses in quiet moments.
/// Measured with the hub's window and a real career: about a third less memory, at the same speed.
const SPARSAM: [&str; 2] = ["--enable-features=NetworkServiceInProcess2", "--js-flags=--expose-gc"];

/// `zusatz` are further arguments for the hub.
pub fn starten(hub: &Path, addon: &Path, zusatz: &[String]) -> Result<(), String> {
    let port = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).and_then(|l| l.local_addr()).map_err(|e| e.to_string())?.port();
    let mut kind = Command::new(hub)
        .arg(format!("--inspect=127.0.0.1:{port}"))
        .args(SPARSAM)
        .args(zusatz)
        .current_dir(hub.parent().unwrap_or(Path::new(".")))
        .env_remove("ELECTRON_RUN_AS_NODE")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("The hub could not be started: {e}"))?;

    let ergebnis = addon_laden(&mut kind, port, &ausdruck(addon));
    if ergebnis.is_err() {
        inspector_schliessen(port);
    }
    ergebnis
}

fn addon_laden(kind: &mut Child, port: u16, ausdruck: &str) -> Result<(), String> {
    let beginn = Instant::now();
    let mut letzter = String::from("The hub did not respond");
    let mut id = 0;
    while beginn.elapsed() < FRIST {
        if kind.try_wait().is_ok_and(|s| s.is_some()) {
            return Err("The hub closed again right away".into());
        }
        let Some(adresse) = debugger_adresse(port) else {
            std::thread::sleep(PAUSE);
            continue;
        };
        let mut ws = match verbunden(port, adresse) {
            Ok(ws) => ws,
            Err(e) => {
                letzter = e;
                std::thread::sleep(PAUSE);
                continue;
            }
        };
        while beginn.elapsed() < FRIST {
            id += 1;
            match auswerten(&mut ws, id, ausdruck) {
                Ok(s) if s == "ok" || s == "already loaded" => return Ok(()),
                Ok(_) => {}
                Err(e) => {
                    letzter = e;
                    break;
                }
            }
            std::thread::sleep(PAUSE);
        }
        std::thread::sleep(PAUSE);
    }
    Err(letzter)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pfade_landen_als_gueltige_zeichenketten_im_ausdruck() {
        let a = ausdruck(Path::new(r"D:\Spiele\Für 'mich'\addon"));
        assert!(a.contains(r#"require("D:\\Spiele\\Für 'mich'\\addon\\main.js")"#), "{a}");
        assert!(a.contains(r#"ordner: "D:\\Spiele\\Für 'mich'\\addon""#), "{a}");
    }

    /// Only on request, against a sample app: RLHU_PROBE=<exe> cargo test -- --ignored
    #[test]
    #[ignore = "needs RLHU_PROBE"]
    fn laedt_das_addon_in_eine_laufende_app() {
        let app = std::env::var_os("RLHU_PROBE").expect("RLHU_PROBE");
        starten(Path::new(&app), &Path::new(env!("CARGO_MANIFEST_DIR")).join("addon"), &[]).unwrap();
    }

    #[test]
    fn inspector_geht_auch_ohne_addon_wieder_zu() {
        let ordner = tempfile::tempdir().unwrap();
        let skript = ordner.path().join("app.js");
        std::fs::write(&skript, "setInterval(() => {}, 1000);").unwrap();
        let port = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap().local_addr().unwrap().port();
        let mut node = Command::new("node").arg(format!("--inspect=127.0.0.1:{port}")).arg(&skript).stderr(Stdio::null()).spawn().expect("node");
        let warten = |offen: bool| (0..100).any(|_| {
            std::thread::sleep(PAUSE);
            debugger_adresse(port).is_some() == offen
        });
        let (auf, zu) = (warten(true), {
            inspector_schliessen(port);
            warten(false)
        });
        let laeuft = node.try_wait().unwrap().is_none();
        node.kill().unwrap();
        node.wait().unwrap();
        assert_eq!((auf, zu, laeuft), (true, true, true));
    }

    #[test]
    fn adresse_erst_wenn_die_antwort_vollstaendig_ist() {
        let kopf = "HTTP/1.0 200 OK\r\nContent-Type: application/json\r\n\r\n";
        assert_eq!(adresse_aus(kopf), None);
        assert_eq!(adresse_aus(&format!("{kopf}[ {{ \"webSocketDebuggerUrl\": \"ws://127.0.0.1:9")), None);
        assert_eq!(
            adresse_aus(&format!("{kopf}[ {{ \"webSocketDebuggerUrl\": \"ws://127.0.0.1:9/a\" }} ]\n\n")),
            Some("ws://127.0.0.1:9/a".into())
        );
    }
}
