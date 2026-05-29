# Helios PM module — Claude Code session context

You are picking up work on a new module for the Helios repo (NIXELFi/helios), the Sun Devil Motorsports ground-station telemetry suite. The Chief Engineer specified a project-management module — a simplified, FSAE-focused Notion-clone — that integrates bidirectionally with the existing PDM Vault (`infra/pdm-supabase/`).

This folder contains the design artifacts from that scoping conversation. Read these first, in order:

1. `docs/decisions-log.md` — every decision the Chief Engineer made, with reasoning
2. `docs/pm-spec.md` — full specification (architecture, data model, views, sync rules, permissions)
3. `docs/pm-roadmap.md` — 16-week phased build, sliced into four 4-week phases
4. `infra/pdm-supabase/migrations/001-pm-initial-schema.sql` — runnable Supabase migration, the actual starting point

## What's been decided

- **Backend**: Supabase Postgres next to the existing Vault schema. Same database, new `pm` schema.
- **Clients**: Two — a new Tauri tab inside the Helios desktop app, and a parallel Next.js web app accessible from shop-floor laptops and phones. Both hit the same Supabase backend.
- **Bidirectional Vault sync**: Automatic. Postgres triggers handle it. Vault revision bumps auto-flag linked design tasks as `needs_review`; task completion auto-updates part lifecycle state.
- **Views**: Five — dependency graph (the differentiating feature), Gantt timeline, board (kanban), calendar, and part-centric (Vault parts show their linked tasks inline).
- **Dependency graph**: Hybrid layout. `dagre.js` computes default positions; manual drags override per node. Click any node to highlight its forward + backward dependency chain. A `critical_path` flag is denormalized onto each task for fast rendering.
- **Permissions**: Role-based — admin, lead, engineer, viewer. Configurable per subsystem (someone can be a lead in chassis and a viewer in electrical). Implemented with Postgres RLS and helper functions; see the SQL migration for the pattern.
- **Multi-year**: Projects represent a competition year (SDM26, SDM27). Multiple can be active simultaneously. A `clone_project_as_template()` function snapshots a prior year's task tree, dependencies, and milestones with date offsets — turnover-proof institutional memory.
- **Scope**: Full build, ~16 weeks. Phase 1 starts with schema + auth + table view; the dependency graph lands in Phase 2.

## Conventions to follow

- **Postgres**: `gen_random_uuid()` (pgcrypto), not `uuid_generate_v4()`. All tables have `created_at`, `updated_at`, `created_by`, `updated_by` where it makes sense. Snake_case everywhere. Enums for fixed sets. RLS on every table.
- **TypeScript**: Strict mode. `import type` for type-only imports. Zod for runtime validation at API boundaries.
- **React**: Server components by default in Next.js; `'use client'` only where state or effects are needed. TanStack Query for server state. Zustand for cross-component client state.
- **Realtime**: Supabase Realtime subscriptions on the tables every view depends on. Subscribe in mount, unsubscribe in cleanup. Don't poll.
- **Style**: Sentence case for all UI text. No emoji. Tabler outline icons. Font weights 400 and 500 only — never 600 or 700.
- **Migrations**: Numbered, idempotent where possible (`create … if not exists`). Never edit a shipped migration; add a new one.
- **Tests**: Vitest for TS, `cargo test` for any Rust crates. RLS policies tested with `pgTAP` or Supabase's local test harness.

## Tech stack

- Backend: Supabase (Postgres + Auth + Realtime + Storage)
- Web frontend: Next.js 14 App Router + React 18 + TypeScript + Tailwind
- Shared UI: new `packages/pm-ui/` workspace package (consumed by both web app and Tauri tab)
- Tauri integration: PM views built as native React components in `apps/desktop/`, importing from `packages/pm-ui/`. Same Supabase JS client; no iframe.
- Graph rendering: `react-flow` with `dagre.js` for auto-layout
- Date picker: `react-day-picker`
- Forms: `react-hook-form` + Zod
- Drag-and-drop (board view): `dnd-kit`

## Recommended first session

After reading the spec and roadmap, the first concrete work is Phase 1 Week 1:

1. Apply `001-pm-initial-schema.sql` to a dev Supabase instance and verify all tables, enums, and RLS policies compile.
2. Scaffold `apps/web/` as a Next.js app in the existing pnpm workspace. Wire Supabase Auth (magic-link or Google OAuth — confirm with the Chief Engineer).
3. Scaffold `packages/pm-ui/` and stub the `<TaskTable>` component (just renders rows, no interactivity yet).
4. Create the seed script `infra/pdm-supabase/seed.sql` with: one project (SDM26), the canonical FSAE subsystems, and a test admin user.

Ship a deployable Vercel preview of the web app showing an empty task table read from Supabase. That's the Phase 1 Week 1 exit criterion.

## What is NOT in scope

- Full Notion-style block editor (toggles, slash menu, columns, embeds beyond views/parts). Simplified blocks only — see spec.
- Real-time multi-cursor collaboration on pages. Optimistic updates and last-write-wins is fine for v1.
- AI features (no Notion-AI equivalent).
- Mobile-native apps. The web app is responsive and works on phones; that's sufficient.
- ERP / accounting integration. Stays in PM.
- Email / Slack notifications in Phase 1. Phase 3 introduces a notifications table; integrations come later.

## Open questions (ask the Chief Engineer)

These were deferred from the design conversation and should be resolved before Phase 1 Week 2:

1. Auth provider — Google OAuth (since ASU uses Google Workspace) or magic-link email? Recommend Google.
2. Hosting for the web app — Vercel (easy, free tier generous) or self-host? Recommend Vercel.
3. Whether the SDM25 (previous year's) task list should be hand-entered as the first template seed, or if v1 ships with no historical templates.
4. The subsystem taxonomy — confirm the canonical list before seeding. Suggested: chassis, suspension, powertrain, drivetrain, aero, electrical, controls, brakes, ergonomics, safety, dynamics, operations.
