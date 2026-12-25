// Maps API-Football's /standings response into Analyball's own types (the adapter step).
// Everything outside src/lib/providers sees only StandingsRow and Team, never
// API-Football's field names, so swapping provider later touches only this folder.

import type { MatchOutcome, StandingsRow, Team } from "@/types/football";
import { ApiFootballError } from "./client.ts";
import { describe, isRecord } from "./guards.ts";

/** API-Football's form string, e.g. "WWDLW": is its first letter the newest match? */
// Verified 2026-12-25: PL 2024 Arsenal form "WWDLD" (raw) matched their real last five
// fixtures D, L, D, W, W (oldest first) from the /fixtures endpoint.
const FORM_STRING_NEWEST_FIRST = true;

const FORM_LENGTH = 5;

/** Standings give a team's id and name only; three-letter codes come from /teams later. */
export type StandingsTeam = Pick<Team, "id" | "name">;

export interface MappedStandings {
  teams: StandingsTeam[];
  rows: StandingsRow[];
}

type Json = Record<string, unknown>;

function invalid(message: string): ApiFootballError {
  return new ApiFootballError("invalid-response", `Standings: ${message}`);
}

function readRecord(obj: Json, key: string, where: string): Json {
  const value = obj[key];
  if (!isRecord(value)) throw invalid(`${where}.${key} should be an object, got ${describe(value)}`);
  return value;
}

function readNumber(obj: Json, key: string, where: string): number {
  const value = obj[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw invalid(`${where}.${key} should be a number, got ${describe(value)}`);
  }
  return value;
}

function readString(obj: Json, key: string, where: string): string {
  const value = obj[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw invalid(`${where}.${key} should be a non-empty string, got ${describe(value)}`);
  }
  return value;
}

function isOutcome(letter: string): letter is MatchOutcome {
  return letter === "W" || letter === "D" || letter === "L";
}

/** "WWDLW" (provider order) → last five results, oldest first. Missing form (start of season) → []. */
export function parseForm(value: unknown, where: string): MatchOutcome[] {
  if (value === null || value === undefined || value === "") return [];
  if (typeof value !== "string") throw invalid(`${where}.form should be a string, got ${describe(value)}`);

  const letters = value.toUpperCase().split("");
  const bad = letters.find((letter) => !isOutcome(letter));
  if (bad !== undefined) throw invalid(`${where}.form contains "${bad}"; expected only W, D or L`);

  const oldestFirst = (FORM_STRING_NEWEST_FIRST ? letters.reverse() : letters) as MatchOutcome[];
  return oldestFirst.slice(-FORM_LENGTH);
}

function mapRow(raw: unknown, index: number): { team: StandingsTeam; row: StandingsRow } {
  let where = `row ${index + 1}`;
  if (!isRecord(raw)) throw invalid(`${where} should be an object, got ${describe(raw)}`);

  const team = readRecord(raw, "team", where);
  const teamId = String(readNumber(team, "id", `${where}.team`));
  const teamName = readString(team, "name", `${where}.team`);
  where = `${where} (${teamName})`; // later errors name the club, which makes debugging easier

  const all = readRecord(raw, "all", where);
  const goals = readRecord(all, "goals", `${where}.all`);

  const row: StandingsRow = {
    teamId,
    position: readNumber(raw, "rank", where),
    played: readNumber(all, "played", `${where}.all`),
    won: readNumber(all, "win", `${where}.all`),
    drawn: readNumber(all, "draw", `${where}.all`),
    lost: readNumber(all, "lose", `${where}.all`),
    goalsFor: readNumber(goals, "for", `${where}.all.goals`),
    goalsAgainst: readNumber(goals, "against", `${where}.all.goals`),
    goalDifference: readNumber(raw, "goalsDiff", where),
    points: readNumber(raw, "points", where),
    form: parseForm(raw.form, where),
  };

  // Internal consistency: if these fail, the data is wrong and we'd rather know than display it.
  // (Points aren't checked: real leagues sometimes deduct points.)
  if (row.won + row.drawn + row.lost !== row.played) {
    throw invalid(`${where}: won + drawn + lost (${row.won + row.drawn + row.lost}) ≠ played (${row.played})`);
  }
  if (row.goalsFor - row.goalsAgainst !== row.goalDifference) {
    throw invalid(`${where}: goals for − against ≠ goal difference (${row.goalDifference})`);
  }

  return { team: { id: teamId, name: teamName }, row };
}

/**
 * Expected shape: [{ league: { standings: [[ ...rows ]] } }].
 * `standings` is a list of groups; a normal league like the Premier League has exactly one.
 */
export function mapStandings(data: unknown): MappedStandings {
  if (!Array.isArray(data) || data.length !== 1) {
    throw invalid(`expected exactly one league in the response, got ${Array.isArray(data) ? data.length : describe(data)}`);
  }
  const entry = data[0];
  if (!isRecord(entry)) throw invalid(`league entry should be an object, got ${describe(entry)}`);
  const league = readRecord(entry, "league", "response[0]");

  const groups = league.standings;
  if (!Array.isArray(groups) || groups.length !== 1 || !Array.isArray(groups[0])) {
    // Cup competitions return several groups. We support single-table leagues only, and say so loudly.
    throw invalid("expected a single league table (one group in league.standings)");
  }
  const table: unknown[] = groups[0];
  if (table.length === 0) throw invalid("league table is empty");

  const mapped = table.map(mapRow);
  return {
    teams: mapped.map((entry) => entry.team),
    rows: mapped.map((entry) => entry.row),
  };
}
