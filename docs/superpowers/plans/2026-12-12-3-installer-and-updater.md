# Installer and Updater: Plans 3 and 4

> **For agents:** Required skill when implementing: superpowers:executing-plans. Steps are tracked as checkboxes.

**Goal:** One `.exe` from GitHub sets up everything, keeps itself up to date and can be removed cleanly.

**Structure:** The same EXE is setup, starter, updater and uninstaller. The add-on is inside the EXE. Windows are built with Slint, work runs in a thread of its own. The add-on in the Hub asks GitHub for new releases and shows the notice, and the EXE does the swapping.

**Design:** `docs/superpowers/specs/2026-12-12-rl-hub-ultimate-design.md`, mockup `entwurf-3.html`

The rules from plan 1 apply. In addition: a Hub or BakkesMod installer is never run for testing on the user's PC.

## Calls of the EXE

| Call | Effect |
|---|---|
| none, with `install.json` next to it | start Hub |
| none, otherwise | wizard |
| `--update [--sprache de]` | update window |
| `--nach-update` | catch up the Hub if needed, then start |
| `--uninstall` | copies itself to `%TEMP%` and calls `--entfernen <folder>` from there |
| `--entfernen <folder> [--still]` | asks for confirmation and removes, with `--still` without a window |
| `--auffrischen` | after an update, unpacks the new add-on |
| `--bilder <folder>` | only with the feature `bilder`: saves all windows as an image |
| `--silent <folder> [erweiterung] [--sprache de]` | without a window, for tests and GitHub Actions |

## Files

| File | Purpose |
|---|---|
| `src/bestandteile.rs` | Hub and BakkesMod: version, address, size, SHA-256 |
| `src/laden.rs` | resumable download with checksum |
| `src/verknuepfung.rs` | read and write `.lnk`, desktop, Start menu, taskbar |
| `src/installation.rs` | `install.json`, files, Windows entry, setting up and removing |
| `src/aktualisierung.rs` | read the newest release, swap the EXE |
| `src/texte.rs`, `src/texte.json` | six languages |
| `src/fenster.rs`, `ui/fenster.slint` | wizard and small window for update and uninstall |
| `addon/updater.js` | check release, notice in the Hub, call the EXE |

## What matters in review

1. The download aborts and the next attempt continues. A wrong checksum never leads to execution.
2. Administrator rights for BakkesMod declined: the installation runs to the end and says what is missing.
3. Set up, switch and remove the extension: in the end every shortcut has its old target.
4. The update fails in the middle: the old version keeps starting.
5. Foreign files are in the installation folder: the uninstall leaves them in place.

### Task 1: Download, shortcuts, installation without a window
- [x] Tests with a local server, temp folders and real `.lnk` files in the temp folder
- [x] `--silent` sets up into a temp folder, removing restores everything

### Task 2: Windows
- [x] Wizard with and without an existing Hub, extension, cancel, error, done
- [x] Small window for update and uninstall
- [x] Images of every page without a visible window, comparison with the mockup, all six languages

### Task 3: Updater
- [x] Read release, compare versions, swap the EXE and roll back
- [x] Notice in the Hub, disabled during a match
- [x] Own name and own icon for the full installation

### Task 4: Publication
- [x] README, license, GitHub Actions: tests on every push, release draft on a version tag
- [x] Silent installation on an empty Windows in GitHub Actions
