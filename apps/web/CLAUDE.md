# Helios PM web app (`apps/web`) — implementation & integration context

This is the **as-built** Project-Management web app for Helios (Sun Devil
Motorsports). It is the concrete implementation of the design captured in
`docs/pm/` (read `docs/pm/CLAUDE.md` for the original spec, decisions log, and
the Supabase schema). This file documents what actually exists in the repo
today and the remaining work to integrate it into the live Helios backend.

## What this is

A Next.js 14 (App Router) + React 18 + TypeScript + Tailwind app living in the
existing pnpm/turbo monorepo. It renders the full PM surface — task views,
manufacturing workflow, and a dependency graph — against an **in-memory seed
store**. It is fully interactive and demo-ready, but not yet wired to a
backend.

## Current state vs. integration target

| Concern | Today (as-built) | Integration target |
| --- | --- | --- |
| Data source | In-memory Zustand store (`src/lib/pmStore.ts`) hydrated from a static seed (`src/lib/data.ts`) | Supabase Postgres `pm` schema (`docs/pm/migrations/001-pm-initial-schema.sql`) |
| Persistence | Resets to seed on full reload; some state mirrored to `localStorage` | Postgres rows + Supabase Realtime subscriptions |
| Auth | None (open app) | Supabase Auth (Google OAuth recommended — ASU Google Workspace) |
| Backend client | `src/lib/supabase.ts` — present but **inert** (throws until env vars set) | Live browser + RSC clients, RLS-scoped queries |
| Desktop | Web only | Native React PM tab in `apps/desktop` (Tauri), importing `@helios/pm-ui` |

`src/lib/data.ts` is deliberately shaped as "what the live Supabase query
should resolve to" — each getter mirrors a future query result, so swapping the
seed for real queries is a localized change.

## Architecture

- **Routes** (`src/app/`): global views at `/[view]` and subteam-scoped views at
  `/team/[slug]/[view]`. Views: `table`, `board`, `calendar`, `gantt`, `graph`,
  `pages`, `activity` (see `VIEW_SEGMENTS` in `src/lib/nav.ts`).
- **Workspaces** (`src/lib/nav.ts`): three connected workspaces for one project
  — **Design** (all PM views), **Build** (manufacturing: `desk`, `vendors`,
  `calendar`, `gantt`), **Compete** (scaffolded placeholder). The Build calendar
  and gantt pass `manufacturingOnly` to scope rows to part/assembly/drawing
  types (`isManufacturingType` in `src/lib/filters.ts`).
- **Store** (`src/lib/pmStore.ts`): Zustand. `StoreHydrator` calls `hydrate()`
  during render (SSR + CSR) and reconciles `localStorage`-persisted projects in
  a post-mount effect. Actions (`updateTask`, `addEvent`, etc.) re-embed joined
  objects so views read denormalized rows directly.
- **Shared UI** (`packages/pm-ui`): `TaskTable`, `StatusBadge`, `TypeBadge`,
  critical-path computation, task-state color helpers, and all zod types
  (`Project`, `TaskRow`, `Subteam`, `Vendor`, `CalendarEvent`, …). This package
  is the seam the future Tauri tab consumes.
- **Key components** (`src/components/`): `Sidebar`, `ViewHeader`,
  `TaskFilterBar`, `TaskDetailSheet`, `CreateTaskDialog`, `EventDialog`,
  `TaskPeekCard`, `VendorDialog`, plus `ui/Select` and `ui/FloatingWindow`.
- **Filtering** (`src/lib/filters.ts`): `TaskFilters`, `applyFilters`,
  `applySort`, `MANUFACTURING_TYPES` / `isManufacturingType`.

## Conventions (match these)

- Sentence case for all UI text; no emoji.
- Tabler outline icons, `strokeWidth={1.5}`.
- Font weights 400/500 only.
- `snake_case` for data fields; `import type` for type-only imports.
- Reuse the canonical input/select classes and the `pm-ui` color helpers rather
  than re-deriving status/type colors.
- TypeScript strict (`noUncheckedIndexedAccess`, `noUnusedLocals`). Verify with
  `npx tsc --noEmit` in `apps/web`. Known, ignorable noise: Tabler-icon
  `propTypes` and Next `typedRoutes` `RouteImpl<string>`.

## Integration path (recommended order)

1. **Backend up**: apply `docs/pm/migrations/001-pm-initial-schema.sql` to a dev
   Supabase instance; confirm tables/enums/RLS compile. Seed one project plus
   the canonical subteams.
2. **Wire the client**: populate `apps/web/.env.local`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`); add the
   server/RSC client + auth helpers alongside `src/lib/supabase.ts`.
3. **Replace the seed**: turn `src/lib/data.ts` getters into Supabase queries;
   keep the return shapes identical so the store and views are untouched.
4. **Realtime**: subscribe in mount / unsubscribe in cleanup on the tables each
   view depends on; route changes through the existing store actions.
5. **Auth**: Google OAuth; gate routes; map RLS roles (admin/lead/engineer/
   viewer) to UI affordances.
6. **Desktop tab**: mount the `@helios/pm-ui` components in `apps/desktop`
   against the same Supabase client (no iframe).

## Debug scripts

`apps/web/scripts/debug/` holds an organized history of one-off probes used
during development (e.g. `probe-file-metrics.js` reports line count / longest
line for oversized client components). Add new probes here rather than at the
repo root.

## QA fixes baked into the initial commit

The autonomous UI QA pass found and fixed three real bugs (all verified via
typecheck + preview):

- **Sidebar hydration mismatch** — the Design workspace home href derives from
  `localStorage` (last-used view), unavailable during SSR. It is gated behind a
  mount flag so the first client render matches the server markup, then updates
  to the remembered view after mount.
- **`ViewHeader` squish** — the shared header now uses `flex-wrap` + gap so long
  view subtitles (notably Gantt) no longer collapse one word per line; actions
  wrap instead.
- **Build Gantt title** — shows "Build · Gantt" when `manufacturingOnly` is set.

## Out of scope (for the app itself)

Full Notion block editor, real-time multi-cursor, AI features, native mobile
apps, ERP/accounting, and email/Slack notifications. See `docs/pm/pm-spec.md`.
