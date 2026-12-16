# Emberlight

Warm and dim your screen from the menu bar or system tray. Pick a preset, drag the sliders, or set a daily fade for the hours you work late. Emberlight runs locally without an account or location access.

[Download v0.2.0](https://github.com/ALonghi/emberlight/releases/tag/v0.2.0) · [Quick controls](#quick-controls) · [Installation](#installation) · [Display support](#display-support) · [Build from source](#build-from-source)

<p>
  <img src="docs/screenshots/evening.png" width="32%" alt="Evening preset at 3200 K and 85% brightness">
  <img src="docs/screenshots/night.png" width="32%" alt="Night preset with the sun lower in the sky, at 1600 K and 60% brightness">
  <img src="docs/screenshots/schedule.png" width="32%" alt="Daily schedule from 20:00 to 07:00 with a 30-minute fade">
</p>

## Quick controls

<img src="docs/screenshots/quick.png" width="350" alt="Emberlight quick controls showing the Evening preset, warmth and brightness sliders, pause and pin buttons">

The dropdown and floating widget come with Emberlight. You only need the installer for your computer.

- **Mac** — Click the Emberlight icon in the menu bar. Right-click for the full tray menu.
- **Windows** — Click the Emberlight icon in the notification area. Check the hidden icons if needed. Right-click for the full tray menu.
- **Linux** — Choose **Quick controls** from the tray menu. You can also bind `emberlight --quick` to a keyboard shortcut. For the AppImage, use its executable path followed by `--quick`.

On any desktop, click the panel icon beside **Preferences** in the main window. Pick a preset, move either slider, or pause the filter for 15 minutes. Both windows share the same settings.

**To keep the widget on screen**, click the pin and drag the landscape to move it. Without the pin, clicking outside dismisses the dropdown. Press **Esc** or click **×** to hide it. The diagonal arrow opens the full app. The widget runs inside Emberlight and doesn’t appear in an OS widget gallery.

## Installation

Choose your computer below. These preview builds come directly from GitHub. You only need one download.

| Computer | Download | Installation |
| --- | --- | --- |
| Mac with Apple silicon (M series) | [Apple silicon DMG][arm] | Drag Emberlight to Applications, then follow the [first-launch steps](#opening-emberlight-on-a-mac). |
| Mac with an Intel processor | [Intel DMG][intel] | Drag Emberlight to Applications, then follow the [first-launch steps](#opening-emberlight-on-a-mac). |
| Windows 10 or 11, Intel or AMD x64 | [Setup EXE][win] | Check the [Windows requirements](#installing-on-windows), then run the installer. |
| Linux x86-64, portable | [AppImage][appimage] | Make the file executable, then double-click it. |
| Ubuntu 24.04 or compatible x86-64 systems | [DEB][deb] | Open with your software installer or run the APT command below. |
| Fedora and compatible x86-64 systems | [RPM][rpm] | Open with your software installer or run the DNF command below. |

[arm]: https://github.com/ALonghi/emberlight/releases/download/v0.2.0/Emberlight-0.2.0-macOS-arm64.dmg
[intel]: https://github.com/ALonghi/emberlight/releases/download/v0.2.0/Emberlight-0.2.0-macOS-x64.dmg
[win]: https://github.com/ALonghi/emberlight/releases/download/v0.2.0/Emberlight-0.2.0-Windows-x64-Setup.exe
[appimage]: https://github.com/ALonghi/emberlight/releases/download/v0.2.0/Emberlight-0.2.0-Linux-x86_64.AppImage
[deb]: https://github.com/ALonghi/emberlight/releases/download/v0.2.0/Emberlight_0.2.0_amd64.deb
[rpm]: https://github.com/ALonghi/emberlight/releases/download/v0.2.0/Emberlight-0.2.0-1.x86_64.rpm

Compare your download with the [SHA-256 checksums](https://github.com/ALonghi/emberlight/releases/download/v0.2.0/SHA256SUMS.txt) before installing. A match confirms you have the published file. If the values differ, discard the file.

### Opening Emberlight on a Mac

Check **Apple menu > About This Mac** for your chip. Drag Emberlight to Applications, eject the disk image, and open Emberlight from Applications.

The 0.2.0 preview uses [ad hoc signing](https://v2.tauri.app/distribute/sign/macos/). Apple has not verified the publisher or notarized the app. You do not need an Apple Developer account to install it.

If the first launch shows **“Emberlight.app” Not Opened** and says Apple could not verify the app is free of malware, follow [Apple’s instructions](https://support.apple.com/en-us/102445) only if you trust the source and the download matches the checksum.

1. Click **Done** in the alert.
2. Open **System Settings > Privacy & Security** and scroll to **Security**.
3. Find the message about Emberlight and click **Open Anyway**.
4. Authenticate if prompted, then click **Open**. macOS remembers this exception for the app.

If **Open Anyway** is missing, try opening Emberlight from Applications once more, then return to Privacy & Security. Your administrator may restrict this option on a managed Mac.

**If the alert says the app is damaged or will harm your Mac, stop.** Discard that copy. If a fresh download of 0.2.0 still gives that warning, [report it](https://github.com/ALonghi/emberlight/issues/new) with your Mac chip, macOS version, and DMG filename.

To check the DMG in Terminal, run the matching command from your Downloads folder and compare the result with the checksum file above.

```sh
# Apple silicon
shasum -a 256 Emberlight-0.2.0-macOS-arm64.dmg
# Intel
shasum -a 256 Emberlight-0.2.0-macOS-x64.dmg
```

### Installing on Windows

The x64 installer and app are unsigned. [Microsoft Defender SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation) may show an unrecognized app or unknown publisher warning. Smart App Control and managed device policies may block installation. Leave those protections enabled.

To verify the installer, open PowerShell in your download folder and compare the hash with the checksum file above.

```powershell
Get-FileHash .\Emberlight-0.2.0-Windows-x64-Setup.exe -Algorithm SHA256
```

If you trust the download and your device allows installation, run the EXE. The installer may need Internet access to install the [WebView2 runtime](https://v2.tauri.app/distribute/windows-installer/). Open Emberlight from the Start menu.

### Installing on Linux

Run the commands for your chosen package in the download directory. To verify one file, download `SHA256SUMS.txt` into the same directory, run `sha256sum --check --ignore-missing SHA256SUMS.txt` and look for `OK` next to your filename.

**AppImage**

```sh
chmod +x Emberlight-0.2.0-Linux-x86_64.AppImage
./Emberlight-0.2.0-Linux-x86_64.AppImage
```

The AppImage uses your desktop’s graphics libraries. If it reports a missing library such as `libEGL.so.1` on Ubuntu 24.04, use the DEB or install the following desktop dependencies.

```sh
sudo apt install libegl1 libgl1 libgbm1 libx11-xcb1 libwayland-client0 libfontconfig1 libfribidi0 libharfbuzz0b
```

If the AppImage cannot mount because [FUSE is unavailable](https://docs.appimage.org/user-guide/troubleshooting/fuse.html), try `./Emberlight-0.2.0-Linux-x86_64.AppImage --appimage-extract-and-run` or use the native package below.

**DEB**

```sh
sudo apt install ./Emberlight_0.2.0_amd64.deb
```

**RPM**

```sh
sudo dnf install ./Emberlight-0.2.0-1.x86_64.rpm
```

The Linux builds use Ubuntu 24.04 as their build environment. Older systems may lack the required libraries. The DEB and RPM are local packages without a repository signature. Check the download before installing. If the tray icon is missing, check that your desktop supports AppIndicator icons. See [display support](#display-support) for Wayland requirements.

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

## Release checks

The [desktop builds](.github/workflows/desktop.yml) run the Rust and TypeScript tests on all four targets. On macOS, each build verifies the app signature inside the disk image and on a copied app, then checks startup.

The [installer checks](.github/workflows/check-downloads.yml) download the Windows EXE, Ubuntu DEB and Linux AppImage from GitHub Releases and check their SHA-256 hashes. Windows tests cover installation, opening the main window with WebView2 and uninstalling. Ubuntu tests switch on the filter under X11, choose Night in Quick controls, and check that turning the filter off in the main window restores the original display values. See the [installer results](https://github.com/ALonghi/emberlight/actions/workflows/check-downloads.yml).

These automated checks use virtual desktops. They cannot reproduce every browser warning, organization policy or physical display.

For maintainers, publishing a [notarized Mac app outside the App Store](https://v2.tauri.app/distribute/sign/macos/) requires Apple Developer Program membership, a Developer ID Application certificate and notarization credentials. The current build uses an ad hoc signature instead.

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
