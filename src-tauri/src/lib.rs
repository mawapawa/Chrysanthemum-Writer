use tauri::Emitter;
use std::io::{Read, Write};
use std::net::TcpListener;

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

/// Starts an HTTP server for Supabase OAuth callbacks. Tries ports 54321-54330.
/// Returns immediately after binding — does not block the main thread.
#[tauri::command]
async fn start_fixed_oauth_server(window: tauri::Window) -> Result<u16, String> {
    use std::sync::atomic::{AtomicU16, Ordering};

    let bound_port = std::sync::Arc::new(AtomicU16::new(0));
    let bound_port_clone = bound_port.clone();

    std::thread::spawn(move || {
        for port in 54321u16..54331u16 {
            match TcpListener::bind(("127.0.0.1", port)) {
                Ok(listener) => {
                    let actual_port = match listener.local_addr() {
                        Ok(addr) => addr.port(),
                        Err(_) => continue,
                    };
                    println!("[FIXED_OAUTH] Listening on 127.0.0.1:{}", actual_port);
                    bound_port_clone.store(actual_port, Ordering::SeqCst);

                    for stream in listener.incoming() {
                        match stream {
                            Ok(mut stream) => {
                                let mut buf = [0u8; 4096];
                                if let Ok(n) = stream.read(&mut buf) {
                                    let request = String::from_utf8_lossy(&buf[..n]);
                                    if let Some(line) = request.lines().next() {
                                        if let Some(path) = line.split_whitespace().nth(1) {
                                            let full_url = format!("http://127.0.0.1:{}{}", actual_port, path);
                                            if full_url.contains("?code=") || full_url.contains("&code=") || full_url.contains("?error=") {
                                                let _ = window.emit("oauth_redirect", &full_url);
                                                let _ = stream.write_all(b"HTTP/1.1 302 Found\r\nLocation: http://127.0.0.1\r\nContent-Length: 0\r\n\r\n");
                                                return;
                                            }
                                        }
                                    }
                                }
                                let _ = stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK");
                            }
                            Err(_) => break,
                        }
                    }
                    return;
                }
                Err(e) => { println!("[FIXED_OAUTH] Port {} failed: {}", port, e); }
            }
        }
    });

    // Poll until the port is set (spawned thread binds within milliseconds)
    for _ in 0..200 {
        let p = bound_port.load(Ordering::SeqCst);
        if p != 0 {
            return Ok(p);
        }
        std::thread::sleep(std::time::Duration::from_millis(10));
    }

    Err("Server failed to bind within timeout".to_string())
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
        start_fixed_oauth_server
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
