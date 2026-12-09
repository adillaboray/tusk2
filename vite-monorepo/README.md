# vite-monorepo (historical scaffold — preset `b5rRyHLq8O`)

Official Vite + Turbo monorepo scaffolded from:

```bash
npx shadcn@latest init --preset b5rRyHLq8O --template vite --monorepo --pointer -y -n vite-monorepo
```

**Scaffold preset (this folder only):** sera / stone+orange / Outfit + Oxanium / Hugeicons  
**Live Tusk2 app (`../../apps/web`):** preset `b7kBs9lVD9` (base-nova / zinc / Instrument Sans + Geist Mono / Remixicon)  
**Packages:** `apps/web`, `packages/ui` (`@workspace/ui`)

> Nested under the Tusk2 repo for convenience. It is a **separate** npm/turbo workspace (not part of Bun `apps/*` / `packages/*`). Prefer editing `@tusk2/*` under the repo root.

## Host note (WSL / old Git)

`shadcn init --template` needs **Git ≥ 2.28** (`git clone --sparse`). Ubuntu 20.04’s Git 2.25 fails. This tree was generated with Docker (`node:22-bookworm` + Git 2.39).

## Scripts

```bash
cd vite-monorepo
npm install
npm run dev
npm run build
```

## Adding components

From this folder:

```bash
npx shadcn@latest add button -c apps/web
```

## Using components

```tsx
import { Button } from "@workspace/ui/components/button";
```
