-- Analyball migration 7: season totals, CALCULATED from per-match rows.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
--
-- A view is a saved query you can read like a table. Nothing is stored: every read sums
-- player_match_stats, so totals can never disagree with the matches.
-- One row per player per club per season (a player who moved in January has two).
-- sum() skips nulls and returns null only if every match was null: "unknown", not 0.
-- Rates (per 90, percentages) are NOT here: they live in tested TypeScript.

begin;

create view public.player_season_totals
  -- Run with the READER's permissions, so the tables' RLS policies still apply.
  -- (A plain view runs as its owner and would bypass RLS.)
  with (security_invoker = true)
as
select
  s.player_id,
  m.competition,
  m.season,
  s.team_id,
  mode() within group (order by s.position) as position,  -- most common position
  count(*)                                  as matches,
  count(*) filter (where s.started)         as starts,
  sum(s.minutes)                            as minutes,
  sum(s.goals)                              as goals,
  sum(s.assists)                            as assists,
  sum(s.shots)                              as shots,
  sum(s.shots_on_target)                    as shots_on_target,
  sum(s.passes)                             as passes,
  sum(s.passes_completed)                   as passes_completed,
  sum(s.key_passes)                         as key_passes,
  sum(s.tackles)                            as tackles,
  sum(s.interceptions)                      as interceptions,
  sum(s.blocks)                             as blocks,
  sum(s.duels)                              as duels,
  sum(s.duels_won)                          as duels_won,
  sum(s.dribbles)                           as dribbles,
  sum(s.dribbles_won)                       as dribbles_won,
  sum(s.dribbled_past)                      as dribbled_past,
  sum(s.fouls_drawn)                        as fouls_drawn,
  sum(s.fouls_committed)                    as fouls_committed,
  sum(s.yellow_cards)                       as yellow_cards,
  sum(s.red_cards)                          as red_cards,
  sum(s.penalties_won)                      as penalties_won,
  sum(s.penalties_committed)                as penalties_committed,
  sum(s.penalties_scored)                   as penalties_scored,
  sum(s.penalties_missed)                   as penalties_missed,
  sum(s.penalties_saved)                    as penalties_saved,
  sum(s.goals_conceded)                     as goals_conceded,
  sum(s.saves)                              as saves,
  max(m.kickoff)                            as last_match_at
from public.player_match_stats s
join public.matches m on m.id = s.match_id
group by s.player_id, m.competition, m.season, s.team_id;

grant select on public.player_season_totals to anon, authenticated, service_role;

commit;
