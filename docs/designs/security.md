# Security Design — Tusk2 MVP

**Threat model for topology B + single-user account**  
Related: [Architecture](./architecture.md) · [PRD](../planning/PRD.md) · [NEXT_PLAN](../planning/NEXT_PLAN.md)

---

## 1. Assets

| Asset | Sensitivity |
|-------|-------------|
| Account credentials (password hash, refresh tokens) | Critical |
| Automerge task documents (titles, descriptions) | High (PII/work content) |
| Image blobs | High |
| Device identity / sync access | High |
| JWT secrets, env config | Critical |
| Structured logs | Medium (must not contain content) |

## 2. Trust boundaries

```mermaid
flowchart TB
  Browser[Browser_PWA]
  SW[ServiceWorker]
  LocalStore[IndexedDB_LocalStore]
  Api[Bun_API]
  Db[Server_SQLite]
  BlobVol[Blob_Volume]
  Browser --> SW
  Browser --> LocalStore
  Browser -->|TLS_Bearer_JWT| Api
  Api --> Db
  Api --> BlobVol
```

- **Untrusted:** browser JS, extensions, compromised device, public network
- **Trusted:** API process, server SQLite volume, blob volume (host FS permissions)
- **Semi-trusted:** Docker host — operators must protect volumes and env files
- **Client durable store:** Automerge doc + projections + auth tokens in **IndexedDB** (not OPFS)

## 3. Actors & threats

| ID | Threat | Impact | Mitigation |
|----|--------|--------|------------|
| T1 | Credential stuffing / weak password | Account takeover → all devices’ data | Argon2id hash; min password 12; rate-limit login → NEXT_PLAN Phase B |
| T2 | Stolen refresh token | Persistent sync access | Hash refresh at rest; rotate on use; revoke all on password change (API pending); device binding |
| T3 | XSS in SPA | Read local DB + tokens | CSP (pending Phase B); harden React escaping; no `dangerouslySetInnerHTML` for task HTML; tokens in IndexedDB → XSS critical |
| T4 | CSRF on cookie sessions | Unwanted state change | Bearer-only header today → CSRF low; if cookies later: SameSite=strict + CSRF token |
| T5 | Unauthenticated sync | Read/write any user doc | Sync routes require valid access JWT + non-revoked device |
| T6 | IDOR on blobs/projections | Cross-user data leak | Every query scoped by `user_id` from JWT; automate test → NEXT_PLAN Phase B |
| T7 | Malicious image (polyglot, huge) | XSS via image, DoS disk | MIME allowlist + magic-byte sniff; size cap 5MB; 10/task; safe Content-Type; no SVG |
| T8 | SW caches private API JSON | Data leak via Cache API | Network-only for API/blobs; verify in [PWA_QA.md](../planning/PWA_QA.md) |
| T9 | Log PII | Compliance / leak | Redact bodies; never log tokens/passwords/task text (pino paths set) |
| T10 | SQLite file theft from host | Full data breach | Volume permissions; encrypt disk at rest (ops); backups access-controlled |
| T11 | Dependency / supply chain | RCE in API | Lockfiles; prefer Bun builtins; review native addons |
| T12 | OpenAPI overexposure | Attack surface map | Document only intended public routes; no internal admin in MVP |

## 4. AuthN / AuthZ design

### Registration / login

- Email unique, normalized lowercase
- Password: min length 12 (configurable); hashed with Argon2id
- On login: issue short-lived **access JWT** (e.g. 15m) + **opaque refresh** (e.g. 30d)
- Register a `devices` row (user agent / label, refresh hash)

### Tokens

- Access JWT claims: `sub` (userId), `did` (deviceId), `typ: access`
- Refresh: **opaque random string**, stored **hashed** server-side, tied to device — **not** a JWT. Env `JWT_REFRESH_SECRET` (if present) is unused today → remove/document in NEXT_PLAN Phase B.
- Password change / logout-all: set `revoked_at` on all devices; client must re-auth. **Password-change procedure + per-device revoke** → NEXT_PLAN Phase B (+ FE on `/auth`).
- MVP shipped: `logout`, `logoutAll`, `listDevices` UI.

### Authorization

- Single-user model: every resource row has `user_id`; middleware sets `ctx.userId` from JWT only
- Sync storage keyed by `user_id` — device may only sync that user’s doc
- No workspace ACL in MVP (topology C deferred — NEXT_PLAN Phase E)

**MVP token storage (current):** access + refresh in **IndexedDB** via `idb-keyval` (SPA simplicity). Treat XSS as critical; add strict CSP and prefer migrating refresh to `HttpOnly; Secure; SameSite=Strict` cookie (or BFF) before production hardening.

## 5. Sync security

- TLS required outside local dev
- Reject sync if device revoked or JWT `did` mismatch
- Limit message size / rate per device to reduce DoS (size limit exists; **rate limits** → Phase B)
- Do not accept client-asserted `userId` in sync body
- First sync adopts client Automerge doc for that `user_id`; later syncs merge shared history only

## 6. Attachment security

- Allow: `image/jpeg`, `image/png`, `image/webp` only
- Reject SVG, HTML, PDF in MVP
- Max 5MB/file, 10/task
- Store outside web root on volume; serve via authenticated handler
- Filename from client is display-only (`x-file-name`, URI-encoded); disk key = content hash
- CORS for `PUT /blobs/:hash` must allow `Authorization`, `Content-Type`, `x-file-name` (otherwise SPA meta syncs without bytes)
- Hash mismatch / magic-byte fail → 400; UPSERT into `blobs` scoped by `user_id`
- Optional Phase D: client WebP convert (often strips EXIF via canvas encode) + explicit EXIF policy; orphan blob GC deferred (Phase C)

## 7. Service worker & PWA

- Precache app shell only
- Bypass cache for authenticated endpoints
- Do not put secrets in `manifest` or SW source
- Clear sensitive caches on logout where applicable

## 8. SQLite hardening

- WAL mode; single API writer process
- Parameterized queries only (no string-concat SQL)
- Migrations versioned; backup file before migrate
- DB file path from env; not world-readable in container (`chmod` / user)

## 9. API / HTTP hardening

| Control | MVP status |
|---------|------------|
| CORS explicit web origin allowlist | Implemented |
| CORS `allowHeaders` includes `x-file-name` (SPA blob PUT) | **Implemented** (2026-12-11; smoke asserts) |
| `/health` unauthenticated, no secrets | Implemented |
| Security headers (CSP, `X-Content-Type-Options`, Referrer-Policy, frame ancestors) | **Pending** — NEXT_PLAN Phase B (nginx + API) |
| Rate limits: auth + sync + blob upload | **Pending** — NEXT_PLAN Phase B |

## 10. Logging redaction

Allowlist log fields. Deny by default for request bodies.  
Hash identifiers with a server-side pepper for correlation without raw IDs in shared log sinks if required.  
pino redact paths configured on API.

## 11. Security test checklist (MVP gate)

- [x] Unauth `sync` / `blobs` / `tasks.list` → 401 *(smoke)*
- [ ] User A token cannot read User B projection/blob (even in single-tenant tests with two accounts) — automate NEXT_PLAN Phase B
- [x] Upload `.svg` / oversized file → 400 *(API + client validation)*
- [x] Authed `PUT /blobs/:hash` inserts `blobs` row + file; `GET` returns bytes *(smoke + verify-task-images)*
- [x] CORS preflight for blob PUT allows `authorization,content-type,x-file-name` *(smoke)*
- [ ] Password change invalidates old refresh — procedure not shipped (logoutAll covers bulk revoke)
- [ ] SW cache storage has no `/trpc` JSON after browsing authenticated pages — verify via [PWA_QA.md](../planning/PWA_QA.md)
- [x] Sample logs contain no task titles or tokens *(redact paths set; spot-check recommended)*

## 12. Deferred

Hardening epics: [NEXT_PLAN.md](../planning/NEXT_PLAN.md) Phase B (rate limits, CSP, password change, per-device revoke, IDOR automation, env cleanup).

Also deferred:

- E2E encryption of CRDT payloads at rest on server
- WebAuthn / passkeys
- Org SSO
- Topology C ACL
- Malware scanning service for blobs
- EXIF strip on images (overlaps Phase D client WebP worker — canvas encode usually drops EXIF)
- Blob GC when tasks deleted / attachments detached (MVP leaves orphan content-addressed files)
