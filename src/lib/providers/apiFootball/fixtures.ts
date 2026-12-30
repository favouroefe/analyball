// Maps API-Football's /fixtures response into Analyball's Match type.
//
// Rules:
// - The provider's status codes are collapsed into our five statuses. An unknown code,
//   or one we deliberately don't store (a result awarded without the match being played),
//   skips that match with a warning instead of guessing.
// - A finished match must have both scores; the database refuses one without them.
// - Matchweek comes from rounds named "Regular Season - N"; any other round gives null.

import type { Match, MatchStatus } from "../types.ts";
import { describe, isRecord } from "./guards.ts";
import { createReaders } from "./readers.ts";

const { invalid, readRecord, readId, readCount, readOptionalText } = createReaders("Fixtures");

export interface MappedMatches {
  matches: Match[];
  skipped: number;
  warnings: string[];
}

/** API-Football's fixture.status.short codes → our statuses. */
const STATUSES: Record<string, MatchStatus> = {
  TBD: "scheduled", // time to be defined
  NS: "scheduled", // not started
  "1H": "live",
  HT: "live",
  "2H": "live",
  ET: "live", // extra time
  BT: "live", // break before extra time
  P: "live", // penalty shoot-out in progress
  SUSP: "live", // suspended, may resume
  INT: "live", // interrupted, may resume
  LIVE: "live",
  FT: "finished",
  AET: "finished", // after extra time
  PEN: "finished", // after penalties
  PST: "postponed",
  CANC: "cancelled",
  ABD: "cancelled", // abandoned
  // Not mapped on purpose: AWD (technical loss) and WO (walkover). The result was decided
  // off the pitch, so there are no player stats to match the score.
};

/** "Regular Season - 7" → 7; anything else → null. */
export function readMatchweek(round: string | null): number | null {
  const match = round?.match(/^Regular Season - (\d+)$/);
  return match ? Number(match[1]) : null;
}

export function mapFixtures(data: unknown, leagueId: number, season: number): MappedMatches {
  if (!Array.isArray(data)) throw invalid(`response should be an array, got ${describe(data)}`);

  const matches: Match[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  data.forEach((item: unknown, index) => {
    const where = `response[${index}]`;
    if (!isRecord(item)) throw invalid(`${where} should be an object, got ${describe(item)}`);

    const league = readRecord(item, "league", where);
    if (league.id !== leagueId || league.season !== season) return; // not ours

    const fixture = readRecord(item, "fixture", where);
    const id = String(readId(fixture, "id", `${where}.fixture`));
    const skip = (reason: string) => {
      skipped++;
      warnings.push(`Match ${id}: ${reason}`);
    };

    if (seen.has(id)) return skip("listed twice, kept the first");
    seen.add(id);

    const kickoff = readOptionalText(fixture, "date");
    if (kickoff === null || Number.isNaN(Date.parse(kickoff))) {
      throw invalid(`${where}.fixture.date should be a date, got ${describe(fixture.date)}`);
    }

    const code = readOptionalText(readRecord(fixture, "status", `${where}.fixture`), "short");
    const status = code === null ? undefined : STATUSES[code];
    if (status === undefined) return skip(`status "${(code ?? "none").slice(0, 10)}" is not one we store`);

    const teams = readRecord(item, "teams", where);
    const homeTeamId = String(readId(readRecord(teams, "home", `${where}.teams`), "id", `${where}.teams.home`));
    const awayTeamId = String(readId(readRecord(teams, "away", `${where}.teams`), "id", `${where}.teams.away`));
    if (homeTeamId === awayTeamId) return skip(`team ${homeTeamId} is listed as both home and away`);

    const goals = readRecord(item, "goals", where);
    const homeGoals = readCount(goals, "home", `${where}.goals`);
    const awayGoals = readCount(goals, "away", `${where}.goals`);
    if (status === "finished" && (homeGoals === null || awayGoals === null)) {
      return skip("finished but the score is missing");
    }

    matches.push({
      id,
      matchweek: readMatchweek(readOptionalText(league, "round")),
      kickoff: new Date(kickoff).toISOString(),
      status,
      homeTeamId,
      awayTeamId,
      homeGoals,
      awayGoals,
    });
  });

  return { matches, skipped, warnings };
}
