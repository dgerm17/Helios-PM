# @helios/web

Next.js 14 (App Router) web app for the Helios PM module. Renders the five PM views (graph, Gantt, board, calendar, table) shared with the Tauri tab via [@helios/pm-ui](../../packages/pm-ui).

## Status

Frontend-only scaffold. The Vault PDM backend is being reworked in parallel; this app currently renders placeholder data from [src/lib/data.ts](src/lib/data.ts) and is not wired to a live Supabase instance.

## Run

```bash
pnpm install
pnpm --filter @helios/web dev
```

Open `http://localhost:3000`.

## Wire to Supabase (later)

1. Copy `.env.example` to `.env.local` and populate the Supabase URL and anon key.
2. Replace `getTasks()` in [src/lib/data.ts](src/lib/data.ts) with a Supabase query against `pm.tasks`.
3. See [docs/pm/CLAUDE.md](../../docs/pm/CLAUDE.md) and [docs/pm/pm-roadmap.md](../../docs/pm/pm-roadmap.md) for Phase 1 Week 2+ scope.

## Conventions

Inherited from [docs/pm/CLAUDE.md](../../docs/pm/CLAUDE.md): sentence case UI text, Tabler outline icons, font weights 400 and 500 only, server components by default.
