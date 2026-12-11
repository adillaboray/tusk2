---
name: tusk2-security
description: Applies Tusk2 security baselines for single-user auth, device-bound sync, blobs, service worker caching, and log redaction. Use when touching auth, JWT, sync endpoints, uploads, CSP, CORS, or logging.
---

# Tusk2 Security

Full model: [docs/designs/security.md](../../../docs/designs/security.md)

## Must enforce

- Password hashed (Argon2id/bcrypt); rate-limit login
- Access JWT short-lived; refresh hashed, device-scoped; revoke all devices on password change
- `ctx.userId` only from verified JWT — never trust body `userId`
- Sync/blob/projection queries scoped by `user_id`
- Blobs: MIME allowlist + size limits; no SVG; auth’d download
- SW: network-only for `/trpc`, `/sync`, `/blobs`
- Logs: no passwords, tokens, task text, or blob bytes; use requestId + hashed ids
- Parameterized SQL only; WAL; backup before migrate

## Headers / HTTP

- CORS allowlist for web origin
- CORS `allowHeaders` must include `Content-Type`, `Authorization`, `x-request-id`, **`x-file-name`** (SPA `PUT /blobs/:hash`)
- CSP on web; frame denial; nosniff
- TLS outside local dev

## Checklist before merge

- [ ] Unauth protected routes → 401
- [ ] Cross-user IDOR test fails closed
- [ ] Bad/oversized upload → 400
- [ ] Blob PUT inserts DB row + file; GET works; CORS allows `x-file-name`
- [ ] Logout/password change kills refresh
- [ ] No authed JSON in SW cache
