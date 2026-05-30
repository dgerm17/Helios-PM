# 47 — v3.8.0: Project Management module (native PM tab)

**Date:** 2026-05-30

Adds **Project Management** as a fourth native desktop tab (alongside Logs, Vault,
CFD), rendered inside the Tauri shell with no iframe. The full PM surface — task
table, board, calendar, gantt, dependency graph, pages, activity, and the
manufacturing (Build) workspace — runs on an in-memory seed store and is fully
interactive.

## Additions
- **Shared `@helios/pm-app` package** exporting a single `<PmApp/>` root consumed
  by both the desktop tab (`apps/desktop/src/modules/pm`) and `apps/web` — one
  source of truth, no duplicated views.
- **`@helios/pm-ui`** shared primitives (zod types, `TaskTable`, status/type
  badges, critical-path computation, task-state color helpers).
- Desktop wiring: PM entry in the module rail (`ModulePicker`) + a mounted-on-
  first-visit render block in `Shell.tsx` (state preserved across tab switches).
- Framework-agnostic navigation seam (`PmLocation` + `PmNavContext`) so the views
  work identically under the desktop (in-memory) and the web (URL-driven) hosts.

## Fixes
- **Seed store hydration** — hydrate the Zustand store at module load instead of
  during render; React 18's `useSyncExternalStore` committed the empty pre-hydrate
  snapshot and never re-rendered, so views showed "0 tasks" until an unrelated
  update. Eager module-scope hydration fixes the first paint.
- Web Tailwind `content` globs extended to scan `packages/pm-app/src` so utility
  classes used only inside the moved components are no longer purged.

## Out of scope
Backend/auth wiring beyond the seed store (tracked separately).
