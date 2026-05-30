# PM ↔ Vault migrations

SQL for the Vault (PDM) ↔ PM integration. **Authored but not yet applied** —
they will run against the existing Supabase project once access is granted.

Apply in order with the Supabase SQL editor or CLI:

1. **`001_extend_pdm_subteams.sql`** — adds nullable `code` / `slug` / `color`
   to `pdm.subteams` and backfills `slug`. Lets PM and the Vault share one
   subteam source of truth. Non-breaking for the Vault; idempotent.
2. **`002_pm_task_file_link.sql`** — *forward-looking*. Defines `pm.task_file_link`
   for when PM tasks are backed by the DB. **Not used by slice 1** (the file link
   currently lives on the in-memory task as `part_file_name` / `drawing_file_name`).

## What PM reads from the live backend (slice 1)

All reads use the shared `@helios/auth` client (default schema `pdm`):

| Source | Used for | Code |
| --- | --- | --- |
| `pdm.files` (+ `versions`, `locks`) | resolve a task's linked filename to live presence / version / lock | `packages/pm-app/src/lib/vault/useVaultFiles.ts` |
| `pdm.subteams` | shared subteam list | `packages/pm-app/src/lib/org/usePmOrg.ts` |
| `admin_list_users` RPC | shared user roster (admin-gated; non-fatal if forbidden) | `usePmOrg.ts` |

PM only **reads** in slice 1 — no writes to `pdm.*`. Existing Vault RLS read
policies on these tables are sufficient; no policy changes are required beyond
the `subteams` column additions in migration 001.

## Verifying once access lands

1. Apply 001 (and 002 when PM tasks persist).
2. Launch the desktop app, connect Supabase, sign in.
3. PM sidebar footer should read **"Live · Supabase"**; subteams/users come from
   `pdm`. Open a part task in Build → Desk: a linked filename that exists in the
   Vault shows **In vault · v{n}** (and a lock holder when locked).
