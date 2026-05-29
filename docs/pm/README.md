# PM module — design artifacts

Design output for the PM (project management) module, scoped with the Chief Engineer. The frontend scaffolds live at `apps/web/` and `packages/pm-ui/`; this folder is the spec.

## Files

- `CLAUDE.md` — session context for Claude Code working on the PM module
- `pm-spec.md` — authoritative specification
- `pm-roadmap.md` — 16-week phased build plan
- `decisions-log.md` — every design decision with reasoning
- `migrations/001-pm-initial-schema.sql` — the proposed `pm` schema migration

## Why the migration lives here instead of `infra/pdm-supabase/supabase/migrations/`

The Vault PDM schema is under active rework. Dropping a new migration directly into the live migrations folder would conflict with that work. When the Vault schema stabilizes, the backend owner should:

1. Rename `001-pm-initial-schema.sql` to a Supabase-CLI-style timestamp (`YYYYMMDDhhmmss_pm_initial_schema.sql`) and move it under `infra/pdm-supabase/supabase/migrations/`.
2. Fix the known bug in `pm.on_vault_revision_bump` — the WHERE clause references `'in_progress'`, which is not a value in the `pm.task_status` enum (see [pm-spec.md §5.1](pm-spec.md) for the intended behavior). Replace with `('done', 'designing', 'manufacturing', 'testing')` or equivalent.
3. Uncomment the cross-schema FK on `pm.task_part_link.part_id → vault.parts(id)` once that table exists.
4. Uncomment the trigger registrations on `vault.revisions` and `vault.parts` at the bottom of the migration.

## Known frontend deferrals

The web app and `pm-ui` package are scaffolded against this spec but ship with no live Supabase connection — they render hardcoded sample data. The handoff point is when:

- The Vault rework lands
- The PM migration is applied to a dev Supabase project
- Env vars for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set

At that point the placeholder `getTasks()` in `apps/web/src/lib/data.ts` swaps to a Supabase query and the rest of the table renders against real data.
