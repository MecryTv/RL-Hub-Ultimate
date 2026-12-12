//! Texte in den sechs Sprachen des Hubs. Schlüssel ist der englische Text.

use std::collections::HashMap;
use std::sync::LazyLock;

/// Reihenfolge der Übersetzungen in `texte.json`, Englisch steht im Schlüssel.
const CODES: [&str; 5] = ["de", "es", "pt", "fr", "ar"];
pub const SPRACHEN: [(&str, &str); 6] = [("en", "English"), ("es", "Español"), ("pt", "Português (Brasil)"), ("fr", "Français"), ("de", "Deutsch"), ("ar", "العربية")];

static TEXTE: LazyLock<HashMap<String, [String; 5]>> = LazyLock::new(|| serde_json::from_str(include_str!("texte.json")).expect("texte.json"));

pub fn t(sprache: &str, schluessel: &str) -> String {
    CODES
        .iter()
        .position(|c| *c == sprache)
        .and_then(|i| TEXTE.get(schluessel).map(|z| z[i].clone()))
        .unwrap_or_else(|| schluessel.to_owned())
}

pub fn gueltig(code: &str) -> Option<&'static str> {
    SPRACHEN.iter().map(|(c, _)| *c).find(|c| *c == code)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uebersetzungen_sind_vollstaendig() {
        for (schluessel, zeile) in TEXTE.iter() {
            for text in zeile {
                assert!(!text.trim().is_empty(), "{schluessel}");
                assert_eq!(text.contains("{0}"), schluessel.contains("{0}"), "{schluessel}");
            }
        }
    }

    #[test]
    fn jeder_verwendete_text_ist_uebersetzt() {
        let quellen = [include_str!("../ui/fenster.slint"), include_str!("ablauf.rs"), include_str!("fenster.rs"), include_str!("main.rs")].concat();
        let benutzt = |k: &str| quellen.contains(&format!("\"{k}\""));
        for schluessel in TEXTE.keys() {
            assert!(benutzt(schluessel), "nicht mehr benutzt: {schluessel}");
        }
        for stueck in include_str!("../ui/fenster.slint").split("T.s(\"").skip(1) {
            let schluessel = stueck.split('"').next().unwrap();
            assert!(TEXTE.contains_key(schluessel), "fehlt: {schluessel}");
        }
    }

    #[test]
    fn unbekanntes_bleibt_englisch() {
        assert_eq!(t("de", "Next"), "Weiter");
        assert_eq!(t("ar", "Next"), "التالي");
        assert_eq!(t("en", "Next"), "Next");
        assert_eq!(t("xx", "Next"), "Next");
        assert_eq!(gueltig("xx"), None);
    }
}
