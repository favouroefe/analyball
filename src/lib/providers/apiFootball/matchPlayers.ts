// Maps API-Football's /fixtures/players response (one match) into Analyball's types.
//
// The response is one block per team, each listing that team's matchday squad.
// Rules (same as the season mapper, plus a few for single matches):
// - Keep null as null. Skip players with no minutes (unused substitutes): expected, no warning.
// - Skip rows whose numbers contradict each other, with a warning.
// - A player listed twice in one match is skipped the second time, with a warning
//   (one player can't play for both teams; the database key refuses it too).
// - `passes.accuracy` is, in this endpoint, the NUMBER of completed passes, sent as a
//   string ("16"), so it's stored as passesCompleted. Anything else is an error.
// - The provider's own match rating is NOT kept: Analyball calculates its own.
// - A team without exactly 11 starters is noted: the data for that match may be incomplete.

import type { MatchPlayer, PlayerMatchStats, PlayerPosition } from "../types.ts";
import { describe, isRecord } from "./guards.ts";
import { createReaders, type Json } from "./readers.ts";

const { invalid, readRecord, readGroup, readId, readCount, readOptionalText } = createReaders("Match players");

export interface MappedMatchPlayers {
  players: MatchPlayer[];
  stats: PlayerMatchStats[];
  skipped: number;
  warnings: string[];
}

/** In match data, positions are single letters. */
const POSITIONS: Record<string, PlayerPosition> = {
  G: "Goalkeeper",
  D: "Defender",
  M: "Midfielder",
  F: "Attacker",
};

/** Completed passes: a whole number ≥ 0, sent as a string of digits (or a number), or null. */
function readCompletedPasses(passes: Json, where: string): number | null {
  const value = passes.accuracy;
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  if (Number.isInteger(value) && (value as number) >= 0) return value as number;
  throw invalid(`${where}.passes.accuracy should be a count of completed passes, got ${describe(value)}`);
}

/** Parts can't exceed their whole. Returns a reason if they do; null on either side can't be compared. */
function contradiction(s: PlayerMatchStats): string | null {
  const pairs: [string, number | null, string, number | null][] = [
    ["shots on target", s.shotsOnTarget, "shots", s.shots],
    ["completed passes", s.passesCompleted, "passes", s.passes],
    ["duels won", s.duelsWon, "duels", s.duels],
    ["dribbles won", s.dribblesWon, "dribbles", s.dribbles],
  ];
  for (const [part, partValue, whole, wholeValue] of pairs) {
    if (partValue !== null && wholeValue !== null && partValue > wholeValue) {
      return `${part} (${partValue}) is more than ${whole} (${wholeValue})`;
    }
  }
  return null;
}

export function mapMatchPlayers(data: unknown): MappedMatchPlayers {
  if (!Array.isArray(data)) throw invalid(`response should be an array, got ${describe(data)}`);

  const players: MatchPlayer[] = [];
  const stats: PlayerMatchStats[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  if (data.length !== 2) warnings.push(`expected 2 teams, got ${data.length}`);

  data.forEach((block: unknown, teamIndex) => {
    const where = `response[${teamIndex}]`;
    if (!isRecord(block)) throw invalid(`${where} should be an object, got ${describe(block)}`);
    const teamId = String(readId(readRecord(block, "team", where), "id", `${where}.team`));
    const squad = block.players;
    if (!Array.isArray(squad)) throw invalid(`${where}.players should be an array, got ${describe(squad)}`);

    let starters = 0;
    squad.forEach((item: unknown, index) => {
      const at = `${where}.players[${index}]`;
      if (!isRecord(item)) throw invalid(`${at} should be an object, got ${describe(item)}`);

      const person = readRecord(item, "player", at);
      const playerId = String(readId(person, "id", `${at}.player`));
      const name = readOptionalText(person, "name");
      if (name === null) throw invalid(`${at}.player.name should be a non-empty string`);

      const entries = item.statistics;
      if (!Array.isArray(entries)) throw invalid(`${at}.statistics should be an array, got ${describe(entries)}`);
      const entry: unknown = entries[0];
      if (!isRecord(entry)) throw invalid(`${at}.statistics[0] should be an object, got ${describe(entry)}`);
      const statsAt = `${at}.statistics[0]`;

      const games = readGroup(entry, "games", statsAt);
      const minutes = readCount(games, "minutes", `${statsAt}.games`);
      if (minutes === null || minutes === 0) {
        skipped++; // unused substitute: expected, so no warning
        return;
      }

      const substitute = games.substitute;
      if (typeof substitute !== "boolean") {
        throw invalid(`${statsAt}.games.substitute should be true or false, got ${describe(substitute)}`);
      }

      if (seen.has(playerId)) {
        skipped++;
        warnings.push(`Player ${playerId}: listed twice, kept the first`);
        return;
      }

      const rawPosition = readOptionalText(games, "position");
      const position = rawPosition === null ? null : (POSITIONS[rawPosition] ?? null);
      if (rawPosition !== null && position === null) {
        warnings.push(`Player ${playerId}: unknown position "${rawPosition.slice(0, 20)}", stored as null`);
      }

      const goals = readGroup(entry, "goals", statsAt);
      const shots = readGroup(entry, "shots", statsAt);
      const passes = readGroup(entry, "passes", statsAt);
      const tackles = readGroup(entry, "tackles", statsAt);
      const duels = readGroup(entry, "duels", statsAt);
      const dribbles = readGroup(entry, "dribbles", statsAt);
      const fouls = readGroup(entry, "fouls", statsAt);
      const cards = readGroup(entry, "cards", statsAt);
      const penalty = readGroup(entry, "penalty", statsAt);

      const row: PlayerMatchStats = {
        playerId,
        teamId,
        position,
        started: !substitute,
        minutes,
        goals: readCount(goals, "total", `${statsAt}.goals`),
        assists: readCount(goals, "assists", `${statsAt}.goals`),
        shots: readCount(shots, "total", `${statsAt}.shots`),
        shotsOnTarget: readCount(shots, "on", `${statsAt}.shots`),
        offsides: readCount(entry, "offsides", statsAt),
        passes: readCount(passes, "total", `${statsAt}.passes`),
        passesCompleted: readCompletedPasses(passes, statsAt),
        keyPasses: readCount(passes, "key", `${statsAt}.passes`),
        tackles: readCount(tackles, "total", `${statsAt}.tackles`),
        interceptions: readCount(tackles, "interceptions", `${statsAt}.tackles`),
        blocks: readCount(tackles, "blocks", `${statsAt}.tackles`),
        duels: readCount(duels, "total", `${statsAt}.duels`),
        duelsWon: readCount(duels, "won", `${statsAt}.duels`),
        dribbles: readCount(dribbles, "attempts", `${statsAt}.dribbles`),
        dribblesWon: readCount(dribbles, "success", `${statsAt}.dribbles`),
        dribbledPast: readCount(dribbles, "past", `${statsAt}.dribbles`),
        foulsDrawn: readCount(fouls, "drawn", `${statsAt}.fouls`),
        foulsCommitted: readCount(fouls, "committed", `${statsAt}.fouls`),
        yellowCards: readCount(cards, "yellow", `${statsAt}.cards`),
        redCards: readCount(cards, "red", `${statsAt}.cards`),
        penaltiesWon: readCount(penalty, "won", `${statsAt}.penalty`),
        penaltiesCommitted: readCount(penalty, "commited", `${statsAt}.penalty`), // the API's spelling
        penaltiesScored: readCount(penalty, "scored", `${statsAt}.penalty`),
        penaltiesMissed: readCount(penalty, "missed", `${statsAt}.penalty`),
        penaltiesSaved: readCount(penalty, "saved", `${statsAt}.penalty`),
        goalsConceded: readCount(goals, "conceded", `${statsAt}.goals`),
        saves: readCount(goals, "saves", `${statsAt}.goals`),
      };

      const problem = contradiction(row);
      if (problem !== null) {
        skipped++;
        warnings.push(`Player ${playerId}: ${problem}, left out`);
        return;
      }

      seen.add(playerId);
      players.push({ id: playerId, name });
      stats.push(row);
      if (row.started) starters++;
    });

    if (starters !== 11) warnings.push(`Team ${teamId}: ${starters} starters (expected 11)`);
  });

  return { players, stats, skipped, warnings };
}
