-- Analyball migration 3: players, their season stats, and progress tracking for paged syncs.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Never edit a migration after it has run; write a new one instead.
-- Wrapped in a transaction: if any statement fails, nothing is applied.

begin;

-- ── Players: each person stored once ────────────────────────────────────────
-- Data minimisation: only what a feature needs. No birthplace, height, weight,
-- injury flag or photo. Birth date (not age) because age goes stale every birthday.
create table public.players (
  id              bigint generated always as identity primary key,
  api_football_id integer not null unique,
  name            text    not null check (name <> ''),
  nationality     text,
  birth_date      date,
  created_at      timestamptz not null default now()
);

-- ── Season stats: one row per player, per competition, per season, per team ─
-- team_id is in the key because a player can move between clubs mid-season.
-- Every stat is nullable: null = "the provider didn't say", which is NOT the same as 0.
-- Interpreting nulls (e.g. "null goals with minutes played counts as 0") happens in tested code.
-- Rows are only stored for entries with minutes > 0.
create table public.player_season_stats (
  player_id        bigint  not null references public.players (id),
  competition      text    not null check (competition in ('premier-league')),
  season           integer not null check (season between 1990 and 2100),
  team_id          bigint  not null references public.teams (id),

  position         text    check (position in ('Goalkeeper', 'Defender', 'Midfielder', 'Attacker')),

  appearances      integer check (appearances >= 0),
  starts           integer check (starts >= 0),
  minutes          integer not null check (minutes > 0),

  goals            integer check (goals >= 0),
  assists          integer check (assists >= 0),
  shots            integer check (shots >= 0),
  shots_on_target  integer check (shots_on_target >= 0),
  passes           integer check (passes >= 0),
  key_passes       integer check (key_passes >= 0),
  -- No pass accuracy: the provider's value fits neither a percentage nor a count, so its meaning is unknown.
  tackles          integer check (tackles >= 0),
  interceptions    integer check (interceptions >= 0),
  blocks           integer check (blocks >= 0),
  duels            integer check (duels >= 0),
  duels_won        integer check (duels_won >= 0),
  dribbles         integer check (dribbles >= 0),
  dribbles_won     integer check (dribbles_won >= 0),
  fouls_drawn      integer check (fouls_drawn >= 0),
  fouls_committed  integer check (fouls_committed >= 0),
  yellow_cards     integer check (yellow_cards >= 0),
  red_cards        integer check (red_cards >= 0),
  penalties_scored integer check (penalties_scored >= 0),
  penalties_missed integer check (penalties_missed >= 0),
  goals_conceded   integer check (goals_conceded >= 0),
  saves            integer check (saves >= 0),

  updated_at       timestamptz not null default now(),

  primary key (player_id, competition, season, team_id),

  -- Parts can't exceed their whole (null on either side passes: nothing to compare).
  check (starts <= appearances),
  check (shots_on_target <= shots),
  check (duels_won <= duels),
  check (dribbles_won <= dribbles)
);

-- "All stats for this team's players" is a common question; the primary key starts
-- with player_id, so it can't help there. This index can.
create index player_season_stats_team_idx
  on public.player_season_stats (competition, season, team_id);

-- ── Security: public read, server-only write (same two locks as migration 1) ─
revoke all on public.players, public.player_season_stats from anon, authenticated;
grant select on public.players, public.player_season_stats to anon, authenticated;
grant select, insert, update, delete on public.players, public.player_season_stats to service_role;

alter table public.players             enable row level security;
alter table public.player_season_stats enable row level security;

create policy "Anyone can read players"
  on public.players for select to anon, authenticated using (true);

create policy "Anyone can read player season stats"
  on public.player_season_stats for select to anon, authenticated using (true);

-- ── Sync log: a new job, and page progress so a stopped sync can resume ─────
-- A page is marked done only AFTER its players are saved ("at least once" + upserts).
-- A crash between saving and marking means one page is fetched twice: harmless.
alter table public.sync_runs
  drop constraint sync_runs_job_check,
  add constraint sync_runs_job_check check (job in ('standings', 'players')),
  add column last_page_done integer check (last_page_done >= 0),
  add column total_pages    integer check (total_pages >= 1),
  add constraint sync_runs_pages_check check (last_page_done <= total_pages);

commit;
