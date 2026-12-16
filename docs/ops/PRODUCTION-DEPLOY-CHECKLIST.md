# Production deploy checklist — fresh VPS (Tusk2)

**Purpose:** Track progress deploying Tusk2 to a new VPS with DevOps-style practice.  
**Stack:** `docker-compose.yml` — Bun API + nginx SPA, volumes `tusk2-sqlite` / `tusk2-blobs`.  
**Related:** [security design](../designs/security.md) · [tusk2-docker-ops skill](../../.cursor/skills/tusk2-docker-ops/SKILL.md) · `.env.example`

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
| Release tag / commit | _(pilih saat deploy)_ |
| VPS access | Alibaba Workbench → Ubuntu **22.04.5** LTS |

---

## Progress overview

| Phase | Topic | Status | Date completed | Notes |
|-------|--------|--------|----------------|-------|
| 0 | Pre-flight (DNS plan, secrets, release) | 🟡 | 2026-12-16 | Hostname + sizing OK; JWT/tag saat deploy |
| 1a | VPS provider (panel) | 🟡 | 2026-12-16 | Ubuntu 22.04 ECS; cek Security Group 80/443 |
| 1b | OS hardening (SSH, UFW, users) | 🟡 | | Workbench root login; jalankan bootstrap |
| 2 | DNS records | ✅ | 2026-12-16 | Netlify A `tusk2` + `tusk2-api` → 8.215.51.50; dig OK |
| 3 | Docker on server | ⬜ | | Setelah `scripts/ops/vps-bootstrap-ubuntu22.sh` |
| 4 | App deploy (clone, `.env`, compose) | ⬜ | | |
| 5 | TLS reverse proxy (Caddy/nginx) | ⬜ | | |
| 6 | Smoke & verification | ⬜ | | |
| 7 | First use & day-2 ops | ⬜ | | |
| 8 | Backups | ⬜ | | |
| 9 | Monitoring & alerts | ⬜ | | |
| 10 | Security sign-off | ⬜ | | |
| 11 | CI/CD (optional) | ⬜ | | |

---

## Phase 0 — Pre-flight

- [ ] Choose **release tag** or commit to deploy (not untested `main` unless intentional)
- [x] Decide hostnames: **`app`** (SPA) + **`api`** (API) on same VPS IP
- [ ] Generate **JWT_ACCESS_SECRET** and **JWT_REFRESH_SECRET** (32+ bytes; e.g. `openssl rand -base64 48`)
- [ ] Store secrets in password manager / vault (not in git)
- [ ] Draft production `.env` values (see [Required environment](#required-environment))
- [x] Confirm VPS sizing: **≥2 GB RAM** (4 GB recommended for `docker compose build`), **≥25 GB** disk
- [ ] Read [security.md](../designs/security.md) — TLS, XSS/tokens, single API writer (SQLite)

---

## Phase 1a — VPS provider (control panel)

- [x] OS image: **Ubuntu 22.04 or 24.04 LTS**
- [ ] Attach **SSH public key** at create (avoid password-only root)
- [ ] **Cloud firewall** attached:
  - [ ] Allow **22/tcp** from **your IP only** (not `0.0.0.0/0` if avoidable)
  - [ ] Allow **80/tcp**, **443/tcp** from anywhere
  - [ ] **Do not** expose **3001** or **8080** publicly
- [ ] (Optional) Enable provider **automated backups / snapshots**
- [ ] (Optional) CPU / disk / uptime alerts in panel
- [ ] Hostname / tags: e.g. `tusk2-prod-01`, `env=production`

---

## Phase 1b — OS hardening (on the server)

- [x] First login (Workbench / SSH) works
- [ ] `apt update && apt upgrade -y` _(via [bootstrap script](../../scripts/ops/vps-bootstrap-ubuntu22.sh))_
- [ ] Create user **`deploy`** (or equivalent) with `sudo`
- [ ] Install `authorized_keys` for `deploy`; confirm `ssh deploy@<ip>`
- [ ] Harden SSH: `PermitRootLogin no`, `PasswordAuthentication no`; reload `sshd`
- [ ] Install basics: `git`, `curl`, `ufw`, `fail2ban`, `unattended-upgrades`
- [ ] **UFW:** allow OpenSSH, 80, 443; default deny incoming; `ufw enable`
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

- [ ] Install Docker (official script or distro packages)
- [ ] Install **Docker Compose** plugin (`docker compose version`)
- [ ] Add `deploy` to `docker` group; re-login; `docker ps` works without sudo
- [ ] Create app directory, e.g. `/opt/tusk2`, owned by `deploy`

---

## Phase 4 — Application deploy

- [ ] `git clone` repo into deploy path
- [ ] `git checkout` release tag
- [ ] Create **`.env`** on server (`chmod 600`) from `.env.example` + production values
- [ ] **Build** with correct `VITE_API_URL` (baked into web image)
- [ ] `docker compose --env-file .env up -d --build`
- [ ] `docker compose ps` — `api` healthy, `web` up
- [ ] Local checks on VPS:
  - [ ] `curl -s http://127.0.0.1:3001/health` → `"ok":true`
  - [ ] `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/` → `200`
- [ ] (Recommended) Bind compose ports to **127.0.0.1** only via server-side override (not public 3001/8080)

---

## Phase 5 — TLS reverse proxy

- [ ] Install **Caddy** or **nginx** on host (not only in containers)
- [ ] Virtual host **`app.<domain>`** → `127.0.0.1:8080`
- [ ] Virtual host **`api.<domain>`** → `127.0.0.1:3001`
- [ ] Certificates issued (Let’s Encrypt / Caddy auto HTTPS)
- [ ] Browser: `https://app.<domain>` loads SPA
- [ ] Browser/curl: `https://api.<domain>/health` OK
- [ ] If `VITE_API_URL` or domains changed: **rebuild `web`** and `docker compose up -d`
- [ ] (Cloudflare) Enable proxy + **Full (strict)** only after origin cert valid

---

## Phase 6 — Smoke & verification

- [ ] From machine with repo tools:  
      `API_URL=https://api.<domain> WEB_URL=https://app.<domain> ./scripts/smoke-compose.sh`
- [ ] All smoke checks **PASSED** (health, auth, tasks, web `/`, blob PUT/GET, CORS `x-file-name`)
- [ ] (Optional) `bun ./scripts/verify-task-images.mjs`
- [ ] (Optional) `bun ./scripts/verify-offline-client-sim.mjs`
- [ ] PWA: install / offline smoke per [PWA_QA.md](../planning/PWA_QA.md) on HTTPS origin

---

## Phase 7 — First use & day-2 operations

- [ ] Open SPA; **register** sole account (password ≥12 chars)
- [ ] Login from second device/browser; sync sanity check
- [ ] Upload task image; confirm blob + UI
- [ ] Document update procedure: `git fetch`, checkout tag, `docker compose --env-file .env up -d --build`
- [ ] Document log tail: `docker compose logs -f api`
- [ ] `restart: unless-stopped` on services (compose override) if desired

---

## Phase 8 — Backups

- [ ] Identify volume names: `docker volume ls` (`*_tusk2-sqlite`, `*_tusk2-blobs`)
- [ ] Script/cron: tarball SQLite volume + blobs volume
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

## Alibaba ECS — Workbench (langkah Anda sekarang)

**Sudah:** Phase 2 DNS ✅ · login Workbench sebagai `root` · Ubuntu 22.04 · reboot mungkin perlu setelah upgrade.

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

```bash
su - deploy   # jika bootstrap sudah buat user deploy
cd /opt/tusk2
git clone <repo-url> .
git checkout <tag>
openssl rand -base64 48   # JWT_ACCESS_SECRET
openssl rand -base64 48   # JWT_REFRESH_SECRET
nano .env                  # WEB_ORIGIN, VITE_API_URL, JWT_*
chmod 600 .env
docker compose --env-file .env up -d --build
curl -s http://127.0.0.1:3001/health
```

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

## Troubleshooting (common)

| Symptom | Check |
|---------|--------|
| SPA calls `localhost:3001` | Rebuild `web` with `VITE_API_URL` set |
| Blob upload fails / CORS | `WEB_ORIGIN` must exactly match `https://app.<domain>` |
| Let’s Encrypt fails | DNS A records point to this server; ports 80/443 open |
| 502 from proxy | `docker compose ps`; API health; proxy → 127.0.0.1:3001/8080 |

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