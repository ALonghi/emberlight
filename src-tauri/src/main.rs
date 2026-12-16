#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod engine;

use emberlight::filter::Settings;
use engine::Engine;
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{menu::MenuBuilder, tray::TrayIconBuilder, AppHandle, Emitter, Manager};
use tauri_plugin_autostart::ManagerExt;

struct State {
    path: PathBuf,
    settings: Mutex<Settings>,
    error: Mutex<Option<String>>,
    worker: Mutex<Option<Engine>>,
}

#[tauri::command]
fn read_settings(state: tauri::State<State>) -> (Settings, Option<String>) {
    (
        *state.settings.lock().unwrap(),
        state.error.lock().unwrap().clone(),
    )
}

#[tauri::command]
fn update(settings: Settings, state: tauri::State<State>) -> Result<(), String> {
    settings.validate()?;
    let mut previous = state.settings.lock().unwrap();
    // Replace only complete files so a crash during a slider drag cannot
    // leave a half-written preference document for the next launch.
    let tmp = state.path.with_extension("tmp");
    let bytes = serde_json::to_vec_pretty(&settings).map_err(|e| e.to_string())?;
    fs::write(&tmp, bytes)
        .and_then(|_| fs::rename(tmp, &state.path))
        .map_err(|e| format!("Cannot save preferences. {e}"))?;
    state
        .worker
        .lock()
        .unwrap()
        .as_ref()
        .ok_or("Shutting down")?
        .send(settings)?;
    *previous = settings;
    Ok(())
}

#[tauri::command]
fn autostart(app: AppHandle, enabled: Option<bool>) -> Result<bool, String> {
    let launcher = app.autolaunch();
    match enabled {
        Some(true) => launcher.enable(),
        Some(false) => launcher.disable(),
        None => Ok(()),
    }
    .map_err(|e| e.to_string())?;
    launcher.is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn tray_action(app: &AppHandle, id: &str) {
    let (mut settings, _) = read_settings(app.state());
    match id {
        "show" => return show(app),
        "quit" => return app.exit(0),
        "toggle" => {
            settings.enabled = !settings.enabled;
            settings.pause_until = 0;
        }
        "pause" => {
            let now = chrono::Local::now().timestamp();
            settings.pause_until = if settings.pause_until > now {
                0
            } else {
                now + 900
            };
        }
        _ => return,
    }
    match update(settings, app.state()) {
        Ok(()) => {
            let _ = app.emit("preferences", settings);
        }
        Err(e) => {
            show(app);
            let _ = app.emit("display-error", e);
        }
    }
}

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .arg("--hidden")
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            read_settings,
            update,
            autostart,
            quit
        ])
        .setup(|app| {
            let dir = app.path().app_config_dir()?;
            fs::create_dir_all(&dir)?;
            let path = dir.join("preferences.json");
            let settings = fs::read(&path)
                .ok()
                .and_then(|data| serde_json::from_slice::<Settings>(&data).ok())
                .filter(|s| s.validate().is_ok())
                .unwrap_or_default();
            app.manage(State {
                path,
                settings: Mutex::new(settings),
                error: Mutex::default(),
                worker: Mutex::default(),
            });
            let menu = MenuBuilder::new(app)
                .text("show", "Open Emberlight")
                .separator()
                .text("toggle", "Toggle filter")
                .text("pause", "Pause 15 min / Resume")
                .separator()
                .text("quit", "Quit Emberlight")
                .build()?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Emberlight")
                .menu(&menu)
                .on_menu_event(|app, event| tray_action(app, event.id.as_ref()))
                .build(app)?;
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            let handle = app.handle().clone();
            let worker = Engine::start(settings, move |error| {
                // Keep the error for a window that opens after a hidden login.
                *handle.state::<State>().error.lock().unwrap() = error.clone();
                let _ = handle.emit("display-error", error);
            });
            *app.state::<State>().worker.lock().unwrap() = Some(worker);
            if !std::env::args().any(|arg| arg == "--hidden") {
                show(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("Could not initialize Emberlight");

    app.run(|app, event| {
        if let tauri::RunEvent::Exit = event {
            let worker = app.state::<State>().worker.lock().unwrap().take();
            if let Some(worker) = worker {
                worker.stop();
            }
        }
    });
}
