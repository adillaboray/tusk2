# Designs sitemap

Index of checked-in design / planning artifacts for Elephant–Goldfish workflow.

| Artifact | Purpose | Status |
|----------|---------|--------|
| [architecture.md](./architecture.md) | System design, sync, projections, Compose | Living — aligned to shipped MVP |
| [security.md](./security.md) | Threat model & controls (topology B) | Living |
| [ui.md](./ui.md) | SPA UI/UX contract + skill collaboration | Living |
| [../planning/PRD.md](../planning/PRD.md) | Product requirements | Living |
| [../planning/GRILL_SUMMARY.md](../planning/GRILL_SUMMARY.md) | Confirmed decisions | Living |
| [../planning/PROGRESS.md](../planning/PROGRESS.md) | Implementation vs spec matrix | Living |
| [../planning/NEXT_PLAN.md](../planning/NEXT_PLAN.md) | Phase-2 BE/FE backlog (A→B→D→C→E) | Living |
| [../planning/ACCEPTANCE_SYNC.md](../planning/ACCEPTANCE_SYNC.md) | Two-browser sync acceptance | Living |
| [../planning/PWA_QA.md](../planning/PWA_QA.md) | PWA / offline QA checklist | Living |
| [../planning/SKILLS.md](../planning/SKILLS.md) | Agent skills catalog | Living |
| [../speckit/constitution.md](../speckit/constitution.md) | Project principles | Living |
| [../speckit/specify-mvp.md](../speckit/specify-mvp.md) | MVP epic stories | Living |
| [../speckit/checklist-requirements.md](../speckit/checklist-requirements.md) | Spec quality gate | Living |

## SPA routes (web)

| Path | Purpose |
|------|---------|
| `/` | Tasks datatable + TaskSheet (detail↔edit↔create) |
| `/organize` | Tag & category create (MVP create-only) |
| `/auth` | Auth / devices |

Chrome: `AppHeader` full-bleed; workspace nav + New task on `/` and `/organize` only.

## Suggested EGM next

1. Run / log [ACCEPTANCE_SYNC.md](../planning/ACCEPTANCE_SYNC.md) + [PWA_QA.md](../planning/PWA_QA.md)
2. Next product UX: [NEXT_PLAN.md](../planning/NEXT_PLAN.md) **Phase A** (BroadcastChannel + sync-on-focus)
3. Next hardening: NEXT_PLAN **Phase B** (rate limits, CSP, password change)
4. Drift check: code ↔ architecture checklist + NEXT_PLAN phases
