use tauri::{Emitter, Manager};
use url::Url;

#[tauri::command]
async fn start_oauth_server(window: tauri::Window) -> Result<u16, String> {
    tauri_plugin_oauth::start(move |url| {
        let _ = window.emit("oauth_redirect", url);
    })
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn cancel_oauth_server(port: u16) -> Result<(), String> {
    tauri_plugin_oauth::cancel(port).map_err(|err| err.to_string())
}

/// Opens a WebviewWindow for Supabase OAuth and intercepts the redirect via onNavigation.
/// Hash fragments (#access_token=...) are invisible to HTTP servers but are visible here.
/// Reuses an existing window if one is already open.
#[tauri::command]
async fn open_oauth_window(
    app: tauri::AppHandle,
    window: tauri::Window,
    url: String,
) -> Result<(), String> {
    // If a window with this label already exists, don't create a duplicate
    if app.get_webview_window("google-oauth").is_some() {
        return Ok(());
    }

    let parsed = Url::parse(&url).map_err(|e| format!("Invalid URL: {}", e))?;

    let _webview = tauri::webview::WebviewWindowBuilder::new(
        &app,
        "google-oauth",
        tauri::WebviewUrl::External(parsed),
    )
    .title("Sign in with Google")
    .inner_size(600.0, 700.0)
    .resizable(true)
    .on_navigation(move |nav_url| {
        let nav_str = nav_url.to_string();
        // Capture both PKCE (?code=) and implicit/hybrid (#access_token=) redirects
        if nav_str.contains("?code=") || nav_str.contains("&code=") || nav_str.contains("#access_token=") || nav_str.contains("#error=") {
            let _ = window.emit("oauth_redirect", nav_str);
            false // Block navigation — window will be closed from frontend
        } else {
            true
        }
    })
    .build()
    .map_err(|e| e.to_string())?;

    Ok(())
}

/// Close the OAuth webview window (used for cleanup/timeout).
#[tauri::command]
fn close_oauth_window(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("google-oauth") {
        w.close().map_err(|e| e.to_string())
    } else {
        Ok(())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_oauth::init())
    .plugin(tauri_plugin_opener::init())
    .plugin(
      tauri_plugin_log::Builder::default()
        .level(log::LevelFilter::Warn)
        .build(),
    )
    .setup(|_app| {
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
        start_oauth_server,
        cancel_oauth_server,
        open_oauth_window,
        close_oauth_window
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
