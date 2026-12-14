//! Function for `POST /scan`. All logic lives in the `lodemap_api` library, so this file only
//! translates between the hosting runtime and that library.
use http_body_util::{BodyExt, Limited};
use lodemap_api::{
    ApiResponse, DataMode, Gate, MAX_BODY_BYTES, authorize, handle_scan, http_transport,
};
use std::time::Duration;
use vercel_runtime::{Error, Request, Response, ResponseBody, run, service_fn};

/// Two scans at a time per instance. A scan stops after 55 seconds.
static GATE: Gate = Gate::new(2, Duration::from_secs(55));

#[tokio::main]
async fn main() -> Result<(), Error> {
    run(service_fn(handler)).await
}

async fn handler(request: Request) -> Result<Response<ResponseBody>, Error> {
    if request.method().as_str() != "POST" {
        return respond(&ApiResponse::message(405, "Use POST."), Some("POST"));
    }
    let header = request.headers().get("authorization").and_then(|value| value.to_str().ok());
    let secret = std::env::var("LODEMAP_API_TOKEN").ok();
    if let Err(refusal) = authorize(header, secret.as_deref()) {
        return respond(&refusal, None);
    }
    let limited = Limited::new(request.into_body(), MAX_BODY_BYTES.saturating_add(1));
    let Ok(collected) = limited.collect().await else {
        return respond(&ApiResponse::message(400, "The request is too large."), None);
    };
    let reply = handle_scan(&collected.to_bytes(), &GATE, DataMode::Live, |cluster| {
        // Endpoints come from the server's environment, never from the request.
        let url = std::env::var(cluster.env_name()).ok();
        http_transport(cluster, url.as_deref())
    })
    .await;
    respond(&reply, None)
}

fn respond(reply: &ApiResponse, allow: Option<&str>) -> Result<Response<ResponseBody>, Error> {
    let mut builder = Response::builder()
        .status(reply.status)
        .header("content-type", "application/json")
        .header("cache-control", "no-store");
    if let Some(mode) = reply.data_mode {
        builder = builder.header("x-lodemap-data-mode", mode.header_value());
    }
    if let Some(seconds) = reply.retry_after {
        builder = builder.header("retry-after", seconds);
    }
    if let Some(methods) = allow {
        builder = builder.header("allow", methods);
    }
    Ok(builder.body(ResponseBody::from(reply.body.clone()))?)
}
