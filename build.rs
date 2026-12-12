use std::{env, fs, path::Path};

/// Schreibt eine Liste aller Dateien aus `addon/` samt Inhalt, damit die EXE sie beim Installieren auspacken kann.
fn addon_einbetten() {
    println!("cargo:rerun-if-changed=addon");
    let mut dateien: Vec<_> = fs::read_dir("addon").unwrap().map(|e| e.unwrap().path()).collect();
    dateien.sort();
    dateien.push("assets/icon.ico".into());
    let zeilen: String = dateien
        .iter()
        .map(|p| {
            let name = p.file_name().unwrap().to_str().unwrap();
            let voll = fs::canonicalize(p).unwrap();
            format!("    ({name:?}, include_bytes!({:?})),\n", voll.to_str().unwrap())
        })
        .collect();
    let ziel = Path::new(&env::var("OUT_DIR").unwrap()).join("addon.rs");
    fs::write(ziel, format!("pub static ADDON: &[(&str, &[u8])] = &[\n{zeilen}];\n")).unwrap();
}

fn main() {
    addon_einbetten();
    slint_build::compile("ui/fenster.slint").expect("Fenster übersetzen");
    println!("cargo:rerun-if-changed=assets/icon.ico");
    winresource::WindowsResource::new()
        .set_icon("assets/icon.ico")
        .set("ProductName", "RL Hub Ultimate")
        .set("FileDescription", "RL Hub Ultimate")
        .set("CompanyName", "MecryTv")
        .compile()
        .expect("Programmsymbol einbetten");
}
