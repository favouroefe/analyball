// Player discovery: filters and sorting for the players list, read from the URL.
// Pure: the page passes in the search params and the season rows.

import type { PlayerPosition } from "../providers/types.ts";
import type { PlayerSeasonRow } from "../db/loadPlayers.ts";
import type { PlayerImpact } from "./impact.ts";
import type { PlayerRating } from "./rating.ts";

export const POSITION_OPTIONS: readonly PlayerPosition[] = ["Goalkeeper", "Defender", "Midfielder", "Attacker"];
export const MINUTES_OPTIONS = [0, 450, 900, 1350] as const;

export const SORT_OPTIONS = {
  rating: "Rating",
  impact: "Impact",
  goals: "Goals",
  assists: "Assists",
  minutes: "Minutes",
  name: "Name",
} as const;
export type SortKey = keyof typeof SORT_OPTIONS;

export interface Filters {
  query: string;
  position: PlayerPosition | null;
  teamId: string | null;
  minMinutes: number;
  sort: SortKey;
}

export const DEFAULT_FILTERS: Filters = { query: "", position: null, teamId: null, minMinutes: 0, sort: "rating" };

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/** URL params → filters. Anything unknown or malformed falls back to the default; it never throws. */
export function parseFilters(params: Params): Filters {
  const position = POSITION_OPTIONS.find((p) => p === first(params.position)) ?? null;
  const team = first(params.team);
  const minutes = Number(first(params.min));
  const sort = first(params.sort);
  return {
    query: first(params.q).slice(0, 50),
    position,
    teamId: /^[1-9]\d{0,9}$/.test(team) ? team : null,
    minMinutes: (MINUTES_OPTIONS as readonly number[]).includes(minutes) ? minutes : 0,
    sort: sort in SORT_OPTIONS ? (sort as SortKey) : DEFAULT_FILTERS.sort,
  };
}

/** Lower-case and strip accents, so "odegaard" finds "Ødegaard" and "sanchez" finds "Sánchez". */
export function normaliseName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ø/g, "o")
    .replace(/Ø/g, "O")
    .toLowerCase();
}

export function filterPlayers(rows: readonly PlayerSeasonRow[], filters: Filters): PlayerSeasonRow[] {
  const query = normaliseName(filters.query);
  return rows.filter(
    (row) =>
      (query === "" || normaliseName(row.player.name).includes(query)) &&
      (filters.position === null || row.position === filters.position) &&
      (filters.teamId === null || row.teamId === filters.teamId) &&
      row.minutes >= filters.minMinutes,
  );
}

/** Sort best first; players without a value (e.g. no rating yet) go last. Ties: more minutes first. */
export function sortPlayers(
  rows: readonly PlayerSeasonRow[],
  sort: SortKey,
  ratings: Record<string, PlayerRating>,
  impacts: Record<string, PlayerImpact>,
): PlayerSeasonRow[] {
  if (sort === "name") return [...rows].sort((a, b) => a.player.name.localeCompare(b.player.name));
  const value = (row: PlayerSeasonRow): number | null => {
    switch (sort) {
      case "rating": return ratings[row.playerId]?.rating ?? null;
      case "impact": return impacts[row.playerId]?.impact ?? null;
      case "goals": return row.stats.goals;
      case "assists": return row.stats.assists;
      case "minutes": return row.minutes;
    }
  };
  return [...rows].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (va === null || vb === null) return va === vb ? b.minutes - a.minutes : va === null ? 1 : -1;
    return vb - va || b.minutes - a.minutes;
  });
}
