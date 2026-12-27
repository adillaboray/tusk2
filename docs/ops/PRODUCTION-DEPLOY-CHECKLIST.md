# Production deploy checklist — fresh VPS (Tusk2)

**Purpose:** Track progress deploying Tusk2 to a new VPS with DevOps-style practice.  
**Stack:** `docker-compose.yml` — Bun API + nginx SPA, volumes `tusk2-sqlite` / `tusk2-blobs`.  
**Related:** [PRODUCTION-DEPLOY.md](./PRODUCTION-DEPLOY.md) (repeat deploy / update) · [security design](../designs/security.md) · [tusk2-docker-ops skill](../../.cursor/skills/tusk2-docker-ops/SKILL.md) · `.env.example`

---

## How to use

1. Fill **Progress overview** as you finish each phase (`⬜ Not started` → `🟡 In progress` → `✅ Done`).
2. Check `- [ ]` items in order; sub-items can run in parallel where noted.
3. Record **Date** and **Owner** in the overview for handoffs.
4. Do not commit `.env` or secrets; this file is safe to commit.

**Your domains (fill in):**

| Item | Value |
|------|-------|
| VPS IP (IPv4) | `8.215.51.50` (public); eth0 private e.g. `172.23.x.x` |
| `app` hostname | `tusk2.adillaboray.my.id` |
| `api` hostname | `tusk2-api.adillaboray.my.id` |
| Apex (Netlify, unchanged) | `adillaboray.my.id` |
| Deploy path on server | `/opt/tusk2` |
| Release tag / commit | **v0.1.2** (`7e18e66`, prod 2026-12-25). Repeat deploys: [PRODUCTION-DEPLOY.md](./PRODUCTION-DEPLOY.md) |
| Prod URLs | App `https://tusk2.adillaboray.my.id` · API `https://tusk2-api.adillaboray.my.id` |
| VPS access | Alibaba Workbench → Ubuntu **22.04.5** LTS |

---

## Progress overview

| Phase | Topic | Status | Date completed | Notes |
|-------|--------|--------|----------------|-------|
| 0 | Pre-flight (DNS plan, secrets, release) | ✅ | 2026-12-16 | `.env` + JWT on VPS |
| 1a | VPS provider (panel) | 🟡 | 2026-12-16 | SG **internet** TCP 80/443 ✅ |
| 1b | OS hardening (SSH, UFW, users) | 🟡 | 2026-12-16 | Bootstrap selesai; ops via root Workbench |
| 2 | DNS records | ✅ | 2026-12-16 | Netlify A `tusk2` + `tusk2-api` → 8.215.51.50; dig OK |
| 3 | Docker on server | ✅ | 2026-12-16 | Bootstrap + `docker compose` OK |
| 4 | App deploy (clone, `.env`, compose) | ✅ | 2026-12-25 | v0.1.2 live; health + footer 0.1.2 |
| 5 | TLS reverse proxy (Caddy/nginx) | ✅ | 2026-12-16 | Let's Encrypt kedua host; Caddy restart pasca-SG |
| 6 | Smoke & verification | ✅ | 2026-12-16 | smoke + verify scripts PASS; PWA Scenario A manual PASS (signed-in + signed-out) |
| 7 | First use & day-2 ops | 🟡 | 2026-12-25 | Update runbook: [PRODUCTION-DEPLOY.md](./PRODUCTION-DEPLOY.md); sync/gambar multi-device belum dicatat ulang |
| 8 | Backups | 🟡 | 2026-12-25 | One-off tarball during 0.1.2 deploy; cron + off-server copy still open |
| 9 | Monitoring & alerts | ⬜ | | |
| 10 | Security sign-off | ⬜ | | |
| 11 | CI/CD (optional) | ⬜ | | |

---

## Phase 0 — Pre-flight

- [x] Choose **release tag** or commit to deploy (not untested `main` unless intentional)
- [x] Decide hostnames: **`app`** (SPA) + **`api`** (API) on same VPS IP
- [x] Generate **JWT_ACCESS_SECRET** and **JWT_REFRESH_SECRET** (32+ bytes; e.g. `openssl rand -base64 48`)
- [x] Store secrets in password manager / vault (not in git)
- [x] Draft production `.env` values (see [Required environment](#required-environment))
- [x] Confirm VPS sizing: **≥2 GB RAM** (4 GB recommended for `docker compose build`), **≥25 GB** disk
- [ ] Read [security.md](../designs/security.md) — TLS, XSS/tokens, single API writer (SQLite)

---

## Phase 1a — VPS provider (control panel)

- [x] OS image: **Ubuntu 22.04 or 24.04 LTS**
- [ ] Attach **SSH public key** at create (avoid password-only root)
- [x] **Cloud firewall** attached:
  - [ ] Allow **22/tcp** from **your IP only** (not `0.0.0.0/0` if avoidable)
  - [x] Allow **80/tcp**, **443/tcp** from anywhere (**NicType `internet`** on Alibaba)
  - [x] **Do not** expose **3001** or **8080** publicly (SG + no public compose bind yet)
- [ ] (Optional) Enable provider **automated backups / snapshots**
- [ ] (Optional) CPU / disk / uptime alerts in panel
- [ ] Hostname / tags: e.g. `tusk2-prod-01`, `env=production`

---

## Phase 1b — OS hardening (on the server)

- [x] First login (Workbench / SSH) works
- [x] `apt update && apt upgrade -y` _(via [bootstrap script](../../scripts/ops/vps-bootstrap-ubuntu22.sh))_
- [x] Create user **`deploy`** (or equivalent) with `sudo`
- [ ] Install `authorized_keys` for `deploy`; confirm `ssh deploy@<ip>`
- [ ] Harden SSH: `PermitRootLogin no`, `PasswordAuthentication no`; reload `sshd`
- [x] Install basics: `git`, `curl`, `ufw`, `fail2ban`, `unattended-upgrades`
- [x] **UFW:** allow OpenSSH, 80, 443; default deny incoming; `ufw enable`
- [ ] (Optional) Restrict SSH at UFW to your IP (matches cloud firewall)

---

## Phase 2 — DNS

- [x] **A** record: `app` → VPS IPv4 (`tusk2` @ Netlify)
- [x] **A** record: `api` → VPS IPv4 (`tusk2-api` @ Netlify)
- [ ] (Optional) **AAAA** for `app` / `api` if using IPv6 (+ firewall for v6)
- [x] TTL sensible for cutover (300–600 while testing)
- [x] Verify: `dig @8.8.8.8 +short tusk2.adillaboray.my.id A` → `8.215.51.50`
- [x] Netlify apex unchanged (not Cloudflare proxy for this setup)
- [x] Align env (planned): `WEB_ORIGIN=https://tusk2.adillaboray.my.id`, `VITE_API_URL=https://tusk2-api.adillaboray.my.id`

---

## Phase 3 — Docker on server

- [x] Install Docker (official script or distro packages)
- [x] Install **Docker Compose** plugin (`docker compose version`)
- [x] Add `deploy` to `docker` group; re-login; `docker ps` works without sudo
- [x] Create app directory, e.g. `/opt/tusk2`, owned by `deploy`

---

## Phase 4 — Application deploy

- [x] `git clone` repo into deploy path
- [x] `git checkout` release tag _(prod: `main` @ `d9c5823`)_
- [x] Create **`.env`** on server (`chmod 600`) from `.env.example` + production values
- [x] **Build** with correct `VITE_API_URL` (baked into web image); `build --no-cache web` after `.env` fix (2026-12-16)
- [x] `docker compose --env-file .env up -d --build`
- [x] `docker compose ps` — `api` healthy, `web` up
- [x] Local checks on VPS:
  - [x] `curl -s http://127.0.0.1:3001/health` → `"ok":true`
  - [x] `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/` → `200`
- [ ] (Recommended) Bind compose ports to **127.0.0.1** only via server-side override (not public 3001/8080)

---

## Phase 5 — TLS reverse proxy

- [x] Install **Caddy** or **nginx** on host (not only in containers)
- [x] Virtual host **`app.<domain>`** → `127.0.0.1:8080`
- [x] Virtual host **`api.<domain>`** → `127.0.0.1:3001`
- [x] Certificates issued (Let’s Encrypt / Caddy auto HTTPS)
- [x] Browser: `https://app.<domain>` loads SPA
- [x] Browser/curl: `https://api.<domain>/health` OK
- [x] If `VITE_API_URL` or domains changed: **rebuild `web`** and `docker compose up -d` _(done — register works)_
- [ ] (Cloudflare) Enable proxy + **Full (strict)** only after origin cert valid

---

## Phase 6 — Smoke & verification

- [x] From machine with repo tools:  
      `API_URL=https://tusk2-api.adillaboray.my.id WEB_URL=https://tusk2.adillaboray.my.id ./scripts/smoke-compose.sh` (2026-12-16)
- [x] All smoke checks **PASSED** (health, auth, tasks, web `/`, blob PUT/GET, CORS `x-file-name`)
- [x] (Optional) `bun ./scripts/verify-task-images.mjs` — prod API 2026-12-16 **ALL VERIFY CHECKS PASSED** (auto `SKIP_BLOB_DISK` for non-localhost)
- [x] (Optional) `bun ./scripts/verify-offline-client-sim.mjs` — prod 2026-12-16 **ALL OFFLINE CLIENT SIM CHECKS PASSED**
- [x] PWA manual on prod: [PWA-PROD-MANUAL.md](./PWA-PROD-MANUAL.md) — **Scenario A** signed-in + signed-out **PASS** 2026-12-16 (login while offline shows `Failed to fetch` — expected; UX → [NEXT_PLAN](../planning/NEXT_PLAN.md) Phase D)
- [ ] PWA **Scenario B** (optional): SW offline reload — same doc

---

## Phase 7 — First use & day-2 operations

- [x] Open SPA; **register** sole account (password ≥12 chars) — `https://tusk2.adillaboray.my.id` 2026-12-16
- [ ] Login from second device/browser; sync sanity check
- [ ] Upload task image; confirm blob + UI
- [x] Document update procedure: [PRODUCTION-DEPLOY.md](./PRODUCTION-DEPLOY.md) (`git fetch --tags`, checkout tag, backup, `up -d --build`)
- [x] Document log tail: `docker compose logs -f api`
- [ ] `restart: unless-stopped` on services (compose override) if desired

---

## Phase 8 — Backups

- [x] Identify volume names: `docker volume ls` (`tusk2_tusk2-sqlite`, `tusk2_tusk2-blobs`) — confirmed 2026-12-25
- [ ] Script/cron: tarball SQLite volume + blobs volume (manual one-off used 2026-12-25; see [PRODUCTION-DEPLOY.md](./PRODUCTION-DEPLOY.md) §B)
- [ ] Retention policy (e.g. 14 daily)
- [ ] **Off-server copy** (S3, another host, restic)
- [ ] **Restore drill** documented (stop API → restore volumes → start)
- [ ] Backup before schema/migration upgrades

---

## Phase 9 — Monitoring & alerts

- [ ] External uptime: `GET https://api.<domain>/health`
- [ ] External check: `https://app.<domain>/` (200)
- [ ] Disk space alert on VPS (blobs growth)
- [ ] (Optional) Log shipping from Docker stdout (JSON pino)

---

## Phase 10 — Security sign-off

- [ ] TLS on app + API; no plain HTTP for users (redirect to HTTPS)
- [ ] JWT secrets are **not** compose defaults
- [ ] `.env` not world-readable; not in git
- [ ] Ports 3001/8080 not reachable from internet
- [ ] Single API replica (SQLite one writer) — no horizontal scale without storage change
- [ ] Aware: tokens in IndexedDB → treat **XSS** as critical ([security.md](../designs/security.md), NEXT_PLAN Phase B)
- [ ] Provider + UFW both enforced (defense in depth)

---

## Phase 11 — CI/CD (optional)

- [ ] Build/push images on tag (e.g. GHCR)
- [ ] VPS pulls by **digest/tag**, not floating `latest`
- [ ] Deploy automation documents rollback (previous tag + volume backup)

---

## Required environment

Production `.env` on server (reference `.env.example`):

| Variable | Production example |
|----------|-------------------|
| `JWT_ACCESS_SECRET` | strong random |
| `JWT_REFRESH_SECRET` | strong random |
| `LOG_LEVEL` | `info` |
| `WEB_ORIGIN` | `https://app.<your-domain>` |
| `VITE_API_URL` | `https://api.<your-domain>` |

Compose also sets `DATABASE_PATH`, `BLOB_PATH`, `PORT` inside `docker-compose.yml` — no change needed for standard deploy.

**Consistency rule:** browser origin = `WEB_ORIGIN`; API URL in built SPA = `VITE_API_URL`; smoke `WEB_URL` = `WEB_ORIGIN`.

---

## Quick reference commands

```bash
# On VPS — deploy / update
cd /opt/tusk2
docker compose --env-file .env up -d --build

# Health
curl -sf https://api.<domain>/health

# Smoke (from dev machine or VPS with bun/python3)
API_URL=https://api.<domain> WEB_URL=https://app.<domain> ./scripts/smoke-compose.sh
```

---

## Runbook: Netlify apex + VPS subdomains (example)

Use when **`adillaboray.my.id`** (apex / `www`) stays on **Netlify**, while Tusk2 runs on a **VPS**. DNS for subdomains is added in **Netlify DNS**, not only at the VPS host panel.

| Host | Points to | Role |
|------|-----------|------|
| `adillaboray.my.id` | Netlify (existing) | Your static site |
| `tusk2.adillaboray.my.id` | VPS `8.215.51.50` | Tusk2 SPA |
| `tusk2-api.adillaboray.my.id` | VPS `8.215.51.50` | Tusk2 API |

**Production `.env` on VPS:**

```bash
WEB_ORIGIN=https://tusk2.adillaboray.my.id
VITE_API_URL=https://tusk2-api.adillaboray.my.id
JWT_ACCESS_SECRET=<openssl rand -base64 48>
JWT_REFRESH_SECRET=<openssl rand -base64 48>
LOG_LEVEL=info
```

### Step 1 — Netlify DNS (subdomains only)

1. Netlify → **Domains** → `adillaboray.my.id` → **DNS**.
2. **Do not** change apex/`www` records that serve the static site.
3. Add:

   | Type | Name | Value | TTL |
   |------|------|-------|-----|
   | A | `tusk2` | `8.215.51.50` | 300–3600 |
   | A | `tusk2-api` | `8.215.51.50` | 300–3600 |

4. Verify (authoritative):

   ```bash
   dig @dns1.p04.nsone.net +short tusk2.adillaboray.my.id A
   dig @dns1.p04.nsone.net +short tusk2-api.adillaboray.my.id A
   ```

   Both must print `8.215.51.50`. Records in IDCloudHost alone are ignored while NS stay on Netlify.

### Step 2 — VPS firewall

- Provider firewall + UFW: allow **22** (your IP), **80**, **443**.
- Do **not** publish **3001** / **8080** to the public internet.

### Step 3 — Docker + app on VPS

```bash
sudo mkdir -p /opt/tusk2 && sudo chown $USER:$USER /opt/tusk2
cd /opt/tusk2
git clone <repo-url> .
git checkout <release-tag>
cp .env.example .env   # fill production values above
chmod 600 .env
docker compose --env-file .env up -d --build
curl -s http://127.0.0.1:3001/health
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/
```

### Step 4 — Caddy on VPS (TLS for both subdomains)

Install Caddy; `/etc/caddy/Caddyfile`:

```caddy
tusk2.adillaboray.my.id {
    reverse_proxy 127.0.0.1:8080
}

tusk2-api.adillaboray.my.id {
    reverse_proxy 127.0.0.1:3001
}
```

```bash
sudo systemctl reload caddy
curl -sf https://tusk2-api.adillaboray.my.id/health
```

Use **DNS only** (grey cloud) on Netlify for these A records — orange-cloud proxy is not used on Netlify the same way as Cloudflare; Let’s Encrypt on the VPS needs ports 80/443 reachable on the VPS IP.

### Step 5 — Smoke test

```bash
API_URL=https://tusk2-api.adillaboray.my.id \
WEB_URL=https://tusk2.adillaboray.my.id \
./scripts/smoke-compose.sh
```

### Step 6 — Browser

Open `https://tusk2.adillaboray.my.id`, register account, test sync/images.

**Apex unchanged:** `https://adillaboray.my.id` continues to hit Netlify; only `tusk2*` hostnames hit the VPS.

---

## Alibaba ECS — Workbench

**Live (2026-12-16):** DNS Netlify → Alibaba VPS → Caddy TLS → Compose → **register OK**.

**Open ops:** Phase 7 sync/gambar multi-device, Phase 8 backup, PWA Scenario B optional, localhost-only compose ports.

### A. Security Group (panel Alibaba, sebelum TLS)

ECS → instance → **Security Group** → **Inbound**:

| Port | Source | Catatan |
|------|--------|---------|
| 22 | IP Anda / Workbench | SSH |
| 80 | 0.0.0.0/0 | HTTP + ACME |
| 443 | 0.0.0.0/0 | HTTPS |

Jangan buka **3001** / **8080**.

### B. Bootstrap (tempel di Workbench)

Copy script dari repo lokal ke VPS, atau clone repo dulu lalu:

```bash
bash /opt/tusk2/scripts/ops/vps-bootstrap-ubuntu22.sh
```

Atau satu baris setelah repo ada di `/opt/tusk2`. Tanpa repo: buat file dari [`scripts/ops/vps-bootstrap-ubuntu22.sh`](../../scripts/ops/vps-bootstrap-ubuntu22.sh) via editor Workbench.

Jika muncul *** System restart required *** setelah upgrade:

```bash
reboot
```

Tunggu ~1 menit, buka Workbench lagi.

### C. Deploy app (user `deploy` atau root)

**Git ownership:** `/opt/tusk2` dimiliki user `deploy`. Jika `git pull` sebagai `root` gagal dengan `dubious ownership`, lihat [§C2 Git on VPS](#c2-git-on-vps-ownership).

```bash
su - deploy   # disarankan — hindari safe.directory di root
cd /opt/tusk2
git clone https://github.com/adillaboray/tusk2.git .
git pull      # update; butuh commit ≥ d9c5823 untuk web Docker build
openssl rand -base64 48   # JWT_ACCESS_SECRET
openssl rand -base64 48   # JWT_REFRESH_SECRET
nano .env                  # WEB_ORIGIN, VITE_API_URL, JWT_*
chmod 600 .env
docker compose --env-file .env build --no-cache web   # setelah Dockerfile fix
docker compose --env-file .env up -d --build
curl -s http://127.0.0.1:3001/health
```

### C2. Git on VPS (ownership)

Git 2.35+ menolak operasi jika pemilik direktori repo ≠ user yang menjalankan perintah.

| Opsi | Perintah | Kapan |
|------|----------|--------|
| **A (disarankan)** | `su - deploy` lalu `cd /opt/tusk2 && git pull` | Deploy rutin |
| **B (root / Workbench)** | `git config --global --add safe.directory /opt/tusk2` lalu `git pull` | Sekali jika terpaksa root; catatan: config di **server**, bukan repo |
| **C (sekali, tanpa config)** | `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0=/opt/tusk2 git -C /opt/tusk2 pull` | Alternatif tanpa `--global` |

Setelah pull, pastikan: `git log -1 --oneline` → `d9c5823` atau lebih baru (`fix(web): Docker build...`).

### D. Caddyfile

```bash
sudo tee /etc/caddy/Caddyfile <<'EOF'
tusk2.adillaboray.my.id {
    reverse_proxy 127.0.0.1:8080
}
tusk2-api.adillaboray.my.id {
    reverse_proxy 127.0.0.1:3001
}
EOF
sudo systemctl reload caddy
curl -sf https://tusk2-api.adillaboray.my.id/health
```

---

## Docker web image (prod build)

`docker compose build web` menjalankan `tsc` + `vite build` di dalam image.

| Failure | Cause | Fix (in repo ≥ `d9c5823`) |
|---------|--------|---------------------------|
| `Cannot read file tsconfig.base.json` | Root base config not copied into build context | `COPY tsconfig.base.json` in `apps/web/Dockerfile` |
| Cascade TS errors (`import.meta`, `strictNullChecks`, …) | Same — `extends` base broken | Same |
| `@tailwindcss/oxide` native binding / Alpine | musl vs glibc | Build stage uses `oven/bun:1.1.33-debian`, not Alpine |
| Lockfile not used | Wrong glob | `COPY bun.lockb` at monorepo root |

---

## Troubleshooting (common)

| Symptom | Check |
|---------|--------|
| `fatal: detected dubious ownership` | [§C2](#c2-git-on-vps-ownership); use `deploy` or `safe.directory` |
| `web` Docker build `tsc` errors | `git pull` ≥ `d9c5823`; `build --no-cache web` |
| SPA calls `localhost:3001` / CORS loopback | Set `VITE_API_URL` in `.env`, `build --no-cache web`, hard-refresh browser; verify bundle: `curl -s https://app/assets/index-*.js \| grep -c localhost` → 0 |
| Blob upload fails / CORS | `WEB_ORIGIN` must exactly match `https://tusk2.adillaboray.my.id` |
| Let’s Encrypt fails | DNS A records point to this server; ports 80/443 open |
| 502 from proxy | `docker compose ps`; API health; proxy → 127.0.0.1:3001/8080 |
| Browser timeout, HTTP OK only after SG fix | Alibaba rules need **NicType `internet`** for 80/443, not only `intranet` |
| HTTPS TLS error after Caddy first start | Restart Caddy once public 80 is open so ACME http-01 succeeds |

---

## Checklist ringkas (Bahasa Indonesia)

Gunakan tabel **Progress overview** di atas sebagai ringkasan. Urutan kerja:

1. **Fase 0** — tag rilis, secret JWT, rencana domain.  
2. **Fase 1a/1b** — panel VPS (firewall, SSH key) + hardening Ubuntu.  
3. **Fase 2** — DNS A untuk `app` dan `api`.  
4. **Fase 3–4** — Docker, clone, `.env`, `docker compose up -d --build`.  
5. **Fase 5** — Caddy/nginx + HTTPS.  
6. **Fase 6** — `smoke-compose.sh` dengan URL HTTPS.  
7. **Fase 7–10** — akun pertama, backup, monitoring, security sign-off.  
8. **Fase 11** — opsional CI/CD.

---

*Last aligned with repo `docker-compose.yml` and ops playbook — update this doc when compose or env contract changes.*