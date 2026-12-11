# Skills — Tusk2

Catalog of agent skills for planning and implementation.

- **Project policy skills:** [`.cursor/skills/`](../../.cursor/skills/)
- **Ecosystem skills (installed in-repo):** [`.agents/skills/`](../../.agents/skills/)
- Compliance tracker: [PROGRESS.md](./PROGRESS.md)
- UI design contract: [docs/designs/ui.md](../designs/ui.md)

---

## 1. Install from ecosystem

```bash
npx skills add mattpocock/skills@grill-me -g -y
npx skills add mattpocock/skills@to-prd -g -y
npx skills add dceoy/speckit-agent-skills@speckit-constitution -g -y
npx skills add dceoy/speckit-agent-skills@speckit-specify -g -y
npx skills add dceoy/speckit-agent-skills@speckit-clarify -g -y
npx skills add dceoy/speckit-agent-skills@speckit-plan -g -y
npx skills add dceoy/speckit-agent-skills@speckit-tasks -g -y
npx skills add dceoy/speckit-agent-skills@speckit-analyze -g -y
npx skills add dceoy/speckit-agent-skills@speckit-checklist -g -y
npx skills add boraoztunc/skills@linear-local-first-architecture -g -y

# UI (project-local under .agents/skills/)
npx skills add shadcn/ui -y
npx skills add https://github.com/nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max -y
# Apply preset to existing Tusk2 Vite app:
# pnpm dlx shadcn@latest apply --preset b7kBs9lVD9 -y -c apps/web
# optional sync reference:
# npx skills add powersync-ja/agent-skills@powersync -g -y

# Codebase knowledge graph (project-local under .agents/skills/)
npx skills add https://github.com/graphify-labs/graphify --skill graphify -y

# Git / release / architecture deepening (project-local under .agents/skills/)
npx skills add addyosmani/agent-skills@git-workflow-and-versioning -y
npx skills add jimliu/baoyu-skills@release-skills -y
npx skills add mattpocock/skills@improve-codebase-architecture -y
```

| Skill | Why |
|-------|-----|
| `grill-me` | Requirements grilling before code |
| `to-prd` | PRD structure aid |
| `speckit-*` | Spec-driven development loop |
| `linear-local-first-architecture` | Local-first patterns reference |
| `shadcn` | Official Shadcn compose/CLI/styling rules |
| `ui-ux-pro-max` | Searchable UX/responsive/a11y design intelligence |
| `graphify` | Persistent knowledge graph for architecture / file relationships |
| `git-workflow-and-versioning` | Commits, branches, PRs, semver, changelogs |
| `release-skills` | Version bump, tags, GitHub Releases |
| `improve-codebase-architecture` | Deepening scan + HTML report (user-invoked) |

Verify installs on [skills.sh](https://skills.sh/) before relying on low-install packages.  
Catalog entries: [shadcn](https://www.skills.sh/shadcn-ui/ui/shadcn), [ui-ux-pro-max](https://www.skills.sh/nextlevelbuilder/ui-ux-pro-max-skill/ui-ux-pro-max), [graphify](https://www.skills.sh/graphify-labs/graphify/graphify), [git-workflow-and-versioning](https://www.skills.sh/addyosmani/agent-skills/git-workflow-and-versioning), [release-skills](https://www.skills.sh/jimliu/baoyu-skills/release-skills), [improve-codebase-architecture](https://www.skills.sh/mattpocock/skills/improve-codebase-architecture).

## 2. Project skills (authored here)

| Skill path | Purpose |
|------------|---------|
| [.cursor/skills/tusk2-elephant](../../.cursor/skills/tusk2-elephant/SKILL.md) | Load project context, docs map, locked decisions |
| [.cursor/skills/tusk2-local-first](../../.cursor/skills/tusk2-local-first/SKILL.md) | CRDT vs projection vs blob rules (first-sync adopt-client; flush blobs before pushPull) |
| [.cursor/skills/tusk2-security](../../.cursor/skills/tusk2-security/SKILL.md) | Auth, sync, blob, SW, logging rules (CORS includes `x-file-name`) |
| [.cursor/skills/tusk2-datatable](../../.cursor/skills/tusk2-datatable/SKILL.md) | Pagination/filter/sort contract + responsive list UX |
| [.cursor/skills/tusk2-docker-ops](../../.cursor/skills/tusk2-docker-ops/SKILL.md) | Compose, volumes, health, logs, smoke + verify scripts |
| [.cursor/skills/tusk2-ui-shadcn](../../.cursor/skills/tusk2-ui-shadcn/SKILL.md) | Curated Shadcn usage policy + skill handoff |

## 3. Ecosystem skills (vendored under `.agents/skills/`)

| Skill path | Purpose |
|------------|---------|
| [.agents/skills/shadcn](../../.agents/skills/shadcn/SKILL.md) | Add/compose/fix Shadcn components |
| [.agents/skills/ui-ux-pro-max](../../.agents/skills/ui-ux-pro-max/SKILL.md) | UX search (`python scripts/search.py …`) |
| [.agents/skills/graphify](../../.agents/skills/graphify/SKILL.md) | Knowledge graph + `graphify query/path/explain` ([skills.sh](https://www.skills.sh/graphify-labs/graphify/graphify)); Cursor rule: `.cursor/rules/graphify.mdc` |
| [.agents/skills/git-workflow-and-versioning](../../.agents/skills/git-workflow-and-versioning/SKILL.md) | Git commits/branches/PRs/semver ([skills.sh](https://www.skills.sh/addyosmani/agent-skills/git-workflow-and-versioning)); rule: `.cursor/rules/git-workflow-and-versioning.mdc` |
| [.agents/skills/release-skills](../../.agents/skills/release-skills/SKILL.md) | Release bump/tags/GitHub Releases ([skills.sh](https://www.skills.sh/jimliu/baoyu-skills/release-skills)); rule: `.cursor/rules/release-skills.mdc` |
| [.agents/skills/improve-codebase-architecture](../../.agents/skills/improve-codebase-architecture/SKILL.md) | Architecture deepening + HTML report ([skills.sh](https://www.skills.sh/mattpocock/skills/improve-codebase-architecture)); rule: `.cursor/rules/improve-codebase-architecture.mdc` (user-invoked) |

### UI collaboration order

1. `tusk2-elephant` — load locked decisions + [ui.md](../designs/ui.md)
2. `ui-ux-pro-max` — responsive/a11y/pattern search (do not invent unconstrained chrome)
3. `tusk2-ui-shadcn` — enforce allow-list / screen jobs
4. `shadcn` — implement with existing tokens + curated components
5. `tusk2-datatable` — if list query or presentation contract changes

## 4. Spec Kit command order

See [docs/speckit/README.md](../speckit/README.md):

`constitution` → `specify` → `clarify` → `plan` → `checklist` → `tasks` → `analyze` → (implement later) → `converge`

## 5. EGM loop (manual)

1. Elephant: keep `docs/designs/*.md` as living specs  
2. Goldfish: fresh-context review before implement  
3. Human: approve trade-offs  
4. Drift: revisit designs when code diverges (post-implement)

## 6. When to use which

| Situation | Skill |
|-----------|--------|
| Ambiguous feature ask | grill-me → update GRILL_SUMMARY + PRD |
| Any Tusk2 coding session | tusk2-elephant first |
| Sync/offline/CRDT work | tusk2-local-first |
| Auth/blobs/headers/logs | tusk2-security |
| Table/list APIs | tusk2-datatable |
| Compose/env/volumes | tusk2-docker-ops |
| New UI surface / responsive polish | ui-ux-pro-max → tusk2-ui-shadcn → shadcn |
| Add/fix a Shadcn primitive | shadcn (CLI) + tusk2-ui-shadcn allow-list |
| Architecture / “how does X relate to Y” | graphify query/path/explain (if `graphify-out/` exists) → then Read |
| Commit / branch / PR / changelog | git-workflow-and-versioning (only when user asks to commit/PR) |
| Cut a release / bump / tag / GH Release | release-skills (confirm first; keep `APP_VERSION` aligned) |
| Deepen modules / architecture friction | improve-codebase-architecture (explicit user ask; HTML to `$TMPDIR`) |
