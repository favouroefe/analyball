import { describe, expect, it, vi } from "vitest";
import { createApiFootballClient } from "@/lib/providers/apiFootball/client";
import { createApiFootballProvider } from "@/lib/providers/apiFootball/provider";
import { apiResponse, apiRow } from "@/lib/providers/apiFootball/testData";
import { ProviderError } from "@/lib/providers/errors";
import { formatSeason } from "@/lib/providers/types";

// These tests run the whole chain (provider → client → mapper) with a fake fetch:
// no network, no quota, fictional data.

function fakeFetch(response: unknown) {
  const body = { get: "standings", parameters: {}, errors: [], results: 1, response };
  return vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
}

const fixedClock = () => new Date("2026-12-25T12:00:00Z");
const table = apiResponse([
  apiRow({ rank: 1, id: 901, name: "Northbridge FC", w: 10, d: 2, l: 2, gf: 31, ga: 12 }),
  apiRow({ rank: 2, id: 902, name: "Harbour City", w: 9, d: 2, l: 3, gf: 27, ga: 15 }),
]);

describe("createApiFootballProvider.getStandings", () => {
  it("asks API-Football for the right league and season", async () => {
    const fetchFn = fakeFetch(table);
    const provider = createApiFootballProvider(createApiFootballClient({ apiKey: "k", fetchFn }), fixedClock);

    await provider.getStandings("premier-league", 2024);

    const [url] = fetchFn.mock.calls[0] as unknown as [URL];
    expect(url.searchParams.get("league")).toBe("39");
    expect(url.searchParams.get("season")).toBe("2024");
  });

  it("returns mapped rows labelled as live data with a timestamp", async () => {
    const provider = createApiFootballProvider(
      createApiFootballClient({ apiKey: "k", fetchFn: fakeFetch(table) }),
      fixedClock,
    );

    const result = await provider.getStandings("premier-league", 2024);

    expect(result.rows.map((row) => row.teamId)).toEqual(["901", "902"]);
    expect(result.teams[0]).toEqual({ id: "901", name: "Northbridge FC" });
    expect(result.source).toEqual({
      kind: "live",
      label: "Premier League 2024/25 · API-Football",
      updatedAt: "2026-12-25T12:00:00.000Z",
    });
  });

  it("fails with a ProviderError that callers can handle without knowing the provider", async () => {
    const provider = createApiFootballProvider(
      createApiFootballClient({ apiKey: "k", fetchFn: fakeFetch([]) }),
      fixedClock,
    );

    const failure = provider.getStandings("premier-league", 2024);
    await expect(failure).rejects.toBeInstanceOf(ProviderError);
    await expect(failure).rejects.toMatchObject({ kind: "invalid-response" });
  });
});

describe("formatSeason", () => {
  it("labels seasons by start and end year", () => {
    expect(formatSeason(2024)).toBe("2024/25");
    expect(formatSeason(1999)).toBe("1999/00");
  });
});
