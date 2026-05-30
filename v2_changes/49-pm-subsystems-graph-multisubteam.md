# 49 — v3.8.0: PM subsystems, multi-subteam org, graph revamp

**Date:** 2026-05-30

Subsystem management, a cross-team org model, and a rebuilt dependency-graph view.

## Subsystem management
- Create / edit / remove **subsystems** from the sidebar: each subteam row is
  expandable to reveal its subsystems (children indented under their parent),
  each with edit/delete plus an "Add subsystem" affordance.
- New `SubsystemDialog` (name, code, optional parent — cycle-safe, color with an
  "inherit" option) and store actions `addSubsystem` / `updateSubsystem` /
  `deleteSubsystem` (delete reparents children and clears the task assignment
  rather than deleting tasks).

## Multi-subteam subsystems & tasks
- A **subsystem can span multiple subteams** (`subteam_ids[]`) and a **task can
  belong to multiple subteams** — e.g. "Outboards" = Suspension + Drivetrain +
  Brakes + DAQ. A derived **primary** subteam (`subteam_id` / embedded `subteam`)
  is kept for single-color contexts so existing views render unchanged.
- The task and subsystem editors use a multi-select subteam chip group (first =
  primary). A cross-team subsystem appears **under each member subteam** in the
  sidebar with a shared (`×N`) marker.
- Filtering (`taskMatchesScopeFilters`) and per-subteam scoping
  (`scopeTasksToSubteam`) now match on **any** membership.

## Dependency-graph revamp
- Replaced the floating filter panel with the shared **`TaskFilterBar`**
  (Search / Status / Owner / Due-from / Due-to + Subteam & Type chips + Dim/Hide),
  wired through the per-scope `filterStore` — so the graph now honors
  status/owner/date/search filtering too.
- **Task cards**: a subteam-color **ribbon** (segmented per member subteam for
  cross-team tasks), a **status readout** (status name, not just a dot), and the
  **subsystem name**.
- Added a **"Dependency"** sort (default).

## Verification
`tsc` clean on `@helios/pm-app` + `@helios/desktop` (Tabler-icon `propTypes`
noise aside); 30 `@helios/pm-app` unit tests green (filename match, subteam
mapping, any-membership filter + scope). Offline web run confirmed the filter
bar, card content, the multi-color ribbon, and Outboards under all four subteams.
