# Operations

Runbook for the hosted Lodemap site and API. It records what was checked on 16 December 2026. Steps marked `[VERIFY]` were not run and must be rehearsed before release.

## What runs where

| Part | Vercel project | URL | Deployed from |
|---|---|---|---|
| Website (Next.js) | `lodemap` | `https://lodemap-nine.vercel.app` | `web/` with the Vercel CLI |
| API (`POST /scan`, Rust function) | `lodemap-api` | `https://lodemap-api.vercel.app` | repository root with the Vercel CLI |

Team: `subaskars-projects`. The website project `lodemap` has its root directory set to `web` and is connected to the GitHub repository. The API project `lodemap-api` has the root directory `crates/lodemap-api` and is not connected, so a Rust build never starts from a push.

Git behaviour of `lodemap` (set on 16 December 2026, `web/vercel.json`): a push to any branch except `main` makes a preview deployment, and a push to `main` deploys nothing. Production changes only when the maintainer runs a deploy. `[VERIFY]` The first preview from a pushed branch has not been seen yet. Preview deployments use the Preview values of `LODEMAP_API_URL` and `LODEMAP_API_TOKEN`, so a preview scans through the production API.

The Vercel CLI is not installed globally. Use `npx vercel@latest`.

## Environment variables

Names only. Values live in the Vercel secret store and never in the repository. See `.env.example`.

| Project | Variable | Environments |
|---|---|---|
| `lodemap` | `LODEMAP_API_URL` | Production, Preview |
| `lodemap` | `LODEMAP_API_TOKEN` | Production, Preview |
| `lodemap-api` | `LODEMAP_API_TOKEN` | Production |
| `lodemap-api` | `LODEMAP_RPC_URL_MAINNET_BETA` | Production |

`LODEMAP_RPC_URL_DEVNET` is not set, so devnet scans use the public endpoint.

## Checks after a deploy

1. Open the site and each route: `/`, `/lab`, `/method`, `/about`, `/scan/token-2022-mint`. Each answers 200. An unknown report id answers 404.
2. Scan a wallet or a token mint from the home page. The report shows a "Live data" banner with a slot number.
3. Call the API without a token: `curl -s -X POST https://lodemap-api.vercel.app/scan -H 'content-type: application/json' -d '{}'`. The answer is a JSON message saying the access token is missing or wrong. This confirms the function runs and refuses unauthenticated calls. The API has no separate health route.
4. Check the response headers of the site: `content-security-policy` with a nonce, `strict-transport-security`, `x-frame-options: DENY`, `x-content-type-options: nosniff`.

## Deploy

The website project has root directory `web`, so deploy it from the repository root and name the project with environment variables. The repository root is linked to `lodemap-api` through `.vercel/`, so a plain deploy there is the API.

```sh
# Website (add --prod for production)
VERCEL_ORG_ID=team_RToWauVTpUHGJl7EhXPNl01g VERCEL_PROJECT_ID=prj_E7pzBftkmzXGImnX1vTdJeI3NpN3 npx vercel@latest deploy --prod

# API (from the repository root)
npx vercel@latest deploy --prod
```

A preview deployment of the website from the repository root was built and reached the Ready state on 16 December 2026.

Run the quality gates in `CONTRIBUTING.md` first. Deploying is an outward-facing action, so the maintainer approves it.

## Roll back

`[VERIFY]` Not rehearsed yet. The plan is to list deployments with `npx vercel@latest ls`, then promote the previous ready deployment with `npx vercel@latest promote <deployment-url>` (or `rollback`). Time the rehearsal and record the result here. Target: under 5 minutes.

## Replay fallback

When `LODEMAP_API_URL` is unset on the website project, the site offers recorded reports only and says so. To switch to replay mode, remove the variable from the Production environment and redeploy. Live scan pages then explain that live scanning is not configured. Restore the variable and redeploy to go live again. `[VERIFY]` Rehearse this once.

## Rotate secrets

- **API token:** `LODEMAP_API_TOKEN` must be identical in both projects. Set the new value in `lodemap-api` and `lodemap` (Production and Preview) with `npx vercel@latest env add`, then redeploy both. Between the two deploys, live scans fail with an authentication error.
- **RPC endpoint:** replace `LODEMAP_RPC_URL_MAINNET_BETA` in `lodemap-api` and redeploy the API. Revoke the old key at the provider afterwards. The request can never choose the endpoint.

## Rate limit

A Vercel firewall rule named "Limit live scans per IP" is published on the `lodemap` project. It matches paths that start with `/scan/live` (the live scan page and the downloads) and denies an IP after 12 requests in 60 seconds. This protects the private RPC quota. Checked on 16 December 2026: 12 requests answered 200, the next 4 answered 403, and the next request after the window answered 200. The home page was not affected. The Hobby plan allows one rate limit rule.

List it with `npx vercel@latest firewall rules list` in `web/`. To remove or change it, edit the rule and run `firewall publish`.

## Known gaps

- No uptime check, alerts or log review is set up (task 8b.4).
- The API itself has no per-visitor limit. It allows two scans at a time per instance, and its callers are the website server only.
- No staging environment. Previews exist for non-`main` branches only after a push.
- History: a stray project named `lodemap-6g45` answered HTTP 500 and was deleted on 16 December 2026.
