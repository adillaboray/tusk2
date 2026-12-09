# Spec Kit — Tusk2

Bootstrap for Spec-Driven Development ([github/spec-kit](https://github.com/github/spec-kit)). Full `specify init` can be run later; these markdown artifacts capture constitution + specify outline now.

## Command order

```text
constitution → specify → clarify → plan → checklist → tasks → analyze → implement → converge
```

Quality gates (`clarify`, `checklist`, `analyze`) are required for this project before any app implementation pass.

## Artifacts in this folder

| File | Role |
|------|------|
| [constitution.md](./constitution.md) | Project principles |
| [specify-mvp.md](./specify-mvp.md) | MVP epic: what/why (not stack detail) |
| [checklist-requirements.md](./checklist-requirements.md) | Spec quality checklist |

Stack/architecture detail lives in [docs/designs/architecture.md](../designs/architecture.md) and feeds `/speckit.plan` later.

## Agent skills

Install `dceoy/speckit-agent-skills@*` (see [docs/planning/SKILLS.md](../planning/SKILLS.md)). When running Spec Kit commands, load `tusk2-elephant` for locked decisions.

## Progress

Track Done / Partial / Not done against this specify epic in [PROGRESS.md](../planning/PROGRESS.md).
