# 48 — v3.8.0: PM ↔ Vault integration (file links + shared org)

**Date:** 2026-05-30

Connects the PM module to the live Vault (PDM) backend through the shared
`@helios/auth` client (which `AuthShell` hoists above every module). The link is
read-only for now and degrades cleanly to the seed when disconnected, so the web
app and an offline desktop keep working.

## Additions
- **Task ↔ Vault file link (filename convention).** Tasks carry
  `part_file_name` / `drawing_file_name`; the editor (Create dialog + detail
  sheet) exposes them for part/assembly/drawing types with a `<datalist>`
  typeahead of live Vault filenames.
- **Live file resolution** (`lib/vault/`): `useVaultFiles()` reads `pdm.files`
  (+ `versions`, `locks`, paginated like the Vault's own hooks) and a pure
  `resolveFileStatus()` matches a task's filename to live presence / version /
  lock. The **Build → Desk** view and the task detail sheet now show that live
  status instead of the old hardcoded placeholder.
- **Shared subteams + users** (`lib/org/`): `usePmOrg()` loads `pdm.subteams` and
  the `admin_list_users` RPC when connected (mapped to PM shapes; `<PmOrgSync>`
  applies them), with the signed-in user as the current actor.
- **Backend seam** (`lib/backend.tsx`): PM reads the Supabase client from its own
  context (the desktop passes the live client + user; the web passes none) so PM
  never depends on the auth provider and can't crash the providerless web app.
- **Data-source badge** in the sidebar footer — "Live · Supabase" vs.
  "Offline · seed data".
- **Migrations** (`docs/pm/migrations/`): `001` extends `pdm.subteams` with
  `code/slug/color`; `002` is a forward-looking `pm.task_file_link` table.
  Authored, applied when DB access lands.

## Notes
PM only reads `pdm.*` in this slice — no writes, no new RLS beyond the `subteams`
columns. Unit-tested: filename matching, subteam slug/color derivation, org map.
