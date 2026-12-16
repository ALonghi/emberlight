# Emberlight

Warm and dim your screen from the menu bar or system tray. Pick a preset, drag the sliders, or set a daily fade for the hours you work late. Emberlight runs locally without an account or location access.

[Download v0.1.1](https://github.com/ALonghi/emberlight/releases/tag/v0.1.1) · [Installation](#installation) · [Display support](#display-support) · [Build from source](#build-from-source)

<p>
  <img src="docs/screenshots/evening.png" width="32%" alt="Evening preset at 3200 K and 85% brightness">
  <img src="docs/screenshots/night.png" width="32%" alt="Night preset with the sun lower in the sky, at 1600 K and 60% brightness">
  <img src="docs/screenshots/schedule.png" width="32%" alt="Daily schedule from 20:00 to 07:00 with a 30-minute fade">
</p>

## Installation

Choose your computer below. These preview builds come directly from GitHub. You only need one download.

| Computer | Download | Installation |
| --- | --- | --- |
| Mac with Apple silicon (M series) | [Apple silicon DMG][arm] | Open the disk image and drag Emberlight to Applications. |
| Mac with an Intel processor | [Intel DMG][intel] | Open the disk image and drag Emberlight to Applications. |
| Windows 10 or 11, Intel or AMD x64 | [Setup EXE][win] | Run the installer. It may download [WebView2](https://v2.tauri.app/distribute/windows-installer/) if needed. |
| Linux x86-64, portable | [AppImage][appimage] | Make the file executable, then double-click it. |
| Ubuntu 24.04 or compatible x86-64 systems | [DEB][deb] | Open with your software installer or run the APT command below. |
| Fedora and compatible x86-64 systems | [RPM][rpm] | Open with your software installer or run the DNF command below. |

[arm]: https://github.com/ALonghi/emberlight/releases/download/v0.1.1/Emberlight-0.1.1-macOS-arm64.dmg
[intel]: https://github.com/ALonghi/emberlight/releases/download/v0.1.1/Emberlight-0.1.1-macOS-x64.dmg
[win]: https://github.com/ALonghi/emberlight/releases/download/v0.1.1/Emberlight-0.1.1-Windows-x64-Setup.exe
[appimage]: https://github.com/ALonghi/emberlight/releases/download/v0.1.1/Emberlight-0.1.1-Linux-x86_64.AppImage
[deb]: https://github.com/ALonghi/emberlight/releases/download/v0.1.1/Emberlight_0.1.1_amd64.deb
[rpm]: https://github.com/ALonghi/emberlight/releases/download/v0.1.1/Emberlight-0.1.1-1.x86_64.rpm

The Windows installer is unsigned. You can check any download against the [SHA-256 checksums](https://github.com/ALonghi/emberlight/releases/download/v0.1.1/SHA256SUMS.txt).

<details>
<summary>Linux terminal commands</summary>

Run the commands for your chosen package in the download directory.

**AppImage**

```sh
chmod +x Emberlight-0.1.1-Linux-x86_64.AppImage
./Emberlight-0.1.1-Linux-x86_64.AppImage
```

**DEB**

```sh
sudo apt install ./Emberlight_0.1.1_amd64.deb
```

**RPM**

```sh
sudo dnf install ./Emberlight-0.1.1-1.x86_64.rpm
```

The Linux builds use Ubuntu 24.04 as their build environment. Older systems may lack the required libraries. The AppImage may require FUSE. If you use a tray extension, make sure it can show AppIndicator icons.

</details>

### Opening Emberlight on a Mac

Check **Apple menu > About This Mac** for your chip. If you tried 0.1.0, replace the old copy in Applications with 0.1.1, eject the disk image, and open Emberlight from Applications.

The 0.1.1 preview uses [ad hoc signing](https://v2.tauri.app/distribute/sign/macos/). It seals the app contents, but Apple has not verified the publisher or notarized the app.

- **“Damaged”** — discard that copy. Download a fresh DMG from this release. If the alert persists, stop and [report it](https://github.com/ALonghi/emberlight/issues/new) with your Mac chip, macOS version, and the DMG filename.
- **“Developer cannot be verified”** — if you trust the source and have checked the download, see [Apple’s guidance for opening an unnotarized app](https://support.apple.com/en-us/102445).

To check the DMG in Terminal, run the matching command from your Downloads folder and compare the result with the checksum file above.

```sh
# Apple silicon
shasum -a 256 Emberlight-0.1.1-macOS-arm64.dmg
# Intel
shasum -a 256 Emberlight-0.1.1-macOS-x64.dmg
```

## First evening

1. Open Emberlight and select **Evening**. The filter starts off on first launch. Choosing a preset turns it on.
2. Move **Warmth** to the right for a warmer image. The scale runs from 6500 K to a deep red at 500 K. **Brightness** dims the image from 100% to 20% in software. Your keyboard still controls the backlight.
3. Open **Daily schedule**, turn on **Repeat every day**, and save your hours. With the default times, Emberlight starts fading in at 20:00, reaches full strength at 20:30, and fades back out from 06:30 to 07:00. The schedule follows your local clock.
4. Close the window to keep the schedule running. Enable **Open at login** in Preferences to start in the tray next time.

Use **Pause filter** for 15, 30, 60, or 120 minutes when you need accurate colors. **Quit Emberlight** restores normal colors and stops the schedule. If you lose the tray icon, launch the app again to reopen its window.

## Display support

Emberlight applies one setting to all active displays, including built-in laptop screens and external monitors. The graphics driver and desktop session determine whether the adjustment works. The Kelvin values are approximate. Emberlight does not change hardware flicker, PWM, or temporal dithering.

| Environment | How Emberlight changes the image |
| --- | --- |
| macOS | Core Graphics transfer tables on displays that allow changes |
| Windows | A desktop color matrix through the Magnification API |
| Linux on X11 | RandR gamma ramps on active display controllers |
| Hyprland, including Omarchy | The compositor’s color transformation matrix |
| Other Wayland desktops | Requires the compositor to expose `zwlr_gamma_control_manager_v1` and the output to accept gamma changes |

Wayland sessions without either supported protocol, including typical GNOME and KDE Wayland setups, cannot use this release. HDR, virtual displays, and some external adapters may also reject changes. If the app reports a conflict, close other filters such as hyprsunset or gammastep and choose **Retry**. After changing monitors, toggle the filter off and on to refresh the display list.

The desktop builds run automated tests on all four CPU and OS targets. The packaged Linux app was exercised on virtual X11 and Wayland desktops. For each Mac disk image, the build checks the signature on the mounted app and on an installed copy, then tests startup. These checks do not reproduce a browser download on your Mac. Physical displays and the Windows app still need hands-on testing.

## Build from source

Install current stable Rust, Node.js 22.18 or newer, and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```sh
git clone https://github.com/ALonghi/emberlight.git
cd emberlight
npm ci
npm run tauri dev
```

Run `npm run tauri build` to package for the current OS. Look in `src-tauri/target/release/bundle/`. The [desktop workflow](.github/workflows/desktop.yml) builds both Mac architectures, Windows x64, and Linux x86-64. For UI work, run `npm run dev` and open the printed URL. The browser preview leaves display settings alone.

### Code and tests

The [Rust filter](src-tauri/src/filter.rs) calculates RGB gains using the saved preferences and the current time. A [transition function](src-tauri/src/transition.rs) decides when to write or restore them. The [worker](src-tauri/src/engine.rs) owns the [native display handles](src-tauri/src/display) so the schedule can keep running while the window is hidden.

The [TypeScript model](src/model.ts) turns control actions into immutable settings. [usePreferences](src/usePreferences.ts) handles Tauri messages, including changes made in the tray.

```sh
npm test
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
```
