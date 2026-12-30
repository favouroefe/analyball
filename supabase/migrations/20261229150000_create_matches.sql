-- Analyball migration 6: matches and per-match player stats.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Never edit a migration after it has run; write a new one instead.
--
-- Why per match: the provider's season stats were incomplete (free plan: max 3 pages per
-- team) and sometimes copied a player's season to a second club. Per-match data has every
-- player in every match, and its totals reconcile with team results. Season totals are
-- CALCULATED from these rows (a view, later), never stored, so they can't disagree.

begin;

-- ── Matches ─────────────────────────────────────────────────────────────────
-- No result column: W/D/L is calculated from the goals (and only for finished matches).
create table public.matches (
  id              bigint generated always as identity primary key,
  api_football_id integer not null unique,
  competition     text    not null check (competition in ('premier-league')),
  season          integer not null check (season between 1990 and 2100),
  matchweek       integer check (matchweek >= 1),
  kickoff         timestamptz not null,
  status          text    not null check (status in ('scheduled', 'live', 'finished', 'postponed', 'cancelled')),
  home_team_id    bigint  not null references public.teams (id),
  away_team_id    bigint  not null references public.teams (id),
  home_goals      integer check (home_goals >= 0),  -- null until played
  away_goals      integer check (away_goals >= 0),
  updated_at      timestamptz not null default now(),

  check (home_team_id <> away_team_id),
  -- A finished match always has a score.
  check (status <> 'finished' or (home_goals is not null and away_goals is not null))
);

create index matches_season_idx on public.matches (competition, season, kickoff);

-- ── Player match stats: one row per player per match ────────────────────────
-- Key is (match_id, player_id), NOT including team_id: a player can't play for two
-- teams in one match, and leaving team_id out makes the database refuse that.
-- Only players who played (minutes > 0) are stored. Null = provider gave no value.
create table public.player_match_stats (
  match_id            bigint  not null references public.matches (id),
  player_id           bigint  not null references public.players (id),
  team_id             bigint  not null references public.teams (id),

  position            text    check (position in ('Goalkeeper', 'Defender', 'Midfielder', 'Attacker')),
  started             boolean not null,
  minutes             integer not null check (minutes > 0),

  goals               integer check (goals >= 0),
  assists             integer check (assists >= 0),
  shots               integer check (shots >= 0),
  shots_on_target     integer check (shots_on_target >= 0),
  offsides            integer check (offsides >= 0),
  passes              integer check (passes >= 0),
  passes_completed    integer check (passes_completed >= 0),  -- the provider's "accuracy" here is a count
  key_passes          integer check (key_passes >= 0),
  tackles             integer check (tackles >= 0),
  interceptions       integer check (interceptions >= 0),
  blocks              integer check (blocks >= 0),
  duels               integer check (duels >= 0),
  duels_won           integer check (duels_won >= 0),
  dribbles            integer check (dribbles >= 0),
  dribbles_won        integer check (dribbles_won >= 0),
  dribbled_past       integer check (dribbled_past >= 0),     -- times an opponent dribbled past them
  fouls_drawn         integer check (fouls_drawn >= 0),
  fouls_committed     integer check (fouls_committed >= 0),
  yellow_cards        integer check (yellow_cards >= 0),
  red_cards           integer check (red_cards >= 0),
  penalties_won       integer check (penalties_won >= 0),
  penalties_committed integer check (penalties_committed >= 0),
  penalties_scored    integer check (penalties_scored >= 0),
  penalties_missed    integer check (penalties_missed >= 0),
  penalties_saved     integer check (penalties_saved >= 0),
  goals_conceded      integer check (goals_conceded >= 0),
  saves               integer check (saves >= 0),

  updated_at          timestamptz not null default now(),

  primary key (match_id, player_id),

  -- Parts can't exceed their whole (null on either side passes).
  check (shots_on_target <= shots),
  check (passes_completed <= passes),
  check (duels_won <= duels),
  check (dribbles_won <= dribbles)
);

-- "All of this player's matches" (profiles, form, the rating). The primary key starts
-- with match_id, so it can't help with that question; this index can.
create index player_match_stats_player_idx on public.player_match_stats (player_id);

-- ── Security: public read, server-only write (same two locks as before) ────
revoke all on public.matches, public.player_match_stats from anon, authenticated;
grant select on public.matches, public.player_match_stats to anon, authenticated;
grant select, insert, update, delete on public.matches, public.player_match_stats to service_role;

alter table public.matches            enable row level security;
alter table public.player_match_stats enable row level security;

create policy "Anyone can read matches"
  on public.matches for select to anon, authenticated using (true);

create policy "Anyone can read player match stats"
  on public.player_match_stats for select to anon, authenticated using (true);

-- ── Sync log: new jobs ──────────────────────────────────────────────────────
-- 'fixtures' = the match list (1 request); 'match-players' = per-match stats (1 request each).
alter table public.sync_runs
  drop constraint sync_runs_job_check,
  add constraint sync_runs_job_check check (job in ('standings', 'players', 'fixtures', 'match-players'));

commit;
