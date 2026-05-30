-- 002_pm_task_file_link.sql
-- Vault ↔ PM integration — FORWARD-LOOKING.
--
-- In slice 1, PM tasks live in an in-memory store and the Vault file link is a
-- filename string carried on the task (part_file_name / drawing_file_name),
-- resolved live against pdm.files by filename convention. No DB table is
-- required for that slice.
--
-- This migration defines where the link will persist once PM tasks are backed
-- by the database (a later slice). It is included now so the schema direction
-- is reviewed alongside the client code, but it is NOT used by slice 1.
-- STATUS: authored; NOT yet applied. Depends on a future pm.tasks table.

create schema if not exists pm;

-- A task ↔ Vault-file link. `file_name` keeps the filename-convention match
-- (brittle to renames); `file_id` is the optional hard link to pdm.files that
-- supersedes the name match once a file is explicitly picked (rename-safe).
create table if not exists pm.task_file_link (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null,                 -- FK -> pm.tasks(id) once it exists
  role        text not null check (role in ('part', 'drawing')),
  file_name   text not null,                 -- filename-convention link
  file_id     uuid null references pdm.files(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (task_id, role)
);

create index if not exists task_file_link_task_idx on pm.task_file_link (task_id);
create index if not exists task_file_link_file_idx on pm.task_file_link (file_id);

comment on table  pm.task_file_link is 'Links a PM task to a Vault (pdm.files) part or drawing file.';
comment on column pm.task_file_link.file_name is 'Filename-convention link; matched case-insensitively against pdm.files.name.';
comment on column pm.task_file_link.file_id   is 'Optional explicit link to pdm.files; rename-safe, supersedes file_name when set.';

-- RLS to be added with the pm.tasks table (mirror the Vault role tiers): read
-- for any authenticated team member; write for the task owner / leads / admins.
