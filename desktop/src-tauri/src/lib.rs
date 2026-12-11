//! OmniBridge desktop shell.
//!
//! Spawns the hardened OmniBridge Python server as a sidecar binary,
//! keeps its config in the OS app-data directory, and exposes a small
//! set of commands to the plain HTML/JS frontend. Closing the window
//! hides it to the system tray; the server keeps running until Quit.

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;
use tauri::menu::{IsMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State, WindowEvent};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

// ── Config ───────────────────────────────────────────────────────────────────

fn default_port() -> u16 {
    8000
}

#[derive(Clone, Serialize, Deserialize)]
struct Config {
    #[serde(default)]
    admin_password: String,
    #[serde(default)]
    admin_secret_key: String,
    #[serde(default = "default_port")]
    port: u16,
}

impl Default for Config {
    fn default() -> Self {
        Config {
            admin_password: String::new(),
            admin_secret_key: String::new(),
            port: default_port(),
        }
    }
}

impl Config {
    fn configured(&self) -> bool {
        !self.admin_password.is_empty() && !self.admin_secret_key.is_empty()
    }
}

struct AppState {
    config: Mutex<Config>,
    child: Mutex<Option<Child>>,
    data_dir: Mutex<Option<PathBuf>>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not find app data directory: {e}"))?;
    Ok(dir.join("config.json"))
}

fn load_config(app: &AppHandle) -> Config {
    if let Ok(path) = config_path(app) {
        if let Ok(text) = fs::read_to_string(&path) {
            if let Ok(cfg) = serde_json::from_str::<Config>(&text) {
                return cfg;
            }
        }
    }
    Config::default()
}

fn save_config(app: &AppHandle, cfg: &Config) -> Result<(), String> {
    let path = config_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Could not create app data directory: {e}"))?;
    }
    let text = serde_json::to_string_pretty(cfg)
        .map_err(|e| format!("Could not serialize config: {e}"))?;
    fs::write(&path, text).map_err(|e| format!("Could not write config: {e}"))
}

fn generate_secret() -> String {
    use rand::RngCore;
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

// ── Server process ───────────────────────────────────────────────────────────

fn server_binary_candidates() -> Vec<PathBuf> {
    let mut candidates = Vec::new();
    let exe_name = if cfg!(windows) {
        "omnibridge-server.exe"
    } else {
        "omnibridge-server"
    };
    // Installed layout: sidecar sits next to the app executable
    // (Tauri strips the target-triple suffix when bundling externalBin).
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join(exe_name));
        }
    }
    // Dev layout: binary produced by PyInstaller under src-tauri/binaries/.
    let triple = if cfg!(windows) {
        "x86_64-pc-windows-msvc"
    } else if cfg!(target_os = "macos") {
        "aarch64-apple-darwin"
    } else {
        "x86_64-unknown-linux-gnu"
    };
    let dev_name = if cfg!(windows) {
        format!("omnibridge-server-{triple}.exe")
    } else {
        format!("omnibridge-server-{triple}")
    };
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("src-tauri").join("binaries").join(&dev_name));
        candidates.push(
            cwd.join("desktop")
                .join("src-tauri")
                .join("binaries")
                .join(&dev_name),
        );
    }
    candidates
}

fn child_running(state: &AppState) -> bool {
    let mut guard = lock(&state.child);
    match guard.as_mut() {
        Some(child) => match child.try_wait() {
            Ok(None) => true,
            _ => {
                *guard = None;
                false
            }
        },
        None => false,
    }
}

fn start_server_internal(app: &AppHandle, state: &AppState) -> Result<(), String> {
    if child_running(state) {
        return Ok(());
    }
    let cfg = lock(&state.config).clone();
    if !cfg.configured() {
        return Err("OmniBridge is not set up yet.".to_string());
    }
    let binary = server_binary_candidates()
        .into_iter()
        .find(|p| p.exists())
        .ok_or_else(|| {
            "Server binary (omnibridge-server) not found next to the app.".to_string()
        })?;
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not find app data directory: {e}"))?;
    fs::create_dir_all(&data_dir)
        .map_err(|e| format!("Could not create app data directory: {e}"))?;
    *lock(&state.data_dir) = Some(data_dir.clone());

    // Capture sidecar output (including PyInstaller bootloader errors,
    // which happen before any Python logging exists) into the app-data
    // log file so failures are diagnosable from the UI error banner.
    let log_file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(data_dir.join("omnibridge-server.log"))
        .ok();
    let (stdout_cfg, stderr_cfg) = match log_file {
        Some(file) => match file.try_clone() {
            Ok(clone) => (Stdio::from(file), Stdio::from(clone)),
            Err(_) => (Stdio::from(file), Stdio::null()),
        },
        None => (Stdio::null(), Stdio::null()),
    };

    let mut cmd = Command::new(&binary);
    cmd.env("ADMIN_USERNAME", "admin")
        .env("ADMIN_PASSWORD", &cfg.admin_password)
        .env("ADMIN_SECRET_KEY", &cfg.admin_secret_key)
        .env("HOST", "127.0.0.1")
        .env("PORT", cfg.port.to_string())
        .env("DATABASE_PATH", data_dir.join("omnibridge.db"))
        .stdin(Stdio::null())
        .stdout(stdout_cfg)
        .stderr(stderr_cfg);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let child = cmd
        .spawn()
        .map_err(|e| format!("Could not start the server: {e}"))?;
    *lock(&state.child) = Some(child);

    // PyInstaller onefile sidecars can die instantly on a runtime import
    // error; catch that here and surface the log instead of letting the
    // UI discover a dead server at the next step.
    std::thread::sleep(Duration::from_millis(1200));
    if !child_running(state) {
        let tail = server_log_tail(state);
        return Err(if tail.is_empty() {
            "The server exited immediately after starting.".to_string()
        } else {
            format!(
                "The server exited immediately after starting.\n--- server log ---\n{tail}"
            )
        });
    }
    Ok(())
}

/// Last ~15 lines of the sidecar log, for surfacing startup failures
/// in the UI instead of a bare "server is not running".
fn server_log_tail(state: &AppState) -> String {
    let dir = lock(&state.data_dir).clone();
    let Some(dir) = dir else {
        return String::new();
    };
    let Ok(text) = fs::read_to_string(dir.join("omnibridge-server.log")) else {
        return String::new();
    };
    let lines: Vec<&str> = text.lines().collect();
    let start = lines.len().saturating_sub(15);
    lines[start..].join("\n")
}

fn stop_server_internal(state: &AppState) {
    let mut guard = lock(&state.child);
    if let Some(mut child) = guard.take() {
        let _ = child.kill();
        let _ = child.wait();
    }
}

// ── HTTP helpers (admin API) ─────────────────────────────────────────────────

fn health_check(port: u16) -> bool {
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(2))
        .build();
    match agent.get(&format!("http://127.0.0.1:{port}/health")).call() {
        Ok(resp) => resp.status() == 200,
        Err(_) => false,
    }
}

fn wait_for_health(port: u16, timeout: Duration) -> bool {
    let deadline = std::time::Instant::now() + timeout;
    loop {
        if health_check(port) {
            return true;
        }
        if std::time::Instant::now() >= deadline {
            return false;
        }
        std::thread::sleep(Duration::from_millis(400));
    }
}

fn ureq_error(e: ureq::Error) -> String {
    match e {
        ureq::Error::Status(code, resp) => {
            let body = resp.into_string().unwrap_or_default();
            if body.is_empty() {
                format!("Server returned HTTP {code}.")
            } else {
                format!("Server returned HTTP {code}: {body}")
            }
        }
        ureq::Error::Transport(t) => format!("Could not reach the server: {t}"),
    }
}

/// Log in to the admin API and return (session cookie, port).
fn admin_login(state: &AppState) -> Result<(String, u16), String> {
    let cfg = lock(&state.config).clone();
    if !cfg.configured() {
        return Err("OmniBridge is not set up yet.".to_string());
    }
    // First start of a PyInstaller onefile binary can take a while
    // (self-extraction + antivirus scan), so wait generously.
    if !wait_for_health(cfg.port, Duration::from_secs(60)) {
        let tail = server_log_tail(state);
        return Err(if tail.is_empty() {
            "The server is not running. Start it first, then try again.".to_string()
        } else {
            format!(
                "The server is not running. Start it first, then try again.\n--- server log ---\n{tail}"
            )
        });
    }
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(10))
        .build();
    let resp = agent
        .post(&format!("http://127.0.0.1:{}/admin/api/login", cfg.port))
        .send_json(serde_json::json!({
            "username": "admin",
            "password": cfg.admin_password,
        }))
        .map_err(ureq_error)?;
    let set_cookie = resp
        .header("set-cookie")
        .ok_or_else(|| "Login succeeded but no session cookie was returned.".to_string())?;
    let cookie = set_cookie
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_string();
    if cookie.is_empty() {
        return Err("Login succeeded but the session cookie was empty.".to_string());
    }
    Ok((cookie, cfg.port))
}

fn admin_post(
    state: &AppState,
    path: &str,
    body: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let (cookie, port) = admin_login(state)?;
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(15))
        .build();
    let resp = agent
        .post(&format!("http://127.0.0.1:{port}{path}"))
        .set("Cookie", &cookie)
        .send_json(body)
        .map_err(ureq_error)?;
    resp.into_json::<serde_json::Value>()
        .map_err(|e| format!("Unexpected server response: {e}"))
}

fn admin_get(state: &AppState, path: &str) -> Result<serde_json::Value, String> {
    let (cookie, port) = admin_login(state)?;
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(15))
        .build();
    let resp = agent
        .get(&format!("http://127.0.0.1:{port}{path}"))
        .set("Cookie", &cookie)
        .call()
        .map_err(ureq_error)?;
    resp.into_json::<serde_json::Value>()
        .map_err(|e| format!("Unexpected server response: {e}"))
}

// ── Commands ─────────────────────────────────────────────────────────────────

#[tauri::command]
async fn get_state(state: State<'_, AppState>) -> Result<serde_json::Value, String> {
    let cfg = lock(&state.config).clone();
    Ok(serde_json::json!({
        "configured": cfg.configured(),
        "running": child_running(&state),
        "port": cfg.port,
    }))
}

#[tauri::command]
async fn setup(
    app: AppHandle,
    state: State<'_, AppState>,
    password: String,
) -> Result<(), String> {
    if password.chars().count() < 12 {
        return Err("Password must be at least 12 characters.".to_string());
    }
    {
        let mut cfg = lock(&state.config);
        cfg.admin_password = password;
        // Keep an existing secret so previously encrypted credentials in
        // the database stay readable; only generate on first setup.
        if cfg.admin_secret_key.is_empty() {
            cfg.admin_secret_key = generate_secret();
        }
        let snapshot = cfg.clone();
        drop(cfg);
        save_config(&app, &snapshot)?;
    }
    start_server_internal(&app, &state)
}

#[tauri::command]
async fn start_server(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    start_server_internal(&app, &state)
}

#[tauri::command]
async fn stop_server(state: State<'_, AppState>) -> Result<(), String> {
    stop_server_internal(&state);
    Ok(())
}

#[tauri::command]
async fn server_health(state: State<'_, AppState>) -> Result<bool, String> {
    let port = lock(&state.config).port;
    Ok(health_check(port))
}

#[tauri::command]
async fn create_api_key(state: State<'_, AppState>, label: String) -> Result<String, String> {
    let label = if label.trim().is_empty() {
        "Desktop app".to_string()
    } else {
        label
    };
    let result = admin_post(
        &state,
        "/admin/api/keys",
        serde_json::json!({ "label": label }),
    )?;
    result
        .get("key")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or_else(|| "Server did not return an API key.".to_string())
}

#[tauri::command]
async fn add_gemini_account(
    state: State<'_, AppState>,
    psid: String,
    psidts: String,
    label: String,
) -> Result<(), String> {
    let psid = psid.trim().to_string();
    let psidts = psidts.trim().to_string();
    if psid.is_empty() || psidts.is_empty() {
        return Err("Both cookies are required.".to_string());
    }
    let label = if label.trim().is_empty() {
        "Gemini".to_string()
    } else {
        label.trim().to_string()
    };
    admin_post(
        &state,
        "/admin/api/accounts",
        serde_json::json!({
            "provider": "gemini",
            "label": label,
            "credentials": {
                "secure_1psid": psid,
                "secure_1psidts": psidts,
            },
        }),
    )?;
    Ok(())
}

#[tauri::command]
async fn start_pairing(state: State<'_, AppState>) -> Result<String, String> {
    // Ask the server for a short-lived 6-digit pairing code that the
    // user types into the Chrome extension. The code itself is only
    // shown in the UI; it is never logged here.
    let result = admin_post(&state, "/admin/api/pair/start", serde_json::json!({}))?;
    result
        .get("code")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or_else(|| "Server did not return a pairing code.".to_string())
}

#[tauri::command]
async fn list_accounts(state: State<'_, AppState>) -> Result<serde_json::Value, String> {
    admin_get(&state, "/admin/api/accounts")
}

#[tauri::command]
async fn open_dashboard(state: State<'_, AppState>) -> Result<(), String> {
    let port = lock(&state.config).port;
    let url = format!("http://127.0.0.1:{port}/admin");
    open_url(&url)
}

fn open_url(url: &str) -> Result<(), String> {
    #[cfg(windows)]
    {
        let mut cmd = Command::new("cmd");
        cmd.args(["/C", "start", "", url]);
        cmd.creation_flags(CREATE_NO_WINDOW);
        cmd.spawn()
            .map_err(|e| format!("Could not open the browser: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("Could not open the browser: {e}"))?;
    }
    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("Could not open the browser: {e}"))?;
    }
    Ok(())
}

// ── Tray / window ────────────────────────────────────────────────────────────

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Show OmniBridge", true, None::<&str>)?;
    let start = MenuItem::with_id(app, "start", "Start Server", true, None::<&str>)?;
    let stop = MenuItem::with_id(app, "stop", "Stop Server", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &show as &dyn IsMenuItem<_>,
            &start as &dyn IsMenuItem<_>,
            &stop as &dyn IsMenuItem<_>,
            &separator as &dyn IsMenuItem<_>,
            &quit as &dyn IsMenuItem<_>,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id("main-tray")
        .tooltip("OmniBridge")
        .menu(&menu)
        .on_menu_event(|app, event| {
            let state = app.state::<AppState>();
            match event.id().as_ref() {
                "show" => show_main_window(app),
                "start" => {
                    let _ = start_server_internal(app, &state);
                }
                "stop" => stop_server_internal(&state),
                "quit" => {
                    stop_server_internal(&state);
                    app.exit(0);
                }
                _ => {}
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

// ── Entry point ──────────────────────────────────────────────────────────────

pub fn run() {
    tauri::Builder::default()
        .manage(AppState {
            config: Mutex::new(Config::default()),
            child: Mutex::new(None),
            data_dir: Mutex::new(None),
        })
        .setup(|app| {
            let handle = app.handle().clone();
            if let Ok(dir) = handle.path().app_data_dir() {
                let state = app.state::<AppState>();
                *lock(&state.data_dir) = Some(dir);
            }
            let cfg = load_config(&handle);
            let configured = cfg.configured();
            {
                let state = app.state::<AppState>();
                *lock(&state.config) = cfg;
            }
            build_tray(&handle)?;
            if configured {
                // Returning user: bring the server up right away.
                let state = app.state::<AppState>();
                let _ = start_server_internal(&handle, state.inner());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Hide to tray instead of quitting; server keeps running.
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_state,
            setup,
            start_server,
            stop_server,
            server_health,
            create_api_key,
            add_gemini_account,
            list_accounts,
            start_pairing,
            open_dashboard
        ])
        .run(tauri::generate_context!())
        .expect("error while running OmniBridge");
}
