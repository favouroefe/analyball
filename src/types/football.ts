// Shared football types. Every part of the app (data, analytics, UI) speaks
// these shapes, so a change here is caught by TypeScript everywhere it matters.

/** Result of one match from a single team's point of view. */
export type MatchOutcome = "W" | "D" | "L";

export type Position = "GK" | "DF" | "MF" | "FW";

export interface Team {
  id: string;
  name: string;
  /** Three-letter code used where space is tight, e.g. the results strip. */
  shortName: string;
}

/** A team's raw season totals: what a data provider gives us. */
export interface TeamRecord {
  teamId: string;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  /** Last five results, oldest first. */
  form: MatchOutcome[];
}

/** A league table row: raw record plus values we calculate. */
export interface StandingsRow extends TeamRecord {
  position: number;
  played: number;
  goalDifference: number;
  points: number;
}

export interface Player {
  id: string;
  name: string;
  teamId: string;
  position: Position;
  appearances: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
}

export interface MatchResult {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  homeGoals: number;
  awayGoals: number;
}

/** Describes where a dataset came from, so the UI can never pass sample data off as real. */
export interface DataSource {
  kind: "sample" | "live";
  label: string;
  /** ISO date string; when the data was last updated. */
  updatedAt: string;
}
