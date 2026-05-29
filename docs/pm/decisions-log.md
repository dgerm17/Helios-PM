# Decisions log

Every architectural choice made by the Chief Engineer during the scoping conversation, in the order they were made. This is the source of truth for "why is it that way" questions. When a decision is reversed or refined later, append a new entry with the date — never edit history in place.

## Why this tool exists

The Chief Engineer of Sun Devil Motorsports (ASU's FSAE team) needs a project-management tool to track the design, manufacturing, and testing timeline of the SDM26 car and successors. Notion was the obvious off-the-shelf option, but two concerns drove the decision to build instead of buy:

1. Notion is feature-heavy in ways that don't help FSAE — extensive block types, AI features, complex permissioning. The team needs focus, not breadth.
2. Notion's Timeline view doesn't show prerequisite chains. For a team racing a hard competition deadline, the most useful question is "what unblocks what?" — and that's a directed graph, not a Gantt chart. Notion can't natively render or compute critical paths.

The decision was made to build a Notion-flavored tool that lives inside Helios, sharing the Supabase backend with the existing Vault PDM.

## Decision 1 — Editor scope

**Choice**: simplified, FSAE-focused. Track deadlines, status, link to PDM, handle revisions, and visualize prerequisites as a tree-branch map.

**Not chosen**: full Notion block editor (toggles, callouts, columns, slash menu, embeds).

**Why**: Most of Notion's expressivity (rich block composition, page-as-app) isn't used by engineering teams in practice. The simplified version reduces both implementation surface and cognitive overhead for new team members. Where rich-text is needed (design reviews, post-mortems), a basic block tree with text/heading/list/todo/callout/image/code/embed-view/embed-part is enough.

**Implication**: The dependency-graph view becomes the differentiating feature, not the editor. Build effort is reallocated accordingly.

## Decision 2 — Client surface

**Choice**: Tauri desktop tab AND a parallel web app accessible from shop-floor laptops and phones.

**Not chosen**: desktop-only (Tauri tab) or web-only.

**Why**: Trackside engineers benefit from the Tauri integration (telemetry context, offline mode, full Helios feature parity). But PM work happens everywhere — the manufacturing lead checking a task from the shop floor, the chassis lead updating status from their phone between classes. Web access is non-negotiable for adoption.

**Implication**: Both clients hit the same Supabase backend. Shared React components live in `packages/pm-ui/`. Auth state syncs through Supabase Auth (same JWT works on both). No iframe approach — the Tauri tab imports `packages/pm-ui/` as native React. Next.js web app at `apps/web/`.

## Decision 3 — Vault integration depth

**Choice**: bidirectional with Vault PDM.

**Not chosen**: loose link-out URLs, or one-way (Vault as read-only source).

**Why**: The engineering workflow is genuinely bidirectional. Designers edit parts and tasks together. Manufacturing leads start a task and the part's lifecycle should reflect that. Hiding the connection behind a URL link wastes everyone's time. The cost is non-trivial — trigger logic, transactional invariants, RLS coordination between the `pm` and `vault` schemas — but the value compounds across every workflow that touches both sides.

**Implication**: Postgres triggers (not application code) handle the sync. This guarantees consistency regardless of how data changes (web app, desktop, direct SQL, CSV import). See `pm.on_vault_revision_bump` and `pm.on_task_manufacture_done` in the migration.

## Decision 4 — Dependency graph layout

**Choice**: hybrid — auto-layout by default (subsystem rows × phase columns), with manual drag override per node persisted to the database.

**Not chosen**: pure auto-layout (no manual control) or fully manual (Miro-style free placement).

**Why**: Auto-layout gives a useful default for graphs the team hasn't curated yet, but engineers know their own subsystem's flow and need to express it. Manual override per node — stored in `manual_position_x/y` and overriding `auto_position_x/y` when present — is the right escape valve. "Reset to auto" is one click (null out the manual fields).

**Implication**: `react-flow` + `dagre.js`. `dagre` writes to `auto_position_*`; user drag handler writes to `manual_position_*`. The rendering layer prefers manual when set.

## Decision 5 — Views to ship

**Choice**: all five — dependency graph, Gantt timeline, board (kanban), calendar, plus a part-centric view (every Vault part shows its linked tasks inline).

**Not chosen**: graph + task list only, or graph + Gantt + board + calendar without the part-centric view.

**Why**: Each view answers a different question. The graph answers "what's blocking what?" The Gantt answers "are we on schedule?" The board answers "what's the team working on right now?" The calendar answers "what's happening this week?" The part-centric view answers "for this specific part, what's the engineering state of the world?" None of these substitute for any other.

**Implication**: Phase 1 ships the graph + task table (the foundation). Phase 2 adds Vault linking. Phase 3 ships Gantt + board + calendar + part-centric simultaneously, since they're all projections of the same underlying tables.

## Decision 6 — Auto-sync automation level

**Choice**: full automatic — part rev bumps auto-flag tasks, task completions auto-update part state.

**Not chosen**: manual-only links, or notifications-only (changes flag but don't mutate the other side).

**Why**: Manual is busywork; notifications-only leaks state-tracking responsibility to humans who'll forget. Full automation, implemented at the database layer, makes the system trustworthy — the data is always coherent because no one can update one side without the other reacting.

**Implication**: Triggers do the work. The audit trail in `pm.activity` records every auto-sync event so the team can see what fired and why. If an auto-action ever fires wrongly, the activity log shows exactly which rule misfired.

## Decision 7 — First release scope

**Choice**: full build (~16 weeks), shipping all five views, simplified pages with blocks, and full auto-sync triggers.

**Not chosen**: 4-week lean MVP (graph + Vault link only) or 10-week mid-scope (no pages/blocks).

**Why**: The Chief Engineer judged that adoption needs the full feature set on day one. A 4-week MVP would be functional but probably wouldn't displace ad-hoc tools (spreadsheets, Slack, Trello) that the team currently muddles through with. Shipping the full surface area in one release means there's a clear "start using this now" moment.

**Implication**: 16-week build, phased into four 4-week milestones. See `pm-roadmap.md` for the phased plan. Each phase produces something shippable but the team doesn't switch off old tools until Phase 4 closes.

## Decision 8 — Permissions model

**Choice**: role-based — admin / lead / engineer / viewer, configurable per subsystem (someone can be a lead in chassis and an engineer in electrical).

**Not chosen**: flat (everyone edits everything) or two-tier (leads vs members).

**Why**: FSAE teams have natural authority gradients — subsystem leads own their domain, engineers contribute, others observe. A flat model invites accidental overwrites and discourages process. Two-tier is too coarse — a person can be a lead in chassis but only an engineer in electrical, and the system should know that.

**Implication**: Two membership tables — `pm.team_memberships` (project-level default role) and `pm.subsystem_memberships` (per-subsystem override). RLS policies query both via the helper function `pm.user_role_in_subsystem`. The role resolution rule: subsystem-level entry wins if present; otherwise fall back to project-level.

## Decision 9 — Yearly cycle handling

**Choice**: multi-year with cross-year templates — previous year's task tree can be cloned as a starting point for the new year.

**Not chosen**: single-year only (archive when starting new) or multi-year parallel without templates.

**Why**: FSAE teams turn over 100% every four years. Institutional knowledge dies if there's nothing to inherit. A new team starting their year shouldn't have to invent the task tree from scratch — they should clone last year's, then prune / add / re-date.

**Implication**: `pm.projects.template_source_id` records the lineage. The `pm.clone_project_as_template()` function snapshots the source's subsystems, tasks, dependencies, and milestones, applying a 1-year date offset. Templates can also be marked `is_template = true` so they don't clutter active project lists. The first SDM25 → SDM26 clone (if SDM25 data is hand-entered) is a one-time job; thereafter it's free every year.

## Closed questions

These were answered in passing during the conversation and are recorded here so they don't get reopened:

- Backend = Supabase (existing Helios infrastructure choice — was never in question)
- Auto-layout library = `dagre` (lighter than ELK, sufficient for our graph sizes)
- Graph component = `react-flow` (manual drag, custom node types, well-maintained)
- Block editor base = simplified hand-rolled tree (not Slate, Lexical, or Tiptap — those bring more than we need for the simplified block set)
- Storage for uploaded images on pages = Supabase Storage, same bucket as Vault file attachments

## Open questions

Resolve before Phase 1 Week 2:

1. **Auth provider**: Google OAuth (ASU is Google Workspace) or magic-link email? Recommendation: Google OAuth — single click, no password management, domain-restricted to `@asu.edu`.
2. **Web hosting**: Vercel or self-hosted? Recommendation: Vercel free tier — Next.js deploys natively, edge functions if needed, automatic preview deploys per PR.
3. **First template seed**: hand-enter the SDM25 task tree as the first template, or skip and start fresh with SDM26? Recommendation: skip if SDM25 wasn't already tracked in a structured way — the data entry cost won't pay off. Start fresh with SDM26 and build the first real template at year-end.
4. **Subsystem taxonomy**: confirm the canonical list before seeding. Suggested: chassis, suspension, powertrain, drivetrain, aero, electrical, controls, brakes, ergonomics, safety, dynamics, operations. Chief Engineer confirms or amends.
5. **Notification surface in Phase 1**: in-app only, or also email digests? Recommendation: in-app only for v1. Email digests are a Phase 4+ feature.
