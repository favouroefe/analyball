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
  /** 1-based page number. Clamped to the last page once the row count is known. */
  page: number;
}

/** Rows per page. Sending all ~500 rows made the page about 2 MB. */
export const PAGE_SIZE = 50;
const MAX_PAGE = 1000;

export const DEFAULT_FILTERS: Filters = { query: "", position: null, teamId: null, minMinutes: 0, sort: "rating", page: 1 };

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
  const page = Number(first(params.page));
  return {
    query: first(params.q).slice(0, 50),
    position,
    teamId: /^[1-9]\d{0,9}$/.test(team) ? team : null,
    minMinutes: (MINUTES_OPTIONS as readonly number[]).includes(minutes) ? minutes : 0,
    sort: sort in SORT_OPTIONS ? (sort as SortKey) : DEFAULT_FILTERS.sort,
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
  };
}

/** Filters → URL query string, leaving out defaults so links stay short. */
export function filtersToQuery(filters: Filters): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.position) params.set("position", filters.position);
  if (filters.teamId) params.set("team", filters.teamId);
  if (filters.minMinutes !== DEFAULT_FILTERS.minMinutes) params.set("min", String(filters.minMinutes));
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set("sort", filters.sort);
  if (filters.page !== DEFAULT_FILTERS.page) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `?${query}` : "";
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

export interface PageSlice {
  page: number;
  pageCount: number;
  /** Index of the first row on this page (0-based, inclusive). */
  start: number;
  /** Index after the last row on this page (exclusive). */
  end: number;
}

/** Which rows a page holds. A page past the end shows the last page instead of an empty table. */
export function pageSlice(total: number, requested: number, size = PAGE_SIZE): PageSlice {
  const pageCount = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, requested), pageCount);
  const start = (page - 1) * size;
  return { page, pageCount, start, end: Math.min(start + size, total) };
}

/**
 * Page numbers to show as links: always the first and last, plus the current page's neighbours.
 * "gap" marks skipped runs, e.g. 1 … 4 5 6 … 11.
 */
export function pageNumbers(page: number, pageCount: number): (number | "gap")[] {
  const keep = new Set([1, pageCount, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pageCount));
  // Filling a gap of exactly one page is shorter than an ellipsis.
  if (keep.has(3) && page <= 4) keep.add(2);
  if (keep.has(pageCount - 2) && page >= pageCount - 3) keep.add(pageCount - 1);
  const sorted = [...keep].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}
