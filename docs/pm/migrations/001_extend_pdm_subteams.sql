-- 001_extend_pdm_subteams.sql
-- Vault ↔ PM integration, slice 1: share subteams between the Vault (PDM) and
-- PM modules from one source of truth (pdm.subteams).
--
-- The Vault's pdm.subteams is { id, name, sort_order, created_at }. PM also
-- needs a short code, a URL slug, and a display color. Add them as NULLABLE
-- columns so this is non-breaking for the Vault, and PM derives sensible
-- defaults when they are null (see packages/pm-app/src/lib/org/subteamMap.ts).
--
-- Idempotent: safe to run more than once.
-- STATUS: authored for when Supabase access is granted; NOT yet applied.

alter table pdm.subteams add column if not exists code  text;
alter table pdm.subteams add column if not exists slug  text;
alter table pdm.subteams add column if not exists color text;

-- Backfill slug from name for existing rows that don't have one yet:
--   "Aero Design" -> "aero-design"
update pdm.subteams
   set slug = regexp_replace(regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'),
                             '(^-+|-+$)', '', 'g')
 where slug is null;

-- Optional: enforce slug uniqueness so PM routing (/team/<slug>/...) is stable.
create unique index if not exists subteams_slug_key on pdm.subteams (slug);

comment on column pdm.subteams.code  is 'Short uppercase code (e.g. AED). PM-facing; nullable, derived if absent.';
comment on column pdm.subteams.slug  is 'URL-friendly identifier used by PM routing. Unique.';
comment on column pdm.subteams.color is 'Display hex color for PM. Nullable; PM assigns a palette color if absent.';

-- RLS: pdm.subteams is already readable by authenticated users (the Vault
-- sign-up form reads it pre-auth). PM only ever SELECTs it — no policy change
-- needed. The new columns inherit the table's existing row policies.
