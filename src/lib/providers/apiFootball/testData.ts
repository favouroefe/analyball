// Shared FICTIONAL test data, shaped exactly like API-Football's /standings response.
// Used only by tests; never imported by app code.
// Real API responses are never committed (provider Terms not yet checked); the
// real table is checked locally with `npm run api:standings` instead.

interface RowInput {
  rank: number;
  id: number;
  name: string;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  form?: string | null;
}

export function apiRow({ rank, id, name, w, d, l, gf, ga, form = "WDLWW" }: RowInput) {
  return {
    rank,
    team: { id, name, logo: "https://example.invalid/logo.png" },
    points: w * 3 + d,
    goalsDiff: gf - ga,
    group: "Sample League",
    form,
    status: "same",
    description: null,
    all: { played: w + d + l, win: w, draw: d, lose: l, goals: { for: gf, against: ga } },
    home: {}, // present in the real response; we don't use it yet
    away: {},
    update: "2026-12-20T00:00:00+00:00",
  };
}

export function apiResponse(rows: unknown[]) {
  return [{ league: { id: 999, name: "Sample League", season: 2024, standings: [rows] } }];
}
