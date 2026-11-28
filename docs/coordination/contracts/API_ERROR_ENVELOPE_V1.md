# FamilyPoints API error envelope v1 — backend Draft PR60

**Scope:** synthetic/isolated P0 source candidate for Nov 2026 generic-401 incident. Not deployed, and NOT proof of the specific owner's localhost JWT rejection cause. No saved authentication material, no real user's pending UUID POST or session clearing is permitted in this candidate.

## Wire format

```json
{
  "status": 401,
  "error": "Unauthorized",
  "code": "AUTH_INVALID_CREDENTIALS",
  "message": "Your session is invalid or expired. Please sign in again",
  "requestId": "00000000-0000-4000-8000-000000000001"
}
```

`requestId` is generated server-side, not copied from an untrusted inbound header. Security filter/entrypoint replies and handled controller 5xx replies additionally include `X-Request-Id` with the same value and `Cache-Control: no-store`. Existing business exception handlers retain their legacy `timestamp/status/error/message` plus `code/requestId`; do not assume all framework-generated 404/500 responses already use this shape.

| HTTP | Machine code | Meaning and safe UX |
| --- | --- | --- |
| 401 | `AUTH_REQUIRED` | No usable Bearer on protected endpoint; prompt same-account sign-in, not network retry |
| 401 | `AUTH_INVALID_CREDENTIALS` | JWT malformed, expired, revoked credentials or signature invalid; reauthenticate same account; do not expose detailed reason publicly |
| 401 | `AUTH_SESSION_INVALID` | Signed workspace context cannot be authorized (e.g. revoked membership); reauthenticate/select valid workspace; do not infer history is empty |
| 403 | `ACCESS_DENIED` | Authenticated route permission failure; don't log out globally or POST blindly |
| 403 | `WORKSPACE_ACCESS_DENIED` | Workspace isolation blocked foreign/unauthorized resource |
| 404 | `WORKSPACE_NOT_FOUND` / `RESOURCE_NOT_FOUND` | Workspace absent or domain resource not found; NOT a receipt-based guarantee an earlier mutation never committed |
| 409 | `WORKSPACE_DATA_EPOCH_REQUIRED` / `WORKSPACE_DATA_EPOCH_STALE` | Data-epoch fence of a mutation; retain original pending UUID and request |
| 503 | `AUTH_SERVICE_UNAVAILABLE` | Auth account/session database/service failure; not a missing or expired credential and not safe to blind replay mutation |
| 503 | `WORKSPACE_EPOCH_UNAVAILABLE` | Data epoch lookup unavailable; fail closed |
| 500 | `INTERNAL_SERVER_ERROR` | Handled controller database failure or explicit server failure; show a safe message and correlation ID |
| 503 | `SERVICE_UNAVAILABLE` | Explicit controller service outage; not a credential failure |
| 409 | Domain machine code e.g. `REWARD_PURCHASE_OPERATION_CONFLICT` | Conflict remains distinct from 401 |
| Other business statuses | `REQUEST_REJECTED` or dedicated domain code | Do not map all failures to generic network error |

Security responses intentionally do **not** echo raw JWT, exception messages, password, SQL URL, account identifiers or diagnostics. Server logs record generated correlation ID + safe exception **class** and category, not exception.getMessage() or Authorization header value.

## Concrete incident and diagnostic procedure

Owner's Nov28 DEV browser observed `GET /workspaces/15/rewards/history?limit=25` with **HTTP 401** and old generic `Authentication is required`, while task creation works after laptop reboot. This establishes the observed HTTP response but does **not** establish whether Authorization was omitted, expired, wrong workspace, frontend token rotation, DB state, version mismatch or a secondary security rejection of an internal ERROR redispatch.

The **only safe** next local evidence is: compare request header **presence only** (never token contents) for failing history GET versus one successful workspace GET within the same app session; capture HTTP status, `code`, `requestId`, sanitized backend log category and exact frontend/backend source SHA. Task activation original V48 UUID must remain preserved; do not re-submit POST to diagnose 401.

## Error dispatch and browser correlation

Internal servlet ERROR dispatch is permitted by the security authorization rule so an original failure can retain its HTTP status. Direct REQUEST access to `/error` remains subject to normal authentication. This does not assert a uniform JSON envelope for every container-generated error. `X-Request-Id` is exposed to allowed browser origins by CORS; clients should prefer the body ID and use the header when available. Scoped JWT wiring failures and workspace authorization service 5xx failures return `AUTH_SERVICE_UNAVAILABLE`, not invalid credentials or permission denial.

## Web/Android adoption

Use a shared typed `ApiError` preserving original `status/code/requestId`, distinguish 401 reauthentication from 403 permission denial, 404 resource/receipt ambiguity, 409 epoch or duplicate intent, 5xx server failure and network timeout, localized for UA/RU/DE/EN at client boundary. Never automatically replay **POST** after 401/403/404/409/5xx or timeout on ambiguous financial/template operation. Already persisted `UNKNOWN` journal UUID is immutable and may only undergo authenticated read-only GET reconciliation.

## Verification / safety

JUnit security filter, handlers, workspace-isolation and epoch contract tests; full Java/PG CI and independent synthetic authenticated HTTP acceptance required for final candidate. Any change to PR59 accepted integrated baseline requires a new separately verified integrated SHA. BETA HOLD, all PRs Draft, no merge/tag/deploy, real family, owner phone, Contabo/production, Restore/Reset Execute or purge.
