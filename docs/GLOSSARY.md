# Tusk2 glossary (architecture)

Domain terms for deepening / AI navigation. Product locks remain in [GRILL_SUMMARY.md](./planning/GRILL_SUMMARY.md).

| Term | Meaning |
|------|---------|
| **DocStore** | Client module owning Automerge doc, IndexedDB persist, local projections, and the sync-status event bus. Does not call the hub. |
| **SyncEngine** | Client module that schedules hub sync: flush pending blobs → `sync.pushPull` → merge → reproject. Talks to the hub only through injected **ports**. |
| **Port** | Injected adapter at a seam (online check, access token, blob flush, pushPull, notifyError). |
| **Projection** | Queryable task/tag/category row derived from Automerge (client IndexedDB / server SQLite). Lists never scan Automerge history. |
| **Hub** | Server sync + auth + replica (Compose SQLite + blob volume), not the browser offline primary. |
