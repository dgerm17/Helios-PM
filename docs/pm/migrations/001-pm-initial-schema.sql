-- 001-pm-initial-schema.sql
--
-- Initial schema for the Helios PM module.
-- Lives alongside the Vault PDM schema in the same Supabase database.
--
-- This migration is idempotent where Postgres allows it. Re-applying to a fresh
-- database should be a no-op after the first run. Never edit this file after it
-- ships; add a new numbered migration instead.

-- =============================================================================
-- SCHEMA AND EXTENSIONS
-- =============================================================================

create schema if not exists pm;

create extension if not exists "pgcrypto";  -- gen_random_uuid()

-- =============================================================================
-- ENUMS
-- =============================================================================

create type pm.task_status as enum (
  'backlog',
  'designing',
  'manufacturing',
  'testing',
  'needs_review',
  'blocked',
  'done'
);

create type pm.task_priority as enum ('low', 'medium', 'high', 'critical');

create type pm.dep_type as enum ('FS', 'SS', 'FF', 'SF');

create type pm.link_type as enum (
  'designs',
  'validates',
  'manufactures',
  'tests',
  'reviews'
);

create type pm.team_role as enum ('admin', 'lead', 'engineer', 'viewer');

create type pm.project_status as enum ('active', 'archived', 'template');

create type pm.milestone_type as enum (
  'design_review',
  'integration',
  'validation',
  'gate',
  'comp_event'
);

create type pm.activity_action as enum (
  'created',
  'updated',
  'deleted',
  'status_changed',
  'linked',
  'unlinked',
  'completed',
  'reviewed'
);

create type pm.page_type as enum (
  'doc',
  'design_review',
  'post_mortem',
  'meeting_notes',
  'generic'
);

create type pm.block_type as enum (
  'text',
  'h1',
  'h2',
  'h3',
  'list_item',
  'todo',
  'callout',
  'divider',
  'image',
  'code',
  'embed_view',
  'embed_part'
);

create type pm.view_entity as enum ('task', 'page', 'milestone', 'part');

create type pm.view_type as enum ('table', 'board', 'gantt', 'calendar', 'graph');

-- =============================================================================
-- CORE TABLES
-- =============================================================================

create table pm.projects (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null,
  car_year            int not null,
  car_code            text not null,
  status              pm.project_status not null default 'active',
  template_source_id  uuid references pm.projects(id),
  ship_date           date,
  comp_event          text,
  description         text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references auth.users(id),

  constraint projects_car_code_unique unique (car_code)
);

create index idx_projects_status on pm.projects(status);

create table pm.subsystems (
  id                  uuid primary key default gen_random_uuid(),
  project_id          uuid not null references pm.projects(id) on delete cascade,
  parent_id           uuid references pm.subsystems(id) on delete cascade,
  name                text not null,
  code                text not null,
  color               text,
  weight_target_kg    numeric,
  cost_target_usd     numeric,
  power_target_kw     numeric,
  display_order       int not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index idx_subsystems_project on pm.subsystems(project_id);
create unique index idx_subsystems_code_per_project on pm.subsystems(project_id, code);

create table pm.team_memberships (
  user_id     uuid not null references auth.users(id) on delete cascade,
  project_id  uuid not null references pm.projects(id) on delete cascade,
  team_role   pm.team_role not null,
  joined_at   timestamptz not null default now(),

  primary key (user_id, project_id)
);

create table pm.subsystem_memberships (
  user_id      uuid not null references auth.users(id) on delete cascade,
  subsystem_id uuid not null references pm.subsystems(id) on delete cascade,
  role         pm.team_role not null,
  joined_at    timestamptz not null default now(),

  primary key (user_id, subsystem_id)
);

create table pm.tasks (
  id                  uuid primary key default gen_random_uuid(),
  project_id          uuid not null references pm.projects(id) on delete cascade,
  subsystem_id        uuid references pm.subsystems(id) on delete set null,
  parent_task_id      uuid references pm.tasks(id) on delete cascade,
  title               text not null,
  description         text,
  status              pm.task_status not null default 'backlog',
  priority            pm.task_priority not null default 'medium',
  owner_id            uuid references auth.users(id),
  start_date          date,
  due_date            date,
  estimate_days       numeric,
  actual_days         numeric,
  mrl                 int check (mrl between 1 and 9),
  auto_position_x     float,
  auto_position_y     float,
  manual_position_x   float,
  manual_position_y   float,
  blocked_reason      text,
  review_reason       text,
  on_critical_path    boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references auth.users(id),
  updated_by          uuid references auth.users(id)
);

create index idx_tasks_project on pm.tasks(project_id);
create index idx_tasks_subsystem on pm.tasks(subsystem_id);
create index idx_tasks_owner on pm.tasks(owner_id);
create index idx_tasks_status on pm.tasks(status);
create index idx_tasks_due_date on pm.tasks(due_date);
create index idx_tasks_parent on pm.tasks(parent_task_id);
create index idx_tasks_critical on pm.tasks(project_id, on_critical_path)
  where on_critical_path = true;

create table pm.task_dependencies (
  predecessor_id  uuid not null references pm.tasks(id) on delete cascade,
  successor_id    uuid not null references pm.tasks(id) on delete cascade,
  dep_type        pm.dep_type not null default 'FS',
  lag_days        numeric not null default 0,
  created_at      timestamptz not null default now(),

  primary key (predecessor_id, successor_id),
  check (predecessor_id <> successor_id)
);

create index idx_deps_successor on pm.task_dependencies(successor_id);

create table pm.task_part_link (
  task_id    uuid not null references pm.tasks(id) on delete cascade,
  part_id    uuid not null,    -- FK to vault.parts(id) added when Vault schema exists
  link_type  pm.link_type not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),

  primary key (task_id, part_id, link_type)
);

create index idx_tpl_part on pm.task_part_link(part_id);
create index idx_tpl_task on pm.task_part_link(task_id);

create table pm.milestones (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references pm.projects(id) on delete cascade,
  name         text not null,
  target_date  date not null,
  type         pm.milestone_type not null,
  is_locked    boolean not null default false,
  description  text,
  created_at   timestamptz not null default now()
);

create index idx_milestones_project on pm.milestones(project_id);
create index idx_milestones_date on pm.milestones(target_date);

create table pm.task_milestones (
  task_id      uuid not null references pm.tasks(id) on delete cascade,
  milestone_id uuid not null references pm.milestones(id) on delete cascade,

  primary key (task_id, milestone_id)
);

create table pm.pages (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references pm.projects(id) on delete cascade,
  title           text not null,
  icon            text,
  type            pm.page_type not null default 'generic',
  parent_page_id  uuid references pm.pages(id) on delete cascade,
  order_key       text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users(id)
);

create index idx_pages_project on pm.pages(project_id);
create index idx_pages_parent on pm.pages(parent_page_id);

create table pm.blocks (
  id              uuid primary key default gen_random_uuid(),
  page_id         uuid not null references pm.pages(id) on delete cascade,
  parent_block_id uuid references pm.blocks(id) on delete cascade,
  order_key       text not null,
  type            pm.block_type not null,
  props           jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index idx_blocks_page on pm.blocks(page_id);
create index idx_blocks_parent on pm.blocks(parent_block_id);

create table pm.database_views (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references pm.projects(id) on delete cascade,
  name              text not null,
  entity_type       pm.view_entity not null,
  view_type         pm.view_type not null,
  owner_id          uuid references auth.users(id),
  is_shared         boolean not null default false,
  filter            jsonb not null default '{}'::jsonb,
  sort              jsonb not null default '[]'::jsonb,
  group_by          text,
  properties_shown  jsonb not null default '[]'::jsonb,
  created_at        timestamptz not null default now()
);

create index idx_views_project on pm.database_views(project_id);

create table pm.comments (
  id                uuid primary key default gen_random_uuid(),
  author_id         uuid not null references auth.users(id) on delete cascade,
  body              text not null,
  parent_comment_id uuid references pm.comments(id) on delete cascade,
  target_type       text not null,
  target_id         uuid not null,
  resolved_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index idx_comments_target on pm.comments(target_type, target_id);

create table pm.activity (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references pm.projects(id) on delete cascade,
  actor_id     uuid references auth.users(id),
  action       pm.activity_action not null,
  target_type  text not null,
  target_id    uuid not null,
  target_name  text,
  payload      jsonb,
  created_at   timestamptz not null default now()
);

create index idx_activity_project on pm.activity(project_id, created_at desc);
create index idx_activity_target on pm.activity(target_type, target_id);

-- =============================================================================
-- HELPER FUNCTIONS FOR RLS
-- =============================================================================
-- These functions are SECURITY DEFINER so they can read the membership tables
-- regardless of the current user's RLS context. The functions themselves only
-- read; they never mutate.

create or replace function pm.user_role_in_project(uid uuid, pid uuid)
returns pm.team_role
language sql stable security definer set search_path = pm, public
as $$
  select team_role
  from pm.team_memberships
  where user_id = uid and project_id = pid
  limit 1;
$$;

create or replace function pm.user_role_in_subsystem(uid uuid, sid uuid)
returns pm.team_role
language sql stable security definer set search_path = pm, public
as $$
  select coalesce(
    (select role
     from pm.subsystem_memberships
     where user_id = uid and subsystem_id = sid),
    (select tm.team_role
     from pm.team_memberships tm
     join pm.subsystems s on s.project_id = tm.project_id
     where tm.user_id = uid and s.id = sid
     limit 1)
  );
$$;

create or replace function pm.can_edit_task(uid uuid, tid uuid)
returns boolean
language sql stable security definer set search_path = pm, public
as $$
  select case role
    when 'admin' then true
    when 'lead' then true
    when 'engineer' then exists (
      select 1 from pm.tasks
      where id = tid and (owner_id = uid or created_by = uid)
    )
    else false
  end
  from (
    select coalesce(
      pm.user_role_in_subsystem(uid, t.subsystem_id),
      pm.user_role_in_project(uid, t.project_id)
    ) as role
    from pm.tasks t where t.id = tid
  ) r;
$$;

create or replace function pm.is_project_member(uid uuid, pid uuid)
returns boolean
language sql stable security definer set search_path = pm, public
as $$
  select exists (
    select 1 from pm.team_memberships
    where user_id = uid and project_id = pid
  );
$$;

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

alter table pm.projects               enable row level security;
alter table pm.subsystems             enable row level security;
alter table pm.team_memberships       enable row level security;
alter table pm.subsystem_memberships  enable row level security;
alter table pm.tasks                  enable row level security;
alter table pm.task_dependencies      enable row level security;
alter table pm.task_part_link         enable row level security;
alter table pm.milestones             enable row level security;
alter table pm.task_milestones        enable row level security;
alter table pm.pages                  enable row level security;
alter table pm.blocks                 enable row level security;
alter table pm.database_views         enable row level security;
alter table pm.comments               enable row level security;
alter table pm.activity               enable row level security;

-- projects
create policy "project members read projects"
  on pm.projects for select
  using (pm.is_project_member(auth.uid(), id));

create policy "admins write projects"
  on pm.projects for all
  using (pm.user_role_in_project(auth.uid(), id) = 'admin')
  with check (pm.user_role_in_project(auth.uid(), id) = 'admin');

-- subsystems
create policy "project members read subsystems"
  on pm.subsystems for select
  using (pm.is_project_member(auth.uid(), project_id));

create policy "admins and leads write subsystems"
  on pm.subsystems for all
  using (pm.user_role_in_project(auth.uid(), project_id) in ('admin', 'lead'))
  with check (pm.user_role_in_project(auth.uid(), project_id) in ('admin', 'lead'));

-- tasks: read is broad, write is role-aware
create policy "project members read tasks"
  on pm.tasks for select
  using (pm.is_project_member(auth.uid(), project_id));

create policy "engineers+ insert tasks"
  on pm.tasks for insert
  with check (
    coalesce(
      pm.user_role_in_subsystem(auth.uid(), subsystem_id),
      pm.user_role_in_project(auth.uid(), project_id)
    ) in ('admin', 'lead', 'engineer')
  );

create policy "role-based update tasks"
  on pm.tasks for update
  using (pm.can_edit_task(auth.uid(), id))
  with check (pm.can_edit_task(auth.uid(), id));

create policy "admins and leads delete tasks"
  on pm.tasks for delete
  using (
    coalesce(
      pm.user_role_in_subsystem(auth.uid(), subsystem_id),
      pm.user_role_in_project(auth.uid(), project_id)
    ) in ('admin', 'lead')
  );

-- task_dependencies, task_part_link, task_milestones: follow task permissions
create policy "members read task_dependencies"
  on pm.task_dependencies for select
  using (
    pm.is_project_member(
      auth.uid(),
      (select project_id from pm.tasks where id = successor_id)
    )
  );

create policy "engineers+ write task_dependencies"
  on pm.task_dependencies for all
  using (pm.can_edit_task(auth.uid(), successor_id))
  with check (pm.can_edit_task(auth.uid(), successor_id));

create policy "members read task_part_link"
  on pm.task_part_link for select
  using (
    pm.is_project_member(
      auth.uid(),
      (select project_id from pm.tasks where id = task_id)
    )
  );

create policy "engineers+ write task_part_link"
  on pm.task_part_link for all
  using (pm.can_edit_task(auth.uid(), task_id))
  with check (pm.can_edit_task(auth.uid(), task_id));

-- milestones
create policy "members read milestones"
  on pm.milestones for select
  using (pm.is_project_member(auth.uid(), project_id));

create policy "admins and leads write milestones"
  on pm.milestones for all
  using (pm.user_role_in_project(auth.uid(), project_id) in ('admin', 'lead'))
  with check (pm.user_role_in_project(auth.uid(), project_id) in ('admin', 'lead'));

-- memberships
create policy "members read team_memberships"
  on pm.team_memberships for select
  using (pm.is_project_member(auth.uid(), project_id));

create policy "admins write team_memberships"
  on pm.team_memberships for all
  using (pm.user_role_in_project(auth.uid(), project_id) = 'admin')
  with check (pm.user_role_in_project(auth.uid(), project_id) = 'admin');

create policy "members read subsystem_memberships"
  on pm.subsystem_memberships for select
  using (
    pm.is_project_member(
      auth.uid(),
      (select project_id from pm.subsystems where id = subsystem_id)
    )
  );

create policy "leads write subsystem_memberships"
  on pm.subsystem_memberships for all
  using (
    coalesce(
      pm.user_role_in_subsystem(auth.uid(), subsystem_id),
      pm.user_role_in_project(
        auth.uid(),
        (select project_id from pm.subsystems where id = subsystem_id)
      )
    ) in ('admin', 'lead')
  )
  with check (
    coalesce(
      pm.user_role_in_subsystem(auth.uid(), subsystem_id),
      pm.user_role_in_project(
        auth.uid(),
        (select project_id from pm.subsystems where id = subsystem_id)
      )
    ) in ('admin', 'lead')
  );

-- pages and blocks
create policy "members read pages"
  on pm.pages for select
  using (pm.is_project_member(auth.uid(), project_id));

create policy "engineers+ write pages"
  on pm.pages for all
  using (pm.user_role_in_project(auth.uid(), project_id) in ('admin', 'lead', 'engineer'))
  with check (pm.user_role_in_project(auth.uid(), project_id) in ('admin', 'lead', 'engineer'));

create policy "members read blocks"
  on pm.blocks for select
  using (
    pm.is_project_member(
      auth.uid(),
      (select project_id from pm.pages where id = page_id)
    )
  );

create policy "engineers+ write blocks"
  on pm.blocks for all
  using (
    pm.user_role_in_project(
      auth.uid(),
      (select project_id from pm.pages where id = page_id)
    ) in ('admin', 'lead', 'engineer')
  )
  with check (
    pm.user_role_in_project(
      auth.uid(),
      (select project_id from pm.pages where id = page_id)
    ) in ('admin', 'lead', 'engineer')
  );

-- views, comments, activity
create policy "members read views"
  on pm.database_views for select
  using (pm.is_project_member(auth.uid(), project_id));

create policy "members write own views"
  on pm.database_views for all
  using (owner_id = auth.uid() or is_shared)
  with check (owner_id = auth.uid());

create policy "members read comments"
  on pm.comments for select
  using (
    case target_type
      when 'task' then pm.is_project_member(
        auth.uid(),
        (select project_id from pm.tasks where id = target_id)
      )
      when 'page' then pm.is_project_member(
        auth.uid(),
        (select project_id from pm.pages where id = target_id)
      )
      else true
    end
  );

create policy "members write own comments"
  on pm.comments for all
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy "members read activity"
  on pm.activity for select
  using (pm.is_project_member(auth.uid(), project_id));

-- =============================================================================
-- updated_at MAINTENANCE
-- =============================================================================

create or replace function pm.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_projects_updated_at
  before update on pm.projects
  for each row execute function pm.set_updated_at();

create trigger trg_subsystems_updated_at
  before update on pm.subsystems
  for each row execute function pm.set_updated_at();

create trigger trg_tasks_updated_at
  before update on pm.tasks
  for each row execute function pm.set_updated_at();

create trigger trg_pages_updated_at
  before update on pm.pages
  for each row execute function pm.set_updated_at();

create trigger trg_blocks_updated_at
  before update on pm.blocks
  for each row execute function pm.set_updated_at();

create trigger trg_comments_updated_at
  before update on pm.comments
  for each row execute function pm.set_updated_at();

-- =============================================================================
-- AUTO-SYNC TRIGGERS
-- =============================================================================

-- Vault → PM: revision bump auto-flags linked design tasks for review
create or replace function pm.on_vault_revision_bump()
returns trigger language plpgsql security definer set search_path = pm, public
as $$
begin
  update pm.tasks
    set status = 'needs_review',
        review_reason = format('Rev %s bumped on part %s', new.rev, new.part_id),
        updated_at = now()
  where id in (
    select task_id from pm.task_part_link
    where part_id = new.part_id and link_type in ('designs', 'reviews')
  )
  and status in ('done', 'in_progress', 'testing');

  insert into pm.activity (project_id, actor_id, action, target_type, target_id, target_name, payload)
    select t.project_id, new.created_by, 'reviewed', 'task', t.id, t.title,
           jsonb_build_object(
             'reason', 'auto-flag from rev bump',
             'rev', new.rev,
             'part_id', new.part_id
           )
    from pm.tasks t
    where id in (
      select task_id from pm.task_part_link
      where part_id = new.part_id and link_type in ('designs', 'reviews')
    );

  return new;
end;
$$;

-- The actual trigger is created when vault.revisions exists. Uncomment then:
-- create trigger trg_vault_rev_bump
--   after insert on vault.revisions
--   for each row execute function pm.on_vault_revision_bump();

-- PM → Vault: task with link_type='manufactures' completing stamps the part
create or replace function pm.on_task_manufacture_done()
returns trigger language plpgsql security definer set search_path = pm, public
as $$
begin
  if new.status = 'done' and (old.status is null or old.status <> 'done') then
    -- Uncomment when vault.parts exists:
    -- update vault.parts
    --   set manufactured_at = now(), updated_at = now()
    -- where id in (
    --   select part_id from pm.task_part_link
    --   where task_id = new.id and link_type = 'manufactures'
    -- );
    null;
  end if;
  return new;
end;
$$;

create trigger trg_task_manufacture_done
  after update on pm.tasks
  for each row execute function pm.on_task_manufacture_done();

-- Activity log: every task change writes an activity row
create or replace function pm.on_task_change()
returns trigger language plpgsql security definer set search_path = pm, public
as $$
begin
  if tg_op = 'INSERT' then
    insert into pm.activity (project_id, actor_id, action, target_type, target_id, target_name)
      values (new.project_id, new.created_by, 'created', 'task', new.id, new.title);
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      insert into pm.activity (project_id, actor_id, action, target_type, target_id, target_name, payload)
        values (new.project_id, new.updated_by, 'status_changed', 'task', new.id, new.title,
                jsonb_build_object('from', old.status, 'to', new.status));
    end if;
    return new;
  end if;
  return null;
end;
$$;

create trigger trg_task_activity
  after insert or update on pm.tasks
  for each row execute function pm.on_task_change();

-- =============================================================================
-- CRITICAL PATH (placeholder)
-- =============================================================================
-- Full implementation lands in a follow-up migration (002-critical-path.sql)
-- because it requires recursive CTE and benchmarking against real data.
-- For now, the on_critical_path column exists and defaults to false; the UI
-- can render with all tasks flagged false until the function is added.

create or replace function pm.recompute_critical_path(p_project_id uuid)
returns void language plpgsql security definer as $$
begin
  -- TODO: implement longest-path DP. See spec section 4.1.
  -- For Phase 1, this is a no-op stub.
  null;
end;
$$;

-- =============================================================================
-- CROSS-YEAR TEMPLATE CLONING
-- =============================================================================

create or replace function pm.clone_project_as_template(
  source_id uuid,
  new_name text,
  new_car_year int,
  new_car_code text
)
returns uuid language plpgsql security definer set search_path = pm, public
as $$
declare
  new_project_id uuid;
  source_ship_date date;
begin
  -- Authorize: caller must be an admin on the source project
  if pm.user_role_in_project(auth.uid(), source_id) <> 'admin' then
    raise exception 'only project admins can clone';
  end if;

  select ship_date into source_ship_date from pm.projects where id = source_id;

  insert into pm.projects (name, car_year, car_code, status, template_source_id, ship_date, created_by)
    values (
      new_name,
      new_car_year,
      new_car_code,
      'active',
      source_id,
      source_ship_date + interval '1 year',
      auth.uid()
    )
    returning id into new_project_id;

  -- Clone subsystems (preserves hierarchy via temp mapping)
  create temp table _ss_map (old_id uuid primary key, new_id uuid not null) on commit drop;

  insert into _ss_map (old_id, new_id)
    select id, gen_random_uuid()
    from pm.subsystems
    where project_id = source_id;

  insert into pm.subsystems (
    id, project_id, parent_id, name, code, color,
    weight_target_kg, cost_target_usd, power_target_kw, display_order
  )
    select
      m.new_id,
      new_project_id,
      (select new_id from _ss_map where old_id = s.parent_id),
      s.name, s.code, s.color,
      s.weight_target_kg, s.cost_target_usd, s.power_target_kw, s.display_order
    from pm.subsystems s
    join _ss_map m on m.old_id = s.id
    where s.project_id = source_id;

  -- Clone tasks (statuses reset, MRLs nulled, dates offset by 1 year)
  create temp table _t_map (old_id uuid primary key, new_id uuid not null) on commit drop;

  insert into _t_map (old_id, new_id)
    select id, gen_random_uuid()
    from pm.tasks
    where project_id = source_id;

  insert into pm.tasks (
    id, project_id, subsystem_id, parent_task_id, title, description,
    status, priority, start_date, due_date, estimate_days, created_by
  )
    select
      tm.new_id,
      new_project_id,
      (select new_id from _ss_map where old_id = t.subsystem_id),
      (select new_id from _t_map where old_id = t.parent_task_id),
      t.title, t.description,
      'backlog'::pm.task_status,
      t.priority,
      t.start_date + interval '1 year',
      t.due_date + interval '1 year',
      t.estimate_days,
      auth.uid()
    from pm.tasks t
    join _t_map tm on tm.old_id = t.id
    where t.project_id = source_id;

  -- Clone dependencies (remap both endpoints)
  insert into pm.task_dependencies (predecessor_id, successor_id, dep_type, lag_days)
    select
      (select new_id from _t_map where old_id = d.predecessor_id),
      (select new_id from _t_map where old_id = d.successor_id),
      d.dep_type, d.lag_days
    from pm.task_dependencies d
    where d.predecessor_id in (select old_id from _t_map);

  -- Clone milestones
  create temp table _m_map (old_id uuid primary key, new_id uuid not null) on commit drop;

  insert into _m_map (old_id, new_id)
    select id, gen_random_uuid() from pm.milestones where project_id = source_id;

  insert into pm.milestones (id, project_id, name, target_date, type, description)
    select mm.new_id, new_project_id, m.name,
           m.target_date + interval '1 year',
           m.type, m.description
    from pm.milestones m
    join _m_map mm on mm.old_id = m.id;

  -- Clone task-milestone links
  insert into pm.task_milestones (task_id, milestone_id)
    select
      (select new_id from _t_map where old_id = tm.task_id),
      (select new_id from _m_map where old_id = tm.milestone_id)
    from pm.task_milestones tm
    where tm.task_id in (select old_id from _t_map);

  -- The cloning admin becomes admin of the new project
  insert into pm.team_memberships (user_id, project_id, team_role)
    values (auth.uid(), new_project_id, 'admin');

  return new_project_id;
end;
$$;

-- =============================================================================
-- END OF MIGRATION
-- =============================================================================
