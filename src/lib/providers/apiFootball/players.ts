// Maps one page of API-Football's /players response into Analyball's own types.
//
// Rules (agreed when designing migration 3):
// - Keep null as null. "The provider didn't say" is not the same as 0; interpreting
//   nulls is the job of the code that uses the stats (e.g. the rating), where it's tested.
// - Skip entries with no minutes played; skip a player only if none of their entries are kept.
// - Skip entries whose numbers contradict each other (more starts than appearances, ...),
//   with a warning, instead of storing data we know is wrong.
// - Only what features need: no birthplace, height, weight, injury flag or photo.
// - No pass accuracy: its values fit neither a percentage nor a count (checked 2026-12-29).

import type { Player, PlayerPosition, PlayerSeasonStats } from "../types.ts";
import { describe, isRecord } from "./guards.ts";
import { createReaders } from "./readers.ts";

export interface MappedPlayers {
  players: Player[];
  stats: PlayerSeasonStats[];
  skipped: number;
  warnings: string[];
}

const { invalid, readRecord, readGroup, readId, readCount, readOptionalText } = createReaders("Players");

const POSITIONS: Record<string, PlayerPosition> = {
  Goalkeeper: "Goalkeeper",
  Defender: "Defender",
  Midfielder: "Midfielder",
  Attacker: "Attacker",
  Forward: "Attacker", // the provider uses both words for the same role
};

/** Parts can't exceed their whole. Returns a reason if they do; null on either side can't be compared. */
function contradiction(stats: PlayerSeasonStats): string | null {
  const pairs: [string, number | null, string, number | null][] = [
    ["starts", stats.starts, "appearances", stats.appearances],
    ["shots on target", stats.shotsOnTarget, "shots", stats.shots],
    ["duels won", stats.duelsWon, "duels", stats.duels],
    ["dribbles won", stats.dribblesWon, "dribbles", stats.dribbles],
  ];
  for (const [partName, part, wholeName, whole] of pairs) {
    if (part !== null && whole !== null && part > whole) return `${partName} ${part} > ${wholeName} ${whole}`;
  }
  return null;
}

/**
 * Map one /players page. `leagueId` and `season` select the right stats entries:
 * the response is filtered by league, but each player's entries are checked anyway.
 */
export function mapPlayers(data: unknown, leagueId: number, season: number): MappedPlayers {
  if (!Array.isArray(data)) throw invalid(`response should be an array, got ${describe(data)}`);

  const players: Player[] = [];
  const stats: PlayerSeasonStats[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>(); // "playerId:teamId", so one page can't save the same row twice
  let skipped = 0;

  data.forEach((item: unknown, index) => {
    const where = `response[${index}]`;
    if (!isRecord(item)) throw invalid(`${where} should be an object, got ${describe(item)}`);

    const person = readRecord(item, "player", where);
    const playerId = String(readId(person, "id", `${where}.player`));
    const name = readOptionalText(person, "name");
    if (name === null) throw invalid(`${where}.player.name should be a non-empty string`);

    const entries = item.statistics;
    if (!Array.isArray(entries)) throw invalid(`${where}.statistics should be an array, got ${describe(entries)}`);

    let kept = 0;
    entries.forEach((entry: unknown, entryIndex) => {
      const at = `${where}.statistics[${entryIndex}]`;
      if (!isRecord(entry)) throw invalid(`${at} should be an object, got ${describe(entry)}`);

      const league = readRecord(entry, "league", at);
      if (league.id !== leagueId || league.season !== season) return; // another competition: not ours

      const games = readGroup(entry, "games", at);
      const minutes = readCount(games, "minutes", `${at}.games`);
      if (minutes === null || minutes === 0) {
        skipped++; // squad player who didn't play: expected, so no warning
        return;
      }

      const teamId = String(readId(readRecord(entry, "team", at), "id", `${at}.team`));
      const rawPosition = readOptionalText(games, "position");
      const position = rawPosition === null ? null : (POSITIONS[rawPosition] ?? null);
      if (rawPosition !== null && position === null) {
        warnings.push(`Player ${playerId}: unknown position "${rawPosition.slice(0, 20)}", stored as null`);
      }

      const goals = readGroup(entry, "goals", at);
      const shots = readGroup(entry, "shots", at);
      const passes = readGroup(entry, "passes", at);
      const tackles = readGroup(entry, "tackles", at);
      const duels = readGroup(entry, "duels", at);
      const dribbles = readGroup(entry, "dribbles", at);
      const fouls = readGroup(entry, "fouls", at);
      const cards = readGroup(entry, "cards", at);
      const penalty = readGroup(entry, "penalty", at);

      const row: PlayerSeasonStats = {
        playerId,
        teamId,
        position,
        appearances: readCount(games, "appearences", `${at}.games`), // sic: the provider's spelling
        starts: readCount(games, "lineups", `${at}.games`),
        minutes,
        goals: readCount(goals, "total", `${at}.goals`),
        assists: readCount(goals, "assists", `${at}.goals`),
        shots: readCount(shots, "total", `${at}.shots`),
        shotsOnTarget: readCount(shots, "on", `${at}.shots`),
        passes: readCount(passes, "total", `${at}.passes`),
        keyPasses: readCount(passes, "key", `${at}.passes`),
        tackles: readCount(tackles, "total", `${at}.tackles`),
        interceptions: readCount(tackles, "interceptions", `${at}.tackles`),
        blocks: readCount(tackles, "blocks", `${at}.tackles`),
        duels: readCount(duels, "total", `${at}.duels`),
        duelsWon: readCount(duels, "won", `${at}.duels`),
        dribbles: readCount(dribbles, "attempts", `${at}.dribbles`),
        dribblesWon: readCount(dribbles, "success", `${at}.dribbles`),
        foulsDrawn: readCount(fouls, "drawn", `${at}.fouls`),
        foulsCommitted: readCount(fouls, "committed", `${at}.fouls`),
        yellowCards: readCount(cards, "yellow", `${at}.cards`),
        redCards: readCount(cards, "red", `${at}.cards`),
        penaltiesScored: readCount(penalty, "scored", `${at}.penalty`),
        penaltiesMissed: readCount(penalty, "missed", `${at}.penalty`),
        goalsConceded: readCount(goals, "conceded", `${at}.goals`),
        saves: readCount(goals, "saves", `${at}.goals`),
      };

      const problem = contradiction(row);
      const key = `${playerId}:${teamId}`;
      if (problem !== null || seen.has(key)) {
        skipped++;
        warnings.push(`Player ${playerId}, team ${teamId}: ${problem ?? "duplicate entry"}; skipped`);
        return;
      }
      seen.add(key);
      stats.push(row);
      kept++;
    });

    if (kept > 0) {
      const birth = isRecord(person.birth) ? person.birth : {};
      const birthDate = readOptionalText(birth, "date");
      players.push({
        id: playerId,
        name,
        nationality: readOptionalText(person, "nationality"),
        birthDate: birthDate !== null && /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? birthDate : null,
      });
    }
  });

  return { players, stats, skipped, warnings };
}
