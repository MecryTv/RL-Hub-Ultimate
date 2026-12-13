//! Winds the hub's processes down while it is in the background and back up when it returns.
//! The addon calls the EXE for this (`--sparen an <pids>` or `--sparen aus <pids>`), which is done after a few milliseconds.

use std::ffi::c_void;
use windows::Win32::Foundation::{CloseHandle, HANDLE};
use windows::Win32::System::ProcessStatus::EmptyWorkingSet;
use windows::Win32::System::Threading::{
    BELOW_NORMAL_PRIORITY_CLASS, MEMORY_PRIORITY_INFORMATION, MEMORY_PRIORITY_LOW, MEMORY_PRIORITY_NORMAL, NORMAL_PRIORITY_CLASS, OpenProcess,
    PROCESS_INFORMATION_CLASS, PROCESS_POWER_THROTTLING_CURRENT_VERSION, PROCESS_POWER_THROTTLING_EXECUTION_SPEED, PROCESS_POWER_THROTTLING_STATE,
    PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_SET_INFORMATION, PROCESS_SET_QUOTA, ProcessMemoryPriority, ProcessPowerThrottling, SetPriorityClass,
    SetProcessInformation,
};
use windows::core::Result;

fn einstellen<T>(prozess: HANDLE, art: PROCESS_INFORMATION_CLASS, wert: &T) -> Result<()> {
    // SAFETY: `wert` outlives the call and the size matches its type.
    unsafe { SetProcessInformation(prozess, art, std::ptr::from_ref(wert).cast::<c_void>(), size_of::<T>() as u32) }
}

fn einer(an: bool, pid: u32, hauptprozess: bool) -> Result<()> {
    // SAFETY: the handle is checked by `OpenProcess` and closed below.
    unsafe {
        let prozess = OpenProcess(PROCESS_SET_INFORMATION | PROCESS_SET_QUOTA | PROCESS_QUERY_LIMITED_INFORMATION, false, pid)?;
        let ergebnis = (|| {
            einstellen(prozess, ProcessMemoryPriority, &MEMORY_PRIORITY_INFORMATION { MemoryPriority: if an { MEMORY_PRIORITY_LOW } else { MEMORY_PRIORITY_NORMAL } })?;
            // The main process counts the results and starts the bots, which would inherit a lower priority.
            if !hauptprozess {
                SetPriorityClass(prozess, if an { BELOW_NORMAL_PRIORITY_CLASS } else { NORMAL_PRIORITY_CLASS })?;
                let bremse = if an { PROCESS_POWER_THROTTLING_EXECUTION_SPEED } else { 0 };
                let stand = PROCESS_POWER_THROTTLING_STATE { Version: PROCESS_POWER_THROTTLING_CURRENT_VERSION, ControlMask: bremse, StateMask: bremse };
                einstellen(prozess, ProcessPowerThrottling, &stand)?;
            }
            if an { EmptyWorkingSet(prozess) } else { Ok(()) }
        })();
        let _ = CloseHandle(prozess);
        ergebnis
    }
}

/// The first process is the main process of the hub. Returns how many could be changed.
pub fn setzen(an: bool, pids: &[u32]) -> usize {
    pids.iter().enumerate().filter(|(i, pid)| einer(an, **pid, *i == 0).is_ok()).count()
}

/// `--sparen an|aus <pid> …`
pub fn aus_argumenten(argumente: &[String]) -> std::result::Result<(), String> {
    let an = match argumente.get(1).map(String::as_str) {
        Some("an") => true,
        Some("aus") => false,
        _ => return Err("--sparen an|aus <pid> …".into()),
    };
    let pids: Vec<u32> = argumente[2..].iter().filter_map(|a| a.parse().ok()).collect();
    if setzen(an, &pids) == 0 { Err("no process found".into()) } else { Ok(()) }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::{Child, Command, Stdio};
    use windows::Win32::System::ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS};
    use windows::Win32::System::Threading::GetPriorityClass;

    fn wartender() -> Child {
        Command::new(crate::verknuepfung::system32("cmd.exe")).arg("/k").stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().unwrap()
    }

    fn stand(pid: u32) -> (u32, usize) {
        unsafe {
            let p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).unwrap();
            let mut speicher = PROCESS_MEMORY_COUNTERS::default();
            GetProcessMemoryInfo(p, &raw mut speicher, size_of::<PROCESS_MEMORY_COUNTERS>() as u32).unwrap();
            let klasse = GetPriorityClass(p);
            CloseHandle(p).unwrap();
            (klasse, speicher.WorkingSetSize)
        }
    }

    #[test]
    fn faehrt_zurueck_und_wieder_hoch_aber_nie_den_hauptprozess_in_der_prioritaet() {
        let (mut haupt, mut neben) = (wartender(), wartender());
        std::thread::sleep(std::time::Duration::from_millis(400));
        // Whoever runs the tests with a low priority passes it on to these processes.
        let (vorher, haupt_klasse) = (stand(neben.id()).1, stand(haupt.id()).0);
        assert_eq!(setzen(true, &[haupt.id(), neben.id(), u32::MAX - 3]), 2, "unknown processes are skipped");
        let (klasse, nachher) = stand(neben.id());
        assert_eq!(klasse, BELOW_NORMAL_PRIORITY_CLASS.0);
        assert!(nachher < vorher, "{nachher} {vorher}");
        assert_eq!(stand(haupt.id()).0, haupt_klasse);
        assert_eq!(setzen(false, &[haupt.id(), neben.id()]), 2);
        assert_eq!(stand(neben.id()).0, NORMAL_PRIORITY_CLASS.0);
        for k in [&mut haupt, &mut neben] {
            k.kill().unwrap();
            k.wait().unwrap();
        }
    }

    #[test]
    fn falsche_argumente_aendern_nichts() {
        let a = |s: &str| aus_argumenten(&s.split(' ').map(String::from).collect::<Vec<_>>());
        assert!(a("--sparen").is_err() && a("--sparen egal 1").is_err() && a("--sparen an").is_err() && a("--sparen an x").is_err());
    }
}
