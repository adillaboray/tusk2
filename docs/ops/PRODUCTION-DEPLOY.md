# Production deploy runbook — Tusk2

**Purpose:** Repeatable steps for every production deploy or update.  
**First-time VPS setup** (DNS, Caddy, firewall, bootstrap): [PRODUCTION-DEPLOY-CHECKLIST.md](./PRODUCTION-DEPLOY-CHECKLIST.md).  
**PWA checks after deploy:** [PWA-PROD-MANUAL.md](./PWA-PROD-MANUAL.md).  
**Related:** [tusk2-docker-ops](../../.cursor/skills/tusk2-docker-ops/SKILL.md) · `.env.example` · [CHANGELOG.md](../../CHANGELOG.md)

Do **not** commit `.env` or paste JWT secrets into chat, tickets, or this file.

---

## Live production

| Item | Value |
|------|--------|
| App | `https://tusk2.adillaboray.my.id` |
| API | `https://tusk2-api.adillaboray.my.id` |
| VPS path | `/opt/tusk2` |
| Compose | `docker-compose.yml` (`api` + `web`) |
| Volumes | `tusk2_tusk2-sqlite`, `tusk2_tusk2-blobs` |
| TLS | Caddy on the host → `127.0.0.1:8080` (web) and `127.0.0.1:3001` (api) |
| Current release | **v0.1.2** (deployed 2026-12-25) |

Health after a successful deploy:

```bash
curl -sf https://tusk2-api.adillaboray.my.id/health
```

Expect `"ok":true` and `"version"` equal to the tag you deployed (`APP_VERSION` in `packages/shared`).

---

## When to use which doc

| Situation | Doc |
|-----------|-----|
| New VPS, DNS, Caddy, first clone | [PRODUCTION-DEPLOY-CHECKLIST.md](./PRODUCTION-DEPLOY-CHECKLIST.md) |
| Ship a new tag to the live VPS | **This runbook** |
| Offline / PWA browser QA | [PWA-PROD-MANUAL.md](./PWA-PROD-MANUAL.md) |

Prefer a **release tag** (`v0.1.2`) over floating `main`, unless you intentionally deploy unreleased `main`.

---

## Hard rules

1. Backup volumes **before** rebuild.
2. Keep existing `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. New secrets log every device out.
3. Never `docker compose down -v` on production. `-v` deletes SQLite and blobs.
4. Never commit `.env`. `chmod 600 .env`.
5. `VITE_API_URL` is baked into the **web** image. After changing it, rebuild web with `--no-cache`.
6. Use `docker compose ... up -d` so the process stays in the background. Plain `docker compose up` attaches logs and stops the session when you Ctrl+C.
7. One API replica only (SQLite one writer).
8. Do not publish ports **3001** / **8080** on the public internet. Caddy is the public entry.

---

## A. Pre-flight (laptop)

- [ ] Tag exists on GitHub: `git fetch --tags && git tag -l 'v*'`
- [ ] [CHANGELOG.md](../../CHANGELOG.md) has the matching version section
- [ ] `packages/shared` `APP_VERSION` matches the tag
- [ ] You know whether this release needs a **web rebuild** (almost always yes: UI or `APP_VERSION` change) and/or **API rebuild** (API, shared, or version bump)
- [ ] Production `.env` values stay the same unless the changelog says otherwise:
  - `WEB_ORIGIN=https://tusk2.adillaboray.my.id`
  - `VITE_API_URL=https://tusk2-api.adillaboray.my.id`
  - `LOG_LEVEL=info`

---

## B. On the VPS — backup

Workbench as `root` works. Prefer `su - deploy` when that user owns `/opt/tusk2`. If `git` reports `dubious ownership`, see [checklist §C2](./PRODUCTION-DEPLOY-CHECKLIST.md#c2-git-on-vps-ownership).

```bash
cd /opt/tusk2
docker volume ls | grep tusk2
```

Confirm both volumes exist:

- `tusk2_tusk2-sqlite`
- `tusk2_tusk2-blobs`

```bash
mkdir -p /opt/tusk2-backups
docker run --rm \
  -v tusk2_tusk2-sqlite:/sqlite \
  -v tusk2_tusk2-blobs:/blobs \
  -v /opt/tusk2-backups:/backup \
  alpine tar czf /backup/tusk2-$(date +%F).tgz -C / sqlite blobs

ls -lh /opt/tusk2-backups/tusk2-$(date +%F).tgz
```

The tarball must exist and be non-empty. Copy it off the VPS when you can. Cron / off-server retention is still Phase 8 in the checklist.

---

## C. Checkout the release

```bash
cd /opt/tusk2
git fetch --tags
git checkout v0.1.2          # replace with the tag you are shipping
git log -1 --oneline
git status
```

Expect:

- `HEAD` at the release commit (detached HEAD at a tag is normal)
- working tree clean
- `git log -1` shows `chore: release vX.Y.Z`

Do **not** edit tracked files on the server. Do **not** `cat .env` into chat or screenshots.

Check env **without printing secrets**:

```bash
grep -E '^(WEB_ORIGIN|VITE_API_URL|LOG_LEVEL)=' .env
stat -c '%a %n' .env
```

Expect mode `600`, production HTTPS origins, and `LOG_LEVEL=info`.

---

## D. Build and restart

Rebuild **web** without cache so the SPA gets the new `APP_VERSION` and assets:

```bash
cd /opt/tusk2
docker compose --env-file .env build --no-cache web
docker compose --env-file .env up -d --build
docker compose ps
```

Expect `tusk2-api-1` **healthy** and `tusk2-web-1` **running**.

Local checks on the VPS:

```bash
curl -s http://127.0.0.1:3001/health
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/
```

Public checks:

```bash
curl -sf https://tusk2-api.adillaboray.my.id/health
curl -sI https://tusk2.adillaboray.my.id/ | head
```

API `version` must match the tag. Caddy does not need a reload if hostnames are unchanged.

Logs (optional):

```bash
docker compose logs -f api
```

Use `-f` only when watching. Ctrl+C stops the log tail, not the containers, if they were started with `up -d`.

---

## E. Smoke (laptop or VPS with the repo)

```bash
API_URL=https://tusk2-api.adillaboray.my.id \
WEB_URL=https://tusk2.adillaboray.my.id \
./scripts/smoke-compose.sh
```

Optional deeper checks:

```bash
API_URL=https://tusk2-api.adillaboray.my.id bun ./scripts/verify-task-images.mjs
API_URL=https://tusk2-api.adillaboray.my.id bun ./scripts/verify-offline-client-sim.mjs
API_URL=https://tusk2-api.adillaboray.my.id bun ./scripts/verify-sync-matrix.mjs
```

---

## F. Browser

The service worker uses `registerType: autoUpdate` and does **not** show a reload prompt (Phase D gap). After deploy:

1. Close old tabs of `https://tusk2.adillaboray.my.id`
2. Open the app again; hard-refresh if the footer still shows the previous version
3. Footer must read `Tusk2 vX.Y.Z` for the tag you deployed
4. Sign in with the existing production account
5. Confirm the change from the changelog (for 0.1.3: a second same-browser tab updates after create/edit/delete; a virgin signed-in window may show **Loading your tasks…** once, then the account list)
6. Sync chip returns to `synced`

A tab left open across the deploy still runs the previous bundle.

---

## G. Rollback

If health, smoke, or the browser check fails:

```bash
cd /opt/tusk2
git checkout v0.1.1          # previous known-good tag
docker compose --env-file .env build --no-cache web
docker compose --env-file .env up -d --build
curl -sf https://tusk2-api.adillaboray.my.id/health
```

Rollback of **code** does not restore SQLite/blobs. If data is damaged, stop the API, restore the backup tarball into the volumes, then start again. Practice that restore before you need it (checklist Phase 8).

---

## Troubleshooting

| Symptom | Check |
|---------|--------|
| `fatal: detected dubious ownership` | Checklist §C2; use `deploy` or `safe.directory` |
| Health still shows the old version | `git log -1`; rebuild `api` and `web`; `up -d --build` |
| Footer still shows the old version | Close tabs / hard refresh; confirm web image rebuild |
| SPA calls `localhost:3001` | `VITE_API_URL` in `.env`, then `build --no-cache web` |
| Login fails after deploy | JWT secrets in `.env` changed; restore the previous secrets |
| 502 from Caddy | `docker compose ps`; proxy targets `127.0.0.1:8080` and `:3001` |
| Blob upload CORS error | `WEB_ORIGIN` must be exactly `https://tusk2.adillaboray.my.id` |
| `docker compose up` stuck in foreground | You omitted `-d`. Ctrl+C, then `docker compose --env-file .env up -d` |

---

## Deploy log

| Date | Tag | Operator | Backup file | Health version | Notes |
|------|-----|----------|-------------|----------------|-------|
| 2026-12-16 | `main` (then 0.1.0 / 0.1.1 path) | operator | — | 0.1.0 → 0.1.1 | First VPS deploy; see checklist |
| 2026-12-25 | `v0.1.2` (`7e18e66`) | operator | `/opt/tusk2-backups/tusk2-2026-12-25.tgz` (command ran; confirm `ls -lh`) | **0.1.2** | Web rebuild `--no-cache`; API health 0.1.2; footer updated after refresh |

Add a row after every production deploy.

---

## Ringkas (Bahasa Indonesia)

Setiap update produksi:

1. Pastikan tag rilis ada, changelog cocok, `APP_VERSION` cocok.  
2. Backup volume `tusk2_tusk2-sqlite` + `tusk2_tusk2-blobs` ke `/opt/tusk2-backups`.  
3. `git fetch --tags` lalu `git checkout vX.Y.Z`.  
4. Jangan ganti secret JWT. Jangan `down -v`. Jangan `cat .env` ke chat.  
5. `build --no-cache web`, lalu `docker compose --env-file .env up -d --build`.  
6. Health API harus versi baru; smoke HTTPS; footer `Tusk2 vX.Y.Z` setelah tutup tab lama.  
7. Jika gagal: checkout tag sebelumnya, rebuild, `up -d --build`.

Setup VPS pertama kali tetap di [PRODUCTION-DEPLOY-CHECKLIST.md](./PRODUCTION-DEPLOY-CHECKLIST.md).
