# Helios PM module specification

This document specifies the project-management module for the Helios telemetry suite. It is the authoritative design reference. When this spec and `decisions-log.md` agree, follow them. When they disagree, the spec is canonical; update the log entry to reflect the spec.

## 1. Mission

Give Sun Devil Motorsports a project-management tool tuned for FSAE that:

- Tracks design, manufacturing, and testing tasks against fixed competition deadlines
- Shows prerequisite chains as a navigable, queryable directed acyclic graph
- Links every task bidirectionally to parts in the existing Vault PDM
- Captures the team's institutional knowledge in a form that survives 100% annual turnover

It is not a Notion replacement, a Trello replacement, or an Asana replacement. It is an FSAE engineering operations tool that happens to share concepts with those products.

## 2. Architecture

### 2.1 Layers

The module is a peer to the existing four Helios layers (Widgets → Session → Channel Store → CSV loader). It introduces no new dependencies on those layers and depends on none of them. Its only structural dependency on the rest of Helios is the shared Supabase backend.

```
                ┌─────────────────────┐  ┌─────────────────────┐
   Clients      │  Tauri desktop tab  │  │   Next.js web app   │
                │  (trackside, native) │  │  (shop floor, web)  │
                └──────────┬──────────┘  └──────────┬──────────┘
                           │                         │
                           └────────────┬────────────┘
                                        │
                ┌─────────────────────────────────────────────┐
   Backend     │   Supabase: Postgres + Auth + Realtime       │
                │                                              │
                │   pm schema      vault schema    auth schema │
                │   ┌───────┐      ┌───────┐                  │
                │   │ tasks │◄────►│ parts │                  │
                │   │ deps  │      │ revs  │                  │
                │   │ pages │      │ BOMs  │                  │
                │   │ ...   │      │ ...   │                  │
                │   └───────┘      └───────┘                  │
                │      ▲              ▲                       │
                │      └── triggers ──┘                       │
                └─────────────────────────────────────────────┘
```

### 2.2 Why same Postgres, two schemas

The Vault is an existing engineering data store in `infra/pdm-supabase/`. Putting the PM module in a sibling schema in the same database gives us:

- Foreign keys across schemas (a `pm.task_part_link.part_id` can `references vault.parts(id)`)
- Single transaction boundary for bidirectional updates
- One auth surface (Supabase Auth users are users in both schemas)
- One RLS policy regime
- One backup, one restore, one upgrade path

The alternative — separate database, application-layer sync — was rejected because it puts the team one network hiccup away from inconsistent state, and FSAE teams have neither the SRE bandwidth nor the patience for that.

### 2.3 Shared frontend code

A new pnpm workspace package, `packages/pm-ui/`, holds the React components used by both clients (web app and Tauri tab). The Next.js web app at `apps/web/` and the new Tauri tab at `apps/desktop/src/tabs/pm/` both import from `packages/pm-ui/`. There is exactly one implementation of every component, button, card, and view. Data fetching uses the Supabase JS client; auth flows differ slightly between the two surfaces but converge on the same JWT.

## 3. Data model

The full DDL lives in `infra/pdm-supabase/migrations/001-pm-initial-schema.sql`. This section summarizes the conceptual model.

### 3.1 Core entities

- **Projects** represent a competition year (SDM26, SDM27). They have a status (active, archived, template) and may reference a `template_source_id` if cloned from a prior year.
- **Subsystems** organize work hierarchically within a project (chassis, suspension, powertrain, etc., with optional nesting like suspension → upright). Each carries weight, cost, and power targets for rollup math.
- **Tasks** are the atom of work. Title, description, status, priority, owner, dates, estimate, manufacturing-readiness level (MRL 1-9), optional parent task for sub-tasking, and two pairs of position coordinates (`auto_*` and `manual_*`) for the dependency-graph view.
- **Task dependencies** record edges between tasks. Type defaults to FS (finish-to-start); SS, FF, SF are supported for completeness but FSAE workflows are ~99% FS. A `lag_days` field handles "wait N days after predecessor finishes."
- **Milestones** are fixed-date gates (PDR, CDR, rolling chassis, first start, shakedown, comp ship). Tasks can be associated with milestones via `task_milestones`; milestone date math drives the "days to next gate" UI elements.
- **Task-part links** are the bidirectional bridge to the Vault. A task can link to many parts; a part can have many linked tasks. The `link_type` enum (designs, validates, manufactures, tests, reviews) categorizes the relationship and drives auto-sync behavior.

### 3.2 Content entities

- **Pages** are long-form documents (design reviews, post-mortems, meeting notes). Each has a type for templating, an optional parent page for nesting, and an `order_key` for sibling ordering.
- **Blocks** form a tree per page. The simplified block set is: `text`, `h1`, `h2`, `h3`, `list_item`, `todo`, `callout`, `divider`, `image`, `code`, `embed_view` (embed a saved database view), `embed_part` (embed a Vault part card). This is fewer block types than Notion by design.
- **Database views** are saved configurations: which entity, which view type, what filters, sort order, grouping, properties shown. Each user can have private views; admins can promote a view to shared.

### 3.3 Cross-cutting entities

- **Comments** are threaded and can attach to any task, page, block, part, or milestone via a polymorphic `target_type` + `target_id`.
- **Activity** is an append-only event log per project, powering the "Recent activity" feeds. Every meaningful action — task created/updated/completed, link added, rev bumped, auto-sync fired — produces an activity row.
- **Memberships** come in two flavors: `pm.team_memberships` (one row per user-project pair with a default role) and `pm.subsystem_memberships` (per-subsystem role overrides). The effective role at any point is the subsystem-level entry if present, otherwise the project-level fallback.

### 3.4 Conventions

Every table has `created_at timestamptz not null default now()` and (where the table is mutable) `updated_at timestamptz not null default now()`, maintained by a generic `pm.set_updated_at()` trigger. Mutable rows also have `created_by uuid references auth.users(id)` and `updated_by uuid references auth.users(id)` for audit. UUIDs everywhere, via `gen_random_uuid()`.

## 4. The five views

All five views read from the same underlying tables. Differences are projection, filtering, and presentation — not data.

### 4.1 Dependency graph (the headline view)

Renders tasks as nodes and `task_dependencies` rows as directed edges. Default layout is layered, computed by `dagre` and written to `tasks.auto_position_*`. Manual drags persist to `tasks.manual_position_*`, which override `auto_*` when present. A small "reset to auto" affordance per node and a global "reset all" button null out the manual fields.

Key interactions:

- **Click a node**: highlight the union of its ancestors and descendants; dim the rest. Re-click or hit Reset to clear.
- **Critical path toggle**: highlights tasks where `on_critical_path = true`. The flag is computed by a longest-path DP over the DAG, cached on every dependency or duration change.
- **Status badge per node**: small colored dot encoding `task.status` (done, in progress, blocked, needs review, todo).
- **Subsystem coloring**: node background tinted by `subsystem.color`.

Implementation: `react-flow` with custom node renderers, `dagre.js` for layout. SVG output is performant up to ~500 nodes; for larger graphs we'll consider WebGL via `react-flow`'s `<MiniMap>` or a virtualization strategy, but no FSAE project is going to hit that ceiling in v1.

### 4.2 Gantt timeline

Tasks plotted as horizontal bars against a date axis, grouped by subsystem. Dependencies render as connector arrows between bars. Milestones appear as vertical lines.

Key interactions:

- Drag a bar horizontally to change `start_date`; dragging an edge changes duration.
- Right-click a bar → "Add dependency to…" picks another task.
- A "critical path" filter dims non-critical tasks.
- Pan/zoom: month/week/day scales.

Critical observation: this view is read-mostly for the team. The graph view is where dependencies are authored; the Gantt is where the schedule is read against calendar time.

### 4.3 Board (kanban)

Vertical columns by status (`backlog`, `designing`, `manufacturing`, `testing`, `needs_review`, `blocked`, `done`). Cards are tasks; drag-and-drop between columns mutates status. Configurable grouping (by subsystem, owner, priority) for alternate slicings.

Implementation: `dnd-kit` for drag-drop. Status changes write through to Supabase optimistically, with rollback on failure.

### 4.4 Calendar

Standard month/week/day calendar showing tasks on their `due_date` and milestones on `target_date`. Click-and-drag to move a task to a new date.

This is the lightest of the views — most teams will use it to glance at upcoming deadlines rather than as the primary workspace.

### 4.5 Part-centric view

Lives on the Vault part page (not a standalone PM view). When the user navigates to a part in the Vault UI, a "Linked tasks" section appears below the part metadata, rendered with the same task table component used elsewhere. Includes the same status dots, owner avatars, and due dates.

A "Recent activity" section below it surfaces sync events: "Rev C bumped → Upright CAD flagged for review", "Upright mfg started → part marked in manufacturing", and so on.

This view is the most visible payoff of the bidirectional sync — without it, the auto-sync is invisible plumbing. With it, the engineer working on the part sees exactly which tasks are pending and what just changed.

## 5. Auto-sync rules

Every rule is a Postgres trigger. The triggers fire regardless of how the underlying data changed (web app, desktop, direct SQL, future ETL), guaranteeing consistency.

### 5.1 Vault → PM

| Event | Trigger | Effect |
|---|---|---|
| New row inserted in `vault.revisions` | `pm.on_vault_revision_bump` | For every task linked to that part via `designs` or `reviews`, set `status = needs_review`, `review_reason = "Rev N bumped"`, write a `reviewed` activity row. |
| `vault.parts.released_at` set (released for manufacturing) | `pm.on_part_released` | For every task linked via `manufactures` with `status = backlog`, set `status = designing` and notify the owner. |
| `vault.parts` row deleted | `pm.on_part_deleted` | All `pm.task_part_link` rows referencing it are deleted (cascade); affected tasks get an activity entry noting the unlink. |

### 5.2 PM → Vault

| Event | Trigger | Effect |
|---|---|---|
| `pm.tasks.status` flips to `done` AND task has a `manufactures` link | `pm.on_task_manufacture_done` | Set `vault.parts.manufactured_at = now()` on the linked part. |
| `pm.tasks.status` flips to `done` AND task has a `validates` link | `pm.on_task_validation_done` | Set `vault.parts.validated_at = now()`. |
| `pm.tasks.status` flips to `done` AND task has a `tests` link | `pm.on_task_test_done` | Append to `vault.parts.test_history` (JSONB) with `{ task_id, completed_at, owner }`. |

### 5.3 PM → PM (internal)

| Event | Trigger | Effect |
|---|---|---|
| `pm.task_dependencies` row added/removed, or `pm.tasks.estimate_days` changed | `pm.recompute_critical_path` | Recompute `on_critical_path` for every task in the project (longest-path DP, O(V+E)). |
| Any `pm.tasks` row changes | `pm.on_task_change` | Append to `pm.activity` with the diff. |

### 5.4 Auditability

Every auto-sync action writes to `pm.activity`. The activity feed on each part page and project dashboard shows the trail. If a sync misfires, the team can find exactly which rule fired, when, and on what.

## 6. Permissions

### 6.1 Roles

Four roles. Each is a value in the `pm.team_role` enum.

- **admin**: full control over the project, including managing memberships, creating subsystems, and deleting tasks. Typically the Chief Engineer and one or two delegates.
- **lead**: edits anything within their subsystem. Cannot delete projects or change memberships outside their subsystem. The natural role for subsystem leads.
- **engineer**: edits tasks they own or created. Comments on anything. Cannot delete tasks owned by others.
- **viewer**: reads everything, comments where allowed, writes nothing.

### 6.2 Per-subsystem overrides

A user has at most one row in `pm.team_memberships` per project (their default role). They may also have rows in `pm.subsystem_memberships` (their per-subsystem role). When resolving a permission check against a specific subsystem, the override is checked first; if absent, the default is used.

Example: Lin Patel is an `engineer` at the project level. She has a `lead` override for `suspension`. When viewing a suspension task, she's a lead. When viewing an electrical task, she's an engineer.

### 6.3 Implementation

Three helper functions live in the `pm` schema:

```sql
pm.user_role_in_project(uid uuid, pid uuid) → pm.team_role
pm.user_role_in_subsystem(uid uuid, sid uuid) → pm.team_role
pm.can_edit_task(uid uuid, tid uuid) → boolean
```

All RLS policies call these. The functions are `security definer` so they can read membership tables even when the policy's user can't.

### 6.4 Policy matrix

| Table | Read | Insert | Update | Delete |
|---|---|---|---|---|
| `projects` | member | admin | admin | admin |
| `subsystems` | member | admin/lead | admin/lead | admin |
| `tasks` | member | engineer+ (in sub) | `can_edit_task` | admin/lead (in sub) |
| `task_dependencies` | member | engineer+ on both endpoints | engineer+ | engineer+ |
| `task_part_link` | member | engineer+ | engineer+ | engineer+ |
| `milestones` | member | admin/lead | admin/lead | admin |
| `pages` | member | engineer+ | author or lead | author or admin |
| `blocks` | inherits page | inherits page | inherits page | inherits page |
| `comments` | member | member | author only | author or admin |
| `team_memberships` | member | admin | admin | admin |
| `subsystem_memberships` | member | admin/lead (in sub) | admin/lead | admin/lead |

## 7. Multi-year handling

### 7.1 The project lifecycle

A project transitions through:

```
template ──► active ──► archived
                ▲
                └── (clone via clone_project_as_template)
```

`active` is the working state. At year-end, the Chief Engineer marks the year's project `archived`, which makes it read-only in the UI (RLS policies enforce this). `template` is a special status for projects that aren't real cars but exist as starting points for cloning.

### 7.2 Cross-year templates

`pm.clone_project_as_template(source_id, new_name, new_car_year, new_car_code)` performs:

1. Insert a new `pm.projects` row with `template_source_id = source_id`, `status = active`.
2. Clone all `pm.subsystems` (preserve hierarchy via a temporary mapping table from old ID to new ID).
3. Clone all `pm.tasks` and `pm.milestones`, applying a date offset of one year. Statuses reset to `backlog` (the new year hasn't done anything yet). MRLs reset to null.
4. Clone all `pm.task_dependencies` and `pm.task_milestones`, remapping IDs through the mapping table.
5. Skip cloning: pages, blocks, activity, comments, `task_part_link` (the new year has new parts).

The result is a populated task tree with realistic dependencies that the new year's team can refine rather than invent.

### 7.3 Knowledge transfer

In Phase 4, a `year-end review` template page type and a "lessons learned" attribute on archived tasks support intentional knowledge transfer. When a project is archived, the system prompts the Chief Engineer to author a year-end review page that's automatically copied forward into the next year's template.

## 8. Tech stack

| Layer | Choice | Rationale |
|---|---|---|
| Database | Supabase Postgres | Already in use by Vault. Single source of truth. |
| Auth | Supabase Auth + Google OAuth (recommended) | ASU is Google Workspace. Single click, no passwords. Domain-restricted. |
| Realtime | Supabase Realtime | Built-in. Subscribe to table changes in both clients. |
| File storage | Supabase Storage | For page images, attachments. |
| Web frontend | Next.js 14 App Router + React 18 + TypeScript | SSR for fast first paint, file-based routing, mature with Supabase. |
| Styling | Tailwind | Matches the speed of design iteration FSAE teams need. |
| Component primitives | shadcn/ui | Copy-paste pattern, no vendor lock-in, accessible. |
| Server state | TanStack Query | Cache management, optimistic updates, automatic refetch on focus. |
| Client state | Zustand | Lightweight, no boilerplate. |
| Forms | react-hook-form + Zod | Performance, type-safe validation. |
| Graph rendering | react-flow + dagre.js | react-flow handles drag and custom nodes; dagre lays out layered graphs. |
| Drag-and-drop | dnd-kit | Modern, accessible, well-maintained. |
| Date picker | react-day-picker | Composable, accessible. |
| Icons | Tabler outline | Already a Helios convention. |
| Tauri integration | Native React in `apps/desktop/src/tabs/pm/` | Shares `packages/pm-ui/` with the web app. |

Avoided: GraphQL (PostgREST is sufficient and ships with Supabase), tRPC (PostgREST again), Redux (Zustand is enough), Slate / Lexical / Tiptap (simplified blocks don't need them).

## 9. Out of scope (v1)

- Full Notion block editor — only the simplified block set ships.
- Slash-menu command palette inside blocks. Block creation via "+" button is sufficient.
- Real-time multi-cursor collaboration on pages. Optimistic updates + last-write-wins is acceptable.
- Mobile native apps. The responsive Next.js app works on phones.
- AI features.
- Email notifications. In-app activity feed only.
- Slack integration.
- ERP / accounting integration.
- Time tracking. Estimates are entered manually; "actual time" is not captured.
- Document version control. Pages do not have revision history in v1.
- Public sharing (read-only links to outsiders). Members only.

These are explicit non-goals, not "we'll get to them eventually" items. Adding any of them is a separate scoping conversation.

## 10. Quality bar

- Every Postgres table has RLS enabled and policies tested.
- Every UI mutation is optimistic with rollback on server failure.
- All five views work on phones (responsive down to 380px wide).
- Page-load time for a project with 500 tasks: under 1 second to interactive.
- Realtime latency from a change in one client to it appearing in another: under 200ms p95.
- Critical-path recomputation on dependency change: under 10ms for 500 tasks.
- The dependency-graph view renders 200 nodes at 60fps during drag.

## 11. Future work (post-v1)

Recorded here to acknowledge they exist, not to commit to them:

- Resource leveling (which engineer is overcommitted across subsystems)
- Workload heatmap per engineer per week
- "What-if" scenarios (clone the project, fork dependencies, compare ship dates)
- Test plan ↔ telemetry session deep linking (the conversation flagged this as future)
- Integration with the CFD tab (linking CFD sweep results to design tasks that depend on them)
- Cost rollup view (per subsystem, per project, against budget)
- Weight rollup view (same)
- Comp scoring sheet integration

None of these are in v1. Mention them when sequencing v2.
