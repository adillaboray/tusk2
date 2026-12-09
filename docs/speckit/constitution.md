# Tusk2 Constitution

Establishes principles every specify/plan/tasks/implement phase must honor.

## I. Local-first

The product must remain useful offline after first load. Network sync is eventually consistent enhancement, never a hard gate on create/edit/list of the user’s own tasks.

## II. Dual-store clarity

Browser local store (Automerge + **projection store**) is the offline primary. Server SQLite in Docker is auth, sync hub, durable replica, and projection host. Do not conflate client and server databases.

MVP client projections may use **IndexedDB**; server projections remain **SQLite WAL**. Upgrading client to OPFS SQLite is allowed if it does not regress boot reliability.

## III. Schema-first contracts

Zod schemas in a shared package are the single source of truth. tRPC procedures and OpenAPI documents are generated or derived from them — never forked by hand.

## IV. CRDT for merge, projections for query

Automerge holds mergeable document state. Projection stores power pagination, filter, and sort. Lists must not full-scan CRDT histories.

## V. Security by default

Single-user auth with device-bound sessions. Every data path is scoped by authenticated `userId`. Blobs validated and stored out-of-band. Logs redact secrets and task content. Service workers must not cache authenticated API payloads.

## VI. Library-ish packages

Prefer small packages (`shared`, `ui`) with clear boundaries over dumping all logic into apps. Features should be testable at the package boundary where practical.

## VII. Operability

Docker Compose must bring up API + web + volumes + structured logs. Dev profile (`docker-compose.dev.yml`) and smoke script are first-class. Healthchecks are mandatory for API. `GET /` on API should document key routes (avoid opaque root 404).

## VIII. Curated UX

Shadcn/ui is the design system. Ship only components required by user stories. Accessibility for forms, dialogs, and tables is required. The app shell must render even if local store init fails (show toast/error — never a permanent blank page).

## IX. Spec before code / living progress

Major features need grill/PRD/specify alignment. Keep [PROGRESS.md](../planning/PROGRESS.md) updated when shipping so docs do not drift from code.

## X. Simplicity for MVP

Defer topology C, Postgres, multi-region, and heavy observability until projections, sync, and auth are proven. Prefer working HTTP sync over premature WS complexity.
