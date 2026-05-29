# Helios PM module — 16-week roadmap

The full build is sliced into four 4-week phases. Each phase ends with something demonstrably working that the Chief Engineer can sign off on. The team does not switch off existing tools (spreadsheets, Slack threads, ad-hoc Trello boards) until Phase 4 closes — Phase 1-3 outputs run in parallel with current workflows.

Estimates assume one full-time-equivalent engineer or roughly two part-time student engineers working in parallel. Adjust accordingly.

## Phase 1 — Foundation (Weeks 1–4)

### Goal

A deployed web app that authenticates ASU users, shows a single project's tasks in a table view, and lets engineers create, edit, and reassign tasks. No dependency graph yet, no Vault linking yet.

### Week 1: Schema + auth

- Apply `001-pm-initial-schema.sql` to a development Supabase project; verify all tables, enums, helper functions, and RLS policies compile.
- Scaffold `apps/web/` as a Next.js 14 App Router app in the existing pnpm workspace. Add to `pnpm-workspace.yaml` and `turbo.json`.
- Wire Supabase Auth with Google OAuth, domain-restricted to `@asu.edu`. Add the redirect URL to the Google Cloud Console OAuth client.
- Build the bare-minimum auth flow: sign in, sign out, protected route group.
- Set up Vercel deployment with environment variables and a preview deploy per pull request.

### Week 2: Memberships + first read

- Build the admin onboarding flow: when a new project is created, the creator becomes the project admin. UI for inviting other users by email and assigning team-level roles.
- Build the subsystem-level membership override UI for the admin (or lead-of-subsystem).
- Implement `<TaskTable>` in `packages/pm-ui/`: read-only first. Supabase JS query, TanStack Query for caching, basic columns (title, owner, status, due, subsystem).
- Implement RLS policy tests with pgTAP or Supabase's local test harness. At minimum, test that a viewer can't insert and an engineer can only update their own tasks.

### Week 3: Task CRUD

- "Create task" dialog with title, subsystem, owner, due date, priority, estimate.
- Inline edit on the table for status (dropdown), owner (combobox), due date.
- Subtask support: an "Add subtask" affordance on each task row that creates a row with `parent_task_id` set.
- Optimistic updates with rollback. The UI never blocks waiting for the server.

### Week 4: Filters, sorts, polish

- Filter bar: status, subsystem, owner, due-date range. Filter state persists to the URL.
- Sort by any column. Multi-column sort (cmd-click).
- Empty states and error toasts for every failure mode.
- Loading skeletons during initial query.
- Seed the database with one project (SDM26), the canonical FSAE subsystems, and a test admin user. Document the seed script in the README.

### Phase 1 exit criteria

- Two engineers in different browsers can sign in, create tasks, and see each other's changes in real time (Supabase Realtime subscription).
- RLS policy tests pass.
- The deployed web app is bookmarked by the Chief Engineer.

### Phase 1 risks

- **Supabase RLS complexity.** Policies that compose across helper functions can be subtle. Mitigate by writing pgTAP tests as the policies are written, not after.
- **Google OAuth setup.** ASU's Google Workspace admin may need to authorize the OAuth client. Start this paperwork on day 1.
- **Tauri integration deferred.** Phase 1 ships web-only. The Tauri tab work starts in Phase 2, not Phase 1.

## Phase 2 — Dependency graph + Vault link (Weeks 5–8)

### Goal

The dependency-graph view is live, populated, and useful. Tasks bidirectionally link to Vault parts; the first auto-sync triggers fire on rev bumps.

### Week 5: Graph view scaffold

- Install `react-flow` and `dagre`. Build the `<DependencyGraph>` component in `packages/pm-ui/`.
- Render existing tasks as nodes. No edges yet — just node placement.
- Compute initial `auto_position_*` for every task using dagre's layered layout, grouped by subsystem (rows) and a heuristic phase mapping (columns).
- Persist `auto_position_*` back to the database.

### Week 6: Edges and interactions

- Edge authoring: a user can connect two task nodes by dragging from one to another. Insert into `pm.task_dependencies`.
- Edge deletion: click an edge → delete affordance.
- Click-to-trace: clicking a node highlights its ancestor + descendant chain and dims the rest.
- Manual node drag: persists to `manual_position_*`, overriding `auto_position_*`. A "reset to auto" affordance on each node nulls the manual fields.
- Critical-path computation as a Postgres function. Triggered automatically on dependency or estimate changes via the trigger `pm.recompute_critical_path`. UI shows a "Highlight critical path" toggle.

### Week 7: Vault linking

- Build the `<LinkPartDialog>`: search Vault parts by name or part number, pick a `link_type`, insert into `pm.task_part_link`.
- Show linked parts on every task detail panel: small cards with part number, name, current rev, status. Click navigates to the Vault part page.
- Implement the first auto-sync trigger: `pm.on_vault_revision_bump`. Test it manually by inserting a `vault.revisions` row and verifying linked tasks transition to `needs_review`.
- Build the part-centric view: when navigating to a Vault part, show a "Linked tasks" section using the same `<TaskTable>` component.

### Week 8: Tauri tab + polish

- Build the Tauri tab: a new entry in the Helios desktop app's tab system. Imports `packages/pm-ui/` and reuses the same Supabase client. Trades the Next.js routing layer for direct React routing.
- Confirm auth flow works in Tauri (the JWT from a browser sign-in must work in the desktop app, or the desktop app must have its own sign-in flow with `tauri-plugin-shell` to open a browser).
- Polish the graph view: zoom controls, fit-to-view button, minimap.
- Performance pass: confirm the graph view renders 200 nodes smoothly during drag.

### Phase 2 exit criteria

- The Chief Engineer can model SDM26's task tree in the graph view, set predecessor relationships, and see the critical path highlighted.
- A test rev-bump on a linked Vault part flags the linked task as `needs_review` within 200ms across both clients.
- The same graph view renders identically in the web app and the Tauri tab.

### Phase 2 risks

- **react-flow performance.** At 200 nodes with realistic edge counts, react-flow can stutter. Mitigations: virtualization, switching to its WebGL renderer, or capping the viewport node count.
- **Tauri Supabase auth.** Token persistence between browser-style sign-in and desktop session is a known pain point. The fallback is a desktop-native PAT-based sign-in for the Tauri tab, with the web app handling OAuth.
- **Vault schema not ready.** This roadmap assumes the Vault has a `vault.parts` and `vault.revisions` table. If those don't exist yet, Phase 2 Week 7-8 is blocked. Coordinate with whoever owns Vault.

## Phase 3 — Multiple views + part-centric (Weeks 9–12)

### Goal

The Gantt, board, calendar, and part-centric views all ship. Auto-sync rules in both directions are complete.

### Week 9: Gantt timeline

- Build the `<GanttView>` component. Horizontal time axis, rows grouped by subsystem, bars positioned by `start_date` and `due_date`.
- Render dependency arrows between bars.
- Drag-to-edit: dragging a bar's body changes start; dragging an edge changes duration. Both write through to Supabase.
- Render milestones as vertical lines.
- Critical-path filter (dim non-critical bars).

### Week 10: Board view

- Build the `<BoardView>` component using `dnd-kit`.
- Columns: one per status. Cards: tasks. Drag between columns mutates `status`.
- Configurable column grouping: by status (default), subsystem, owner, priority. Selector in the view's toolbar.
- Card content: title, owner avatar, due date, priority pill.

### Week 11: Calendar view + activity feed

- Build the `<CalendarView>` component. Month, week, and day modes. Tasks render on their `due_date`; milestones on their `target_date`.
- Drag-to-reschedule: dragging a task to a new date updates `due_date`.
- Build the global `<ActivityFeed>` component: paginated, query-driven, rendered on the project dashboard and as the "Recent activity" section of every part-centric view.

### Week 12: Auto-sync completion

- Implement all remaining triggers from spec section 5:
  - `pm.on_part_released` (Vault → PM)
  - `pm.on_part_deleted` (Vault → PM)
  - `pm.on_task_manufacture_done` (PM → Vault)
  - `pm.on_task_validation_done` (PM → Vault)
  - `pm.on_task_test_done` (PM → Vault)
- Each trigger has a pgTAP test that exercises the firing condition and verifies the side effect plus the activity entry.
- UI: a small badge on each linked task showing the most recent auto-sync event, with a tooltip explaining the rule.

### Phase 3 exit criteria

- The Chief Engineer chooses a view based on the question being asked, not because some views don't work yet.
- All triggers from spec section 5 are deployed and tested.
- Real teams (subsystem leads, not just the Chief Engineer) start using the tool for their daily standups.

### Phase 3 risks

- **View fragmentation.** Five views over the same data means five places to keep consistent when the schema evolves. Mitigate with a shared type-safe data layer (Zod schemas, generated TypeScript types from Postgres via supabase-cli).
- **Bidirectional sync edge cases.** A task linked to a part that's then deleted, a part with conflicting auto-updates from two tasks, a rev-bump that fires while a task is mid-edit. Add integration tests for each.

## Phase 4 — Pages, multi-year, polish (Weeks 13–16)

### Goal

Simplified block-based pages ship. Multi-year template cloning works. The tool is ready to be the team's daily driver.

### Week 13: Pages and blocks

- Build the `<Page>` component: title at top, block tree below.
- Implement each block type from spec section 3.2: text, h1-h3, list_item, todo, callout, divider, image, code, embed_view, embed_part.
- Block creation: "+" button below each block opens a small picker. No slash menu in v1.
- Block reordering: drag handles on the left of each block. `dnd-kit` again.
- Block deletion: trash icon on hover.
- Image uploads to Supabase Storage; embed renders the image inline.

### Week 14: Page templates

- Pre-built templates: design review (PDR/CDR sections), post-mortem, meeting notes, generic.
- "New page from template" picker.
- Pages can have a `parent_page_id`, forming a nested tree. Sidebar shows the page tree per project.
- Page search across title and block text content (Postgres full-text search).

### Week 15: Multi-year templates

- Implement `pm.clone_project_as_template()` per spec section 7.2.
- UI: a "Clone as template" affordance on archived projects. Opens a dialog for new car name, year, and code.
- Year-end review flow: when a project transitions to `archived`, prompt the admin to author a year-end review page that's automatically copied into the next year's project when cloned.
- Document the canonical FSAE subsystem taxonomy in the seed script (chassis, suspension, powertrain, drivetrain, aero, electrical, controls, brakes, ergonomics, safety, dynamics, operations) so the first project ships with a sensible default that prior years can refine.

### Week 16: Polish, training, handoff

- Performance pass: profile and fix anything slower than the spec's quality bar (page load <1s, realtime latency <200ms, critical-path recompute <10ms).
- Accessibility pass: keyboard navigation across every view, ARIA labels, focus management in dialogs.
- Documentation: a `docs/wiki/pm-module/` set of pages in the Helios wiki — user guide, admin guide, FAQ, and a "how to add a new view" developer guide.
- Training session with the SDM26 team: walk through every view, run a real planning session in the tool.
- Bug bash with the team: surface and fix issues from real usage.

### Phase 4 exit criteria

- The team is using the tool for daily work and has stopped opening their old spreadsheets.
- The user guide is published.
- A clone of SDM26 → SDM27 (or the next car code) has been successfully created and is ready to receive Phase-4-team planning.

### Phase 4 risks

- **Block editor scope creep.** Engineers using the simplified blocks will ask for full Notion features. Resist firmly. Open a v2 issue for each request; do not deliver mid-Phase 4.
- **Multi-year clone correctness.** Cloning is the most-tested function in the codebase. Use a property-based test: clone, verify every original row has exactly one cloned counterpart with FK references correctly remapped.
- **Adoption.** A new tool is a behavioral change. Phase 4 includes time for training and bug-bashing specifically to lower the activation energy.

## Cross-cutting concerns

These run through every phase rather than fitting into one:

- **Testing.** Vitest for TS, `cargo test` if any Rust crates are added (unlikely), pgTAP for RLS and trigger tests. No phase ships without tests.
- **Migrations.** Numbered, idempotent where possible, never edited after shipping. New triggers go in new migration files.
- **Documentation.** The wiki page set grows phase-by-phase, not all in Phase 4.
- **Performance budget.** Every PR runs Lighthouse on the deployed preview. A regression past the budget blocks merge.
- **Realtime correctness.** Every view subscribes to the tables it reads. No polling. Subscriptions are torn down on unmount.

## How to use this roadmap with Claude Code

Open this folder in Claude Code. Read `CLAUDE.md`, then this roadmap, then the spec. Then in the Helios repo:

1. Confirm the open questions in `decisions-log.md` (auth provider, hosting, etc.).
2. Start Phase 1 Week 1: apply the migration, scaffold `apps/web/`, wire auth.
3. End each week with a working deployed preview the Chief Engineer can click through.

If a week's work overflows, push the overflow to the next week's first day and discuss with the Chief Engineer. Don't compound debt across phases.
