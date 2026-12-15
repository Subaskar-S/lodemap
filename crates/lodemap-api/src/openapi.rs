//! The `OpenAPI` 3.1 description of `POST /scan`.
//!
//! The document is built from the Rust types, so it cannot drift from them: request and report
//! schemas come from `schemars`, and a test compares the result with the committed copy in
//! `docs/schema/openapi.json`. The web app generates its request types from that copy.
use crate::ScanRequest;
use lodemap_core::model::Report;
use schemars::generate::SchemaSettings;
use serde_json::{Value, json};

/// Version of this API description. Changes when a request or answer changes shape.
pub const API_SCHEMA_VERSION: &str = "0.1.0";

/// Statuses the endpoint can answer with an error, and what each one means.
const ERRORS: [(&str, &str); 9] = [
    ("400", "The body, address or format is not valid. The message says which."),
    ("401", "The bearer token is missing or wrong."),
    ("404", "No account exists at this address on this cluster."),
    ("405", "The method is not POST."),
    ("422", "The account has a layout the scanner does not support. Nothing was guessed."),
    ("500", "The scan or the report writer failed."),
    ("502", "The RPC endpoint failed. Try again shortly."),
    ("503", "The server has no access token configured."),
    ("504", "The scan or the RPC endpoint took too long."),
];

fn problem_response(description: &str) -> Value {
    json!({
        "description": description,
        "content": {
            "application/json": { "schema": { "$ref": "#/components/schemas/Problem" } }
        },
    })
}

/// The `OpenAPI` 3.1 document for the scan endpoint.
#[must_use]
pub fn openapi_document() -> Value {
    let settings = SchemaSettings::draft2020_12().with(|settings| {
        settings.definitions_path = "/components/schemas".into();
        settings.meta_schema = None;
    });
    let mut generator = settings.into_generator();
    let request = generator.subschema_for::<ScanRequest>();
    let report = generator.subschema_for::<Report>();
    let mut schemas = generator.take_definitions(true);
    schemas.insert(
        "Problem".to_owned(),
        json!({
            "type": "object",
            "description": "Every error answer is JSON with a short message that says what to do.",
            "required": ["message"],
            "additionalProperties": false,
            "properties": { "message": { "type": "string" } },
        }),
    );
    let mut responses = serde_json::Map::new();
    responses.insert(
        "200".to_owned(),
        json!({
            "description": "The report. The default format is JSON and matches the `Report` schema.",
            "headers": {
                "x-lodemap-data-mode": {
                    "description": "Whether the data was read from a cluster during this request (`live`) or replayed from recordings (`recorded`).",
                    "required": true,
                    "schema": { "type": "string", "enum": ["live", "recorded"] },
                },
            },
            "content": {
                "application/json": {
                    "schema": report,
                    "description": "A `Report` for `json`; a SARIF 2.1.0 or CycloneDX 1.6 document for `sarif` and `cbom`.",
                },
                "text/markdown": { "schema": { "type": "string" } },
                "text/html": { "schema": { "type": "string" } },
            },
        }),
    );
    for (status, description) in ERRORS {
        responses.insert(status.to_owned(), problem_response(description));
    }
    responses.insert(
        "429".to_owned(),
        json!({
            "description": "A scan is already running, or the RPC endpoint is rate limiting. Wait the number of seconds in `retry-after`.",
            "headers": {
                "retry-after": {
                    "description": "Seconds to wait.",
                    "schema": { "type": "integer", "minimum": 0 },
                },
            },
            "content": {
                "application/json": { "schema": { "$ref": "#/components/schemas/Problem" } }
            },
        }),
    );
    json!({
        "openapi": "3.1.0",
        "info": {
            "title": "Lodemap scan API",
            "version": API_SCHEMA_VERSION,
            "description": "Read-only. Scans one Solana address and answers with a report. The server chooses the RPC endpoint from the cluster name, so a caller cannot point a scan at another host. No transaction is signed or sent.",
            "license": { "name": "Apache-2.0", "identifier": "Apache-2.0" },
        },
        "paths": {
            "/scan": {
                "post": {
                    "operationId": "scan",
                    "summary": "Scan one address",
                    "security": [{ "bearer": [] }],
                    "requestBody": {
                        "required": true,
                        "content": { "application/json": { "schema": request } },
                    },
                    "responses": responses,
                },
            },
        },
        "components": {
            "securitySchemes": {
                "bearer": {
                    "type": "http",
                    "scheme": "bearer",
                    "description": "A shared secret held by the website's server. It is never sent to a browser.",
                },
            },
            "schemas": schemas,
        },
    })
}
