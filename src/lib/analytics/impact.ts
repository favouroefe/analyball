// IMPACT: how a player's team does with them on the pitch versus without, any position.
//
// Our data has minutes and final scores, not when goals or substitutions happened, so each
// match is shared out by minutes: a player with 60 of 90 minutes is "on" for 2/3 of that
// match's result and "off" for 1/3. (An approximation: we can't know which part of the
// match the goals came in.)
//
// For the player's main club (most minutes), across that club's synced matches:
//   on  = minutes-weighted average points (and goal difference) while they play
//   off = the same for the rest of the time, pulled towards the team's overall average
//         when there's little "off" time: (offMin × off + PRIOR × team) ÷ (offMin + PRIOR)
//   difference = on − off
// Points difference and GD difference → percentiles among all eligible players → averaged
// → pulled towards 50 for small samples, like the rating.

import { MIN_MINUTES, percentileRank, PRIOR_MINUTES, shrinkTowardsAverage } from "./rating.ts";

/** One team's result in one match. */
export interface TeamMatch {
  matchId: string;
  teamId: string;
  goalsFor: number;
  goalsAgainst: number;
}

export interface Appearance {
  playerId: string;
  teamId: string;
  matchId: string;
  minutes: number;
}

export interface PlayerImpact {
  playerId: string;
  teamId: string;
  minutes: number;
  /** Points per match while on the pitch / off it (off already pulled towards the team average). */
  pointsOn: number;
  pointsOff: number;
  goalDifferenceOn: number;
  goalDifferenceOff: number;
  /** 0–100. */
  impact: number;
}

const pointsFor = (m: TeamMatch) => (m.goalsFor > m.goalsAgainst ? 3 : m.goalsFor === m.goalsAgainst ? 1 : 0);

export function impactScores(
  appearances: readonly Appearance[],
  teamMatches: readonly TeamMatch[],
  minMinutes = MIN_MINUTES,
  priorMinutes = PRIOR_MINUTES,
): Map<string, PlayerImpact> {
  const matchesByTeam = new Map<string, TeamMatch[]>();
  for (const m of teamMatches) matchesByTeam.set(m.teamId, [...(matchesByTeam.get(m.teamId) ?? []), m]);

  // Minutes per player per team per match, and each player's main club.
  const minutesAt = new Map<string, number>(); // "player|team|match" → minutes
  const minutesByClub = new Map<string, Map<string, number>>(); // player → team → minutes
  for (const a of appearances) {
    minutesAt.set(`${a.playerId}|${a.teamId}|${a.matchId}`, a.minutes);
    const clubs = minutesByClub.get(a.playerId) ?? new Map<string, number>();
    clubs.set(a.teamId, (clubs.get(a.teamId) ?? 0) + a.minutes);
    minutesByClub.set(a.playerId, clubs);
  }

  type Raw = Omit<PlayerImpact, "impact">;
  const raws: Raw[] = [];
  for (const [playerId, clubs] of minutesByClub) {
    const [teamId, minutes] = [...clubs].sort((a, b) => b[1] - a[1])[0];
    if (minutes < minMinutes) continue;
    const matches = matchesByTeam.get(teamId) ?? [];
    if (matches.length === 0) continue;

    let onWeight = 0, offWeight = 0, onPts = 0, offPts = 0, onGd = 0, offGd = 0, teamPts = 0, teamGd = 0;
    for (const m of matches) {
      const share = Math.min(minutesAt.get(`${playerId}|${teamId}|${m.matchId}`) ?? 0, 90) / 90;
      const pts = pointsFor(m);
      const gd = m.goalsFor - m.goalsAgainst;
      onWeight += share;
      offWeight += 1 - share;
      onPts += share * pts;
      offPts += (1 - share) * pts;
      onGd += share * gd;
      offGd += (1 - share) * gd;
      teamPts += pts;
      teamGd += gd;
    }
    if (onWeight === 0) continue;
    const offMinutes = offWeight * 90;
    const teamAvgPts = teamPts / matches.length;
    const teamAvgGd = teamGd / matches.length;
    // With no "off" time at all, offWeight is 0 and the pull makes "off" exactly the team average.
    const pull = (sum: number, teamAvg: number) => (offMinutes * (offWeight > 0 ? sum / offWeight : 0) + priorMinutes * teamAvg) / (offMinutes + priorMinutes);

    raws.push({
      playerId,
      teamId,
      minutes,
      pointsOn: onPts / onWeight,
      pointsOff: pull(offPts, teamAvgPts),
      goalDifferenceOn: onGd / onWeight,
      goalDifferenceOff: pull(offGd, teamAvgGd),
    });
  }

  const pointsDiffs = raws.map((r) => r.pointsOn - r.pointsOff);
  const gdDiffs = raws.map((r) => r.goalDifferenceOn - r.goalDifferenceOff);
  const result = new Map<string, PlayerImpact>();
  raws.forEach((r, i) => {
    const raw = (percentileRank(pointsDiffs[i], pointsDiffs) + percentileRank(gdDiffs[i], gdDiffs)) / 2;
    result.set(r.playerId, { ...r, impact: shrinkTowardsAverage(raw, r.minutes, priorMinutes) });
  });
  return result;
}
