-- Analyball migration 2: a log of sync runs.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.

create table public.sync_runs (
  id              bigint generated always as identity primary key,
  job             text    not null check (job in ('standings')),  -- add jobs here as we build them
  competition     text    not null,
  season          integer not null,

  status          text    not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  started_at      timestamptz not null default now(),
  finished_at     timestamptz,                -- null while running (or if the process was killed)

  requests_used   integer not null default 0 check (requests_used >= 0),
  quota_remaining integer,                    -- API's "requests left today" after the run, if it said
  rows_saved      integer check (rows_saved >= 0),
  error           text,                       -- short message only; never contains keys

  -- A finished run must have a finish time, and only failed runs carry an error.
  check ((status = 'running') = (finished_at is null)),
  check (error is null or status = 'failed')
);

-- Newest runs first is the usual question ("what happened last?").
create index sync_runs_started_at_idx on public.sync_runs (started_at desc);

-- Private: operational data, not for visitors. Only the secret key (service_role) may use it.
-- RLS on with NO policies means the publishable key sees nothing, even if a grant slipped in later.
revoke all on public.sync_runs from anon, authenticated;
grant select, insert, update on public.sync_runs to service_role;
alter table public.sync_runs enable row level security;
