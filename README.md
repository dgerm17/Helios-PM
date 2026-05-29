# Helios PM

Project-management web app for Helios (Sun Devil Motorsports / ASU FSAE).

This repository is a standalone extract of the PM work from the Helios monorepo,
intended to be developed here and later integrated back into Helios. It contains
**only** the PM application and the packages it depends on — none of the CFD,
physics, or Rust telemetry code from the parent repo.

## Contents

- `apps/web` — Next.js 14 (App Router) PM app: board, table, calendar, gantt,
  dependency graph, activity, and the Build manufacturing workspace. Runs
  against an in-memory seed store today (see `apps/web/CLAUDE.md`).
- `packages/pm-ui` — shared PM UI components and zod data types.
- `packages/ui` — shared theme primitives (`@helios/ui`).
- `docs/pm` — original PM spec, decisions log, roadmap, and the Supabase
  schema migration that this app is designed to integrate with.

## Getting started

```bash
pnpm install
pnpm --filter @helios/web dev   # http://localhost:3000
pnpm --filter @helios/web typecheck
```

## Where to read next

- `apps/web/CLAUDE.md` — the as-built architecture and the concrete steps to
  wire this app into the live Helios Supabase backend, auth, and the Tauri
  desktop tab.
- `docs/pm/CLAUDE.md` — the original design spec and decisions.
