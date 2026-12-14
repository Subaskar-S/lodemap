//! The HTTP transport against a local server: retry, backoff, limits and timeouts.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

use lodemap_core::rpc::{HttpConfig, HttpTransport, Rpc, RpcClient, RpcError, Transport};
use serde_json::json;
use std::sync::Arc;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

/// One canned HTTP reply.
#[derive(Clone)]
struct Reply {
    status: &'static str,
    headers: &'static str,
    body: String,
    /// Wait this long before answering.
    delay: Duration,
}

fn reply(status: &'static str, body: &str) -> Reply {
    Reply { status, headers: "", body: body.to_owned(), delay: Duration::ZERO }
}

/// Serves the replies in order, repeating the last one. Returns the URL and a request counter.
async fn serve(replies: Vec<Reply>) -> (String, Arc<AtomicU32>) {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("http://{}", listener.local_addr().unwrap());
    let count = Arc::new(AtomicU32::new(0));
    let counter = Arc::clone(&count);
    tokio::spawn(async move {
        loop {
            let Ok((mut socket, _)) = listener.accept().await else { return };
            let index = usize::try_from(counter.fetch_add(1, Ordering::SeqCst)).unwrap();
            let reply = replies.get(index).or(replies.last()).unwrap().clone();
            tokio::spawn(async move {
                let mut buffer = [0u8; 8192];
                let _ = socket.read(&mut buffer).await;
                tokio::time::sleep(reply.delay).await;
                let text = format!(
                    "HTTP/1.1 {}\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n{}\r\n{}",
                    reply.status,
                    reply.body.len(),
                    reply.headers,
                    reply.body
                );
                let _ = socket.write_all(text.as_bytes()).await;
                let _ = socket.shutdown().await;
            });
        }
    });
    (url, count)
}

fn fast() -> HttpConfig {
    let mut config = HttpConfig::default();
    config.allow_http = true;
    config.timeout = Duration::from_millis(500);
    config.base_delay = Duration::from_millis(5);
    config.max_delay = Duration::from_millis(50);
    config.min_interval = Duration::ZERO;
    config
}

#[tokio::test]
async fn success_returns_the_response_document() {
    let (url, count) =
        serve(vec![reply("200 OK", r#"{"jsonrpc":"2.0","id":1,"result":42}"#)]).await;
    let transport = HttpTransport::new(&url, fast()).unwrap();
    let document = transport.call("getSlot", &json!([])).await.unwrap();
    assert_eq!(document["result"], 42);
    assert_eq!(count.load(Ordering::SeqCst), 1);
}

#[tokio::test]
async fn rate_limited_then_ok_is_retried() {
    let (url, count) = serve(vec![
        reply("429 Too Many Requests", ""),
        reply("503 Service Unavailable", ""),
        reply("200 OK", r#"{"result":7}"#),
    ])
    .await;
    let rpc = Rpc::new(HttpTransport::new(&url, fast()).unwrap());
    assert_eq!(rpc.get_slot().await.unwrap().0, 7);
    assert_eq!(count.load(Ordering::SeqCst), 3);
}

#[tokio::test]
async fn persistent_server_error_stops_after_max_attempts() {
    let (url, count) = serve(vec![reply("500 Internal Server Error", "")]).await;
    let mut config = fast();
    config.max_attempts = 3;
    let transport = HttpTransport::new(&url, config).unwrap();
    let error = transport.call("getSlot", &json!([])).await.unwrap_err();
    assert_eq!(error, RpcError::Http { status: 500, attempts: 3 });
    assert_eq!(count.load(Ordering::SeqCst), 3);
}

#[tokio::test]
async fn client_error_is_not_retried() {
    let (url, count) = serve(vec![reply("400 Bad Request", "")]).await;
    let transport = HttpTransport::new(&url, fast()).unwrap();
    let error = transport.call("getSlot", &json!([])).await.unwrap_err();
    assert_eq!(error, RpcError::Http { status: 400, attempts: 1 });
    assert_eq!(count.load(Ordering::SeqCst), 1);
}

#[tokio::test]
async fn oversized_response_is_rejected() {
    let big = format!(r#"{{"result":"{}"}}"#, "x".repeat(10_000));
    let (url, _) = serve(vec![reply("200 OK", &big)]).await;
    let mut config = fast();
    config.max_response_bytes = 1_000;
    let transport = HttpTransport::new(&url, config).unwrap();
    let error = transport.call("getSlot", &json!([])).await.unwrap_err();
    assert_eq!(error, RpcError::TooLarge { limit: 1_000 });
}

#[tokio::test]
async fn slow_server_times_out_and_is_retried_then_fails() {
    let mut slow = reply("200 OK", r#"{"result":1}"#);
    slow.delay = Duration::from_secs(5);
    let (url, count) = serve(vec![slow]).await;
    let mut config = fast();
    config.timeout = Duration::from_millis(80);
    config.max_attempts = 2;
    let transport = HttpTransport::new(&url, config).unwrap();
    let error = transport.call("getSlot", &json!([])).await.unwrap_err();
    assert_eq!(error, RpcError::Timeout(80));
    assert_eq!(count.load(Ordering::SeqCst), 2);
}

#[tokio::test]
async fn non_json_body_is_malformed() {
    let (url, _) = serve(vec![reply("200 OK", "<html>not json</html>")]).await;
    let transport = HttpTransport::new(&url, fast()).unwrap();
    let error = transport.call("getSlot", &json!([])).await.unwrap_err();
    assert!(matches!(error, RpcError::Malformed(_)), "{error:?}");
}

#[tokio::test]
async fn retry_after_header_is_honoured_up_to_the_cap() {
    let mut limited = reply("429 Too Many Requests", "");
    limited.headers = "retry-after: 1\r\n";
    let (url, _) = serve(vec![limited, reply("200 OK", r#"{"result":3}"#)]).await;
    let mut config = fast();
    config.max_delay = Duration::from_millis(120);
    let transport = HttpTransport::new(&url, config).unwrap();
    let start = std::time::Instant::now();
    let document = transport.call("getSlot", &json!([])).await.unwrap();
    assert_eq!(document["result"], 3);
    // Retry-After asks for 1 s; the 120 ms cap applies, and the wait is at least the cap.
    let waited = start.elapsed();
    assert!(
        waited >= Duration::from_millis(100) && waited < Duration::from_millis(900),
        "{waited:?}"
    );
}

#[tokio::test]
async fn rate_limit_spaces_consecutive_requests() {
    let (url, _) = serve(vec![reply("200 OK", r#"{"result":1}"#)]).await;
    let mut config = fast();
    config.min_interval = Duration::from_millis(100);
    let transport = HttpTransport::new(&url, config).unwrap();
    let start = std::time::Instant::now();
    for _ in 0..3 {
        transport.call("getSlot", &json!([])).await.unwrap();
    }
    assert!(start.elapsed() >= Duration::from_millis(200), "{:?}", start.elapsed());
}

#[test]
fn plain_http_is_refused_unless_allowed() {
    let error = HttpTransport::new("http://example.com", HttpConfig::default()).unwrap_err();
    assert!(matches!(error, RpcError::Config(_)));
    assert!(HttpTransport::new("ftp://example.com", fast()).is_err());
    assert!(HttpTransport::new("https://example.com", HttpConfig::default()).is_ok());
}
