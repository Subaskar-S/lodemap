# 0009. Live scan contract between the web app and the API

## Context

The web app must show live scans, but `lodemap-api` (task 8.1) does not exist yet. The OpenAPI
document that the web client should be generated from does not exist either. The web app still
needs a fixed contract so it can be built and tested now, and so the API can be built to match.

## Decision

The web server (never the browser) calls `POST {LODEMAP_API_URL}/scan`, with `Authorization: Bearer
{LODEMAP_API_TOKEN}` when a token is set (ADR 0010), and with
`{ "address": string, "cluster": "mainnet-beta" | "devnet" }`. `LODEMAP_API_URL` is an environment
variable. When it is unset, the site says live scanning is off and offers only recorded reports.

| Answer | Meaning on the page |
| --- | --- |
| 200, JSON `Report`, header `x-lodemap-data-mode: live` or `recorded` | Report page with a live or recorded banner. A missing or unknown header is an error. |
| 404 | No account at this address on this cluster. The page offers the other cluster. |
| 429 with `Retry-After` in seconds | Rate limited. The page shows the wait time. |
| 400 or 422 with `{ "message": string }` | The API rejected the request. A short message is shown. |
| Any other status, network failure, 60 s timeout | Typed error with a retry link. |

The body is parsed with the JSON Schema generated from the Rust `Report` type. It is limited to
2,000,000 bytes, and its `target.address` must equal the requested address. Anything else is shown
as an error and no unchecked data reaches a component. Only the web server holds the API address.

## Alternatives

- Call the API from the browser. Rejected: it needs `connect-src` for another origin, and exposes the API address.
- Re-implement the scanners in TypeScript. Rejected: two sources of truth for scoring.
- Wait for the OpenAPI document. Rejected: it blocks all web work on task 8.1.

## Consequences

- When task 8.1 lands, the API must follow this table, or this record must change first.
- Task 8.2 (generated client) replaces the hand-written request type in `web/lib/api.ts`. The response check stays.
- The web tests use `web/e2e/fake-api.mjs`, which replays recorded reports and always declares `recorded`.
- There is no per-scanner progress, because the call is one request. Streaming is a later decision.

## Addendum: export formats (14 Dec 2026)

The request may also carry `"format": "json" | "markdown" | "html" | "sarif" | "cbom"`. The default
is `json`, so existing callers do not change. Any other value is a 400. The answer uses the content
type of the format (`application/json`, `text/markdown` or `text/html`), and every error stays
JSON. The report page parses only `json`. The website route `GET /scan/live/download?address=&cluster=&format=`
calls the API with the token, and sends the text unchanged as an attachment with `nosniff`. The API
runs a new scan for each request, so a download can have a later slot than the page that links to it.
The site offers these downloads only for live reports.

The request and answer are also described by an OpenAPI 3.1 document, `docs/schema/openapi.json`.
It is generated from the Rust types (`lodemap-api`, `openapi_document`) and a test fails when the
committed copy is out of date. The web app generates `lib/generated/api.ts` from it (`pnpm gen:types`),
and a compile-time check fails the build when a cluster or format is added in Rust and not in the
web lists. The report body is still checked at run time against the generated `Report` schema.
