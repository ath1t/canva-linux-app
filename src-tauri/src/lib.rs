use std::{path::PathBuf, sync::atomic::{AtomicUsize, Ordering}};
static WINDOW_COUNTER: AtomicUsize = AtomicUsize::new(1);
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder},
    tray::TrayIconBuilder,
    webview::DownloadEvent,
    Emitter, Manager, WebviewUrl, WebviewWindowBuilder,
};

fn download_dir() -> PathBuf {
    let home = std::env::var_os("HOME").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."));
    home.join("Downloads").join("Canva")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
#[tauri::command]
fn store_token(app: tauri::AppHandle, token: String) -> Result<(), String> {
    if token.is_empty() || token.len() > 8192 {
        return Err("invalid token".into());
    }
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join("oauth-token");
    // Create with 0600 from the start (no umask window), and fail loudly
    // if permissions cannot be tightened. Not an OS keyring yet.
    #[cfg(unix)]
    {
        use std::io::Write;
        use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700))
            .map_err(|e| e.to_string())?;
        let mut f = std::fs::OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .mode(0o600)
            .open(&path)
            .map_err(|e| e.to_string())?;
        f.write_all(token.as_bytes()).map_err(|e| e.to_string())?;
        f.set_permissions(std::fs::Permissions::from_mode(0o600))
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(unix))]
    std::fs::write(&path, token).map_err(|e| e.to_string())?;
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![store_token])
        .plugin(tauri_plugin_single_instance::init(|_app,_argv,_cwd|{}))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().with_shortcuts(["CmdOrCtrl+Shift+C"]).expect("shortcut").with_handler(|app, _shortcut, event| { if event.state == tauri_plugin_global_shortcut::ShortcutState::Pressed { handle_menu(app, "open-canva"); } }).build())
        .setup(|app| {
            { use tauri_plugin_deep_link::DeepLinkExt; let h=app.handle().clone(); app.deep_link().on_open_url(move |e| { for u in e.urls() { let _=h.emit("oauth-callback", u.to_string()); } }); }
            let update_item = MenuItemBuilder::with_id("check-updates", "Check for Updates").build(app)?;
            let new_item = MenuItemBuilder::with_id("new-window", "New Window").accelerator("CmdOrCtrl+N").build(app)?;
            let open_item = MenuItemBuilder::with_id("open-canva", "Open Canva").accelerator("CmdOrCtrl+O").build(app)?;
            let reload_item = MenuItemBuilder::with_id("reload", "Reload").accelerator("CmdOrCtrl+R").build(app)?;
            let downloads_item = MenuItemBuilder::with_id("downloads", "Open Downloads Folder").accelerator("CmdOrCtrl+D").build(app)?;
            let quit_item = MenuItemBuilder::with_id("quit", "Quit").accelerator("CmdOrCtrl+Q").build(app)?;
            let menu = MenuBuilder::new(app).items(&[&new_item, &open_item, &reload_item, &downloads_item, &update_item, &quit_item]).build()?;

            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Canva Linux")
                .inner_size(1280.0, 820.0)
                .min_inner_size(900.0, 600.0)
                .resizable(true)
                .menu(menu)
                .on_download(|_webview, event| {
                    if let DownloadEvent::Requested { destination, .. } = event {
                        let dir = download_dir();
                        let _ = std::fs::create_dir_all(&dir);
                        if let Some(name) = destination.file_name() {
                            *destination = dir.join(name);
                        }
                    }
                    true
                })
                .build()?;
            let _ = window.set_focus();

            let tray_menu = MenuBuilder::new(app).items(&[&new_item, &open_item, &downloads_item, &update_item, &quit_item]).build()?;
            let _tray = TrayIconBuilder::new()
                .menu(&tray_menu)
                .tooltip("Canva Linux")
                .on_menu_event(|app, event| handle_menu(app, event.id().as_ref()))
                .build(app)?;
            Ok(())
        })
        .on_menu_event(|app, event| handle_menu(app, event.id().as_ref()))
        .run(tauri::generate_context!())
        .expect("error while running Canva Linux");
}

fn handle_menu(app: &tauri::AppHandle, id: &str) {
    match id {
        "quit" => app.exit(0),
        "check-updates" => {
            let handle = app.clone();
            tauri::async_runtime::spawn(async move {
                use tauri_plugin_updater::UpdaterExt;
                if let Ok(updater) = handle.updater() {
                    if let Ok(Some(update)) = updater.check().await {
                        let _ = update.download_and_install(|_, _| {}, || {}).await;
                    }
                }
            });
        }
        "downloads" => {
            let dir = download_dir();
            let _ = std::fs::create_dir_all(&dir);
            let _ = std::process::Command::new("xdg-open").arg(dir).spawn();
        }
        "new-window" => {
            let id = WINDOW_COUNTER.fetch_add(1, Ordering::SeqCst);
            let _ = WebviewWindowBuilder::new(app, format!("window-{id}"), WebviewUrl::External("https://www.canva.com/".parse().unwrap()))
                .title("Canva Linux")
                .inner_size(1280.0, 820.0)
                .min_inner_size(900.0, 600.0)
                .build();
        }
        "open-canva" => {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
                let _ = window.eval("window.location.href='https://www.canva.com/'");
            }
        }
        "reload" => {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.eval("window.location.reload()");
            }
        }
        _ => {}
    }
}
