# Requirements quality checklist — Tusk2 MVP

Use before further `/speckit.plan` / feature waves.  
Implementation status: [PROGRESS.md](../planning/PROGRESS.md)  
Phase-2 backlog: [NEXT_PLAN.md](../planning/NEXT_PLAN.md)

## Clarity

- [x] Topology chosen (B) and auth model chosen (single-user account)
- [x] In-scope vs out-of-scope documented
- [x] Offline vs online behaviors described
- [x] Attachment limits specified
- [x] Datatable pagination/filter/sort defaults specified

## Completeness

- [x] Auth + device revocation path described
- [x] Sync failure does not block local edits
- [x] Blob vs CRDT separation stated
- [x] Logging redaction stated
- [x] Compose operability stated

## Consistency

- [x] PRD ↔ Grill ↔ Architecture ↔ Security agree on B + single-user
- [x] Dual-store: client projections ≠ server Compose SQLite file
- [x] OpenAPI and tRPC share Zod source (principle)
- [x] Client projection tech documented as IndexedDB (MVP drift from OPFS SQLite)

## Testability

- [x] Success metrics / smoke tests listed in PRD
- [x] Security test checklist in security design
- [x] Compose smoke script exists (`scripts/smoke-compose.sh`)

## Implementation locks (resolved)

- [x] Bun HTTP framework: **Hono**
- [x] Sync transport MVP: **HTTP** `sync.pushPull` (base64 Automerge doc merge)
- [x] JWT storage MVP: **IndexedDB** (access + refresh); tighten to HttpOnly later if needed
- [x] List query shape: **flat** scalars for OpenAPI GET

## Remaining before “MVP complete” (ops / QA)

- [x] Image attach/preview UI wired to blob API
- [x] Tag/category filters exposed in datatable UI
- [x] Auth device list / logout UX
- [x] Blob CORS + DB insert path verified (`smoke-compose.sh`, `verify-task-images.mjs`) — 2026-12-11
- [x] First-sync Automerge adopt-client (no empty `from()` merge flake) — 2026-12-11
- [x] Offline pending-blob contract sim (`verify-offline-client-sim.mjs`) — 2026-12-11
- [x] Two-device sync acceptance **recorded** in [ACCEPTANCE_SYNC.md](../planning/ACCEPTANCE_SYNC.md) *(production two-device pass 2026-12-17; automated image path PASS)*
- [x] [PWA_QA.md](../planning/PWA_QA.md) **Scenario A** manual pass recorded *(prod 2026-12-16; offline-sim PASS; install/manifest deferred Phase D)*
- [ ] [PWA_QA.md](../planning/PWA_QA.md) **Scenario B** optional (prod-like SW) recorded if run
- [ ] Prod-like compose smoke + CSP headers gate

## Gate

Clarity/completeness/consistency remain required for new epics. Shipped product stories are tracked in PROGRESS; open boxes above are **ops/QA**, not unfinished MVP features. New work goes through Grill → Spec Kit → [NEXT_PLAN.md](../planning/NEXT_PLAN.md) phases.
