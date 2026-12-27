# Designs sitemap

Index of checked-in design / planning artifacts for Elephant–Goldfish workflow.

| Artifact | Purpose | Status |
|----------|---------|--------|
| [../CHANGELOG.md](../CHANGELOG.md) | Released versions (Keep a Changelog) | Living — **0.1.2** |
| [architecture.md](./architecture.md) | System design, sync, projections, Compose | Living — aligned to shipped MVP |
| [../GLOSSARY.md](../GLOSSARY.md) | DocStore / SyncEngine / projection terms | Living |
| [security.md](./security.md) | Threat model & controls (topology B) | Living |
| [ui.md](./ui.md) | SPA UI/UX contract + skill collaboration | Living |
| [../planning/PRD.md](../planning/PRD.md) | Product requirements | Living |
| [../planning/GRILL_SUMMARY.md](../planning/GRILL_SUMMARY.md) | Confirmed decisions | Living |
| [../planning/PROGRESS.md](../planning/PROGRESS.md) | Implementation vs spec matrix | Living |
| [../planning/NEXT_PLAN.md](../planning/NEXT_PLAN.md) | Phase-2 BE/FE backlog (A→B→D→C→E); Phase D includes WebP worker, PRPL, offline fonts, SW update prompt | Living |
| [../planning/ACCEPTANCE_SYNC.md](../planning/ACCEPTANCE_SYNC.md) | Two-browser sync acceptance (+ automated verify refs); production two-device pass 2026-12-17 | Living |
| [../planning/PWA_QA.md](../planning/PWA_QA.md) | Offline QA Scenario A/B; Scenario A prod PASS 2026-12-16; install/fonts/update prompt → NEXT_PLAN Phase D | Living |
| [../planning/SPLASH_QA.md](../planning/SPLASH_QA.md) | Manual first-sync splash scenarios and pass table | Living |
| [../ops/PRODUCTION-DEPLOY.md](../ops/PRODUCTION-DEPLOY.md) | Repeat production deploy / update runbook | Living — prod **v0.1.2** |
| [../ops/PRODUCTION-DEPLOY-CHECKLIST.md](../ops/PRODUCTION-DEPLOY-CHECKLIST.md) | First-time VPS deploy checklist | Living |
| `../../scripts/verify-task-images.mjs` | Automated task CRUD + blob DB verify | Living |
| `../../scripts/verify-offline-client-sim.mjs` | Offline pending blob → flush sim | Living |
| `../../scripts/smoke-compose.sh` | Compose smoke (incl. blobs + CORS) | Living |
| [../planning/SKILLS.md](../planning/SKILLS.md) | Agent skills catalog (incl. graphify) | Living |
| `../../graphify-out/GRAPH_REPORT.md` | Knowledge-graph audit (generated; gitignored) | Generated |
| [../speckit/constitution.md](../speckit/constitution.md) | Project principles | Living |
| [../speckit/specify-mvp.md](../speckit/specify-mvp.md) | MVP epic stories | Living |
| [../speckit/checklist-requirements.md](../speckit/checklist-requirements.md) | Spec quality gate | Living |

## SPA routes (web)

| Path | Purpose |
|------|---------|
| `/` | Tasks datatable + TaskSheet (detail↔edit↔create) |
| `/organize` | Tag & category library (list + create + rename + soft-delete) |
| `/auth` | Auth / devices |

Chrome: `AppHeader` full-bleed; workspace nav on `/` and `/organize`; **New task** on `/` only; **`AppFooter`** client version (`Tusk2 v{APP_VERSION}`).

## Suggested EGM next

1. Optional remaining QA: [PWA_QA.md](../planning/PWA_QA.md) Scenario B; prod-like compose smoke + CSP (install / fonts / update prompt → Phase D)
2. Next product UX: [NEXT_PLAN.md](../planning/NEXT_PLAN.md) **Phase A** (BroadcastChannel still open; sync-on-focus + TaskSheet width/wrap shipped)
3. Next hardening: NEXT_PLAN **Phase B** (rate limits, CSP, password change)
4. Drift check: code ↔ architecture checklist + NEXT_PLAN phases (first-sync adopt-client + blob CORS documented 2026-12-11)
