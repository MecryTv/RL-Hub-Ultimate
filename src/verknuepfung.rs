//! Reads and writes shortcuts (`.lnk`).

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use windows::Win32::System::Com::{CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, CoCreateInstance, CoInitializeEx, CoTaskMemFree, IPersistFile, STGM_READWRITE};
use windows::Win32::UI::Shell::{FOLDERID_CommonPrograms, FOLDERID_Desktop, FOLDERID_Programs, FOLDERID_PublicDesktop, FOLDERID_RoamingAppData, FOLDERID_System, IShellLinkW, KF_FLAG_DEFAULT, SHGetKnownFolderPath, ShellLink};
use windows::core::{GUID, HSTRING, Interface, Result};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Ziel {
    pub programm: PathBuf,
    pub argumente: String,
    pub ordner: PathBuf,
    pub symbol: PathBuf,
    pub symbol_nr: i32,
}

impl Ziel {
    pub fn neu(programm: &Path, symbol: &Path) -> Self {
        Self {
            programm: programm.into(),
            argumente: String::new(),
            ordner: programm.parent().unwrap_or(Path::new("")).into(),
            symbol: symbol.into(),
            symbol_nr: 0,
        }
    }
}

fn link() -> Result<IShellLinkW> {
    // SAFETY: initialising more than once on the same thread is allowed, and windows-rs manages the object.
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)
    }
}

fn text(puffer: &[u16]) -> String {
    String::from_utf16_lossy(&puffer[..puffer.iter().position(|&c| c == 0).unwrap_or(puffer.len())])
}

pub fn lesen(pfad: &Path) -> Result<Ziel> {
    let link = link()?;
    let (mut programm, mut argumente, mut ordner, mut symbol, mut symbol_nr) = ([0; 1024], [0; 1024], [0; 1024], [0; 1024], 0);
    // SAFETY: all buffers outlive the calls, and their length is passed along as a slice.
    unsafe {
        link.cast::<IPersistFile>()?.Load(&HSTRING::from(pfad), STGM_READWRITE)?;
        link.GetPath(&mut programm, std::ptr::null_mut(), 0)?;
        link.GetArguments(&mut argumente)?;
        link.GetWorkingDirectory(&mut ordner)?;
        link.GetIconLocation(&mut symbol, &mut symbol_nr)?;
    }
    Ok(Ziel {
        programm: text(&programm).into(),
        argumente: text(&argumente),
        ordner: text(&ordner).into(),
        symbol: text(&symbol).into(),
        symbol_nr,
    })
}

/// Changes an existing shortcut or creates it. Other properties of an existing one are kept.
pub fn schreiben(pfad: &Path, ziel: &Ziel) -> Result<()> {
    let link = link()?;
    let datei = link.cast::<IPersistFile>()?;
    // SAFETY: each HSTRING lives until its call ends.
    unsafe {
        if pfad.is_file() {
            datei.Load(&HSTRING::from(pfad), STGM_READWRITE)?;
        }
        link.SetPath(&HSTRING::from(ziel.programm.as_path()))?;
        link.SetArguments(&HSTRING::from(&ziel.argumente))?;
        link.SetWorkingDirectory(&HSTRING::from(ziel.ordner.as_path()))?;
        link.SetIconLocation(&HSTRING::from(ziel.symbol.as_path()), ziel.symbol_nr)?;
        datei.Save(&HSTRING::from(pfad), true)
    }
}

fn bekannter_ordner(id: &GUID) -> Option<PathBuf> {
    // SAFETY: Windows returns its own null-terminated buffer, which is freed here.
    unsafe {
        let roh = SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, None).ok()?;
        let pfad = roh.to_string().ok().map(PathBuf::from);
        CoTaskMemFree(Some(roh.0 as *const _));
        pfad
    }
}

pub fn desktop() -> Option<PathBuf> {
    bekannter_ordner(&FOLDERID_Desktop)
}

pub fn startmenue() -> Option<PathBuf> {
    bekannter_ordner(&FOLDERID_Programs)
}

pub fn taskleiste() -> Option<PathBuf> {
    Some(bekannter_ordner(&FOLDERID_RoamingAppData)?.join(r"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar"))
}

/// Desktop and start menu for all users. Only an administrator may change them.
pub fn fuer_alle() -> Vec<PathBuf> {
    [FOLDERID_PublicDesktop, FOLDERID_CommonPrograms].iter().filter_map(bekannter_ordner).collect()
}

/// Always use the full path for Windows programs, otherwise a file with the same name next to our EXE wins.
pub fn system32(name: &str) -> PathBuf {
    bekannter_ordner(&FOLDERID_System).unwrap_or_else(|| r"C:\Windows\System32".into()).join(name)
}

/// GitHub reports the temp folder in its short form (`RUNNER~1`), but Windows stores the long one in shortcuts.
#[cfg(test)]
pub fn probeordner() -> tempfile::TempDir {
    let temp = std::fs::canonicalize(std::env::temp_dir()).unwrap();
    tempfile::tempdir_in(temp.to_string_lossy().trim_start_matches(r"\\?\")).unwrap()
}

/// All shortcuts in the folders and their direct subfolders that point to `programm`.
pub fn die_zeigen_auf(programm: &Path, ordner: &[PathBuf]) -> Vec<PathBuf> {
    let inhalt = |p: &Path| std::fs::read_dir(p).into_iter().flatten().flatten().map(|e| e.path()).collect::<Vec<_>>();
    let gleich = |a: &Path| a.to_string_lossy().to_lowercase() == programm.to_string_lossy().to_lowercase();
    ordner
        .iter()
        .flat_map(|o| inhalt(o))
        .flat_map(|p| if p.is_dir() { inhalt(&p) } else { vec![p] })
        .filter(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("lnk")))
        .filter(|p| lesen(p).is_ok_and(|z| gleich(&z.programm)))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn schreiben_lesen_aendern() {
        let ordner = probeordner();
        let exe = ordner.path().join("Prüf Ordner").join("App.exe");
        std::fs::create_dir_all(exe.parent().unwrap()).unwrap();
        std::fs::write(&exe, b"x").unwrap();
        let lnk = ordner.path().join("RL Career Hub.lnk");
        let ziel = Ziel { argumente: "--x".into(), ..Ziel::neu(&exe, &exe) };
        schreiben(&lnk, &ziel).unwrap();
        assert_eq!(lesen(&lnk).unwrap(), ziel);

        let unter = ordner.path().join("Ordner");
        std::fs::create_dir(&unter).unwrap();
        std::fs::copy(&lnk, unter.join("Zweite.lnk")).unwrap();
        std::fs::write(ordner.path().join("kaputt.lnk"), b"nichts").unwrap();
        let mut treffer = die_zeigen_auf(Path::new(&exe.to_string_lossy().to_uppercase()), &[ordner.path().into(), "Z:\\does not exist".into()]);
        treffer.sort();
        assert_eq!(treffer, [unter.join("Zweite.lnk"), lnk.clone()]);

        let andere = exe.with_file_name("Andere.exe");
        std::fs::write(&andere, b"x").unwrap();
        schreiben(&lnk, &Ziel::neu(&andere, &exe)).unwrap();
        assert_eq!(lesen(&lnk).unwrap(), Ziel::neu(&andere, &exe));
    }

    #[test]
    fn bekannte_ordner_gibt_es() {
        assert!(desktop().is_some_and(|p| p.is_dir()));
        assert!(startmenue().is_some_and(|p| p.is_dir()));
        assert!(fuer_alle().len() == 2 && system32("tasklist.exe").is_file());
    }
}
