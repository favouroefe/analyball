import { describe, expect, it, vi } from "vitest";
import { ApiFootballError, createApiFootballClient } from "@/lib/providers/apiFootball/client";

// Tests never call the real API: we hand the client a fake fetch that returns
// whatever Response we want. vi.fn() also records how it was called.
function fakeFetch(body: unknown, init: ResponseInit = {}) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status: 200, ...init }));
}

const ok = (response: unknown) => ({ get: "x", parameters: [], errors: [], results: 1, response });

describe("createApiFootballClient.get", () => {
  it("refuses to make a request without an API key", async () => {
    const fetchFn = fakeFetch(ok([]));
    const client = createApiFootballClient({ apiKey: undefined, fetchFn });

    await expect(client.get("/status")).rejects.toMatchObject({ kind: "missing-key" });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("sends the key header and query parameters", async () => {
    const fetchFn = fakeFetch(ok([]));
    const client = createApiFootballClient({ apiKey: "test-key", fetchFn });

    await client.get("/standings", { league: 39, season: 2024 });

    const [url, init] = fetchFn.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe("https://v3.football.api-sports.io/standings?league=39&season=2024");
    expect(init.headers).toEqual({ "x-apisports-key": "test-key" });
  });

  it("returns the response payload and the daily quota from headers", async () => {
    const fetchFn = fakeFetch(ok(["data"]), {
      headers: { "x-ratelimit-requests-limit": "100", "x-ratelimit-requests-remaining": "97" },
    });
    const client = createApiFootballClient({ apiKey: "k", fetchFn });

    const result = await client.get("/leagues");
    expect(result.data).toEqual(["data"]);
    expect(result.quota).toEqual({ dailyLimit: 100, dailyRemaining: 97 });
  });

  it("returns paging when the response has it, and null when it's missing or malformed", async () => {
    const paged = createApiFootballClient({ apiKey: "k", fetchFn: fakeFetch({ ...ok([]), paging: { current: 3, total: 57 } }) });
    expect((await paged.get("/players")).paging).toEqual({ current: 3, total: 57 });

    const unpaged = createApiFootballClient({ apiKey: "k", fetchFn: fakeFetch(ok([])) });
    expect((await unpaged.get("/players")).paging).toBeNull();

    const broken = createApiFootballClient({ apiKey: "k", fetchFn: fakeFetch({ ...ok([]), paging: { current: "3" } }) });
    expect((await broken.get("/players")).paging).toBeNull();
  });

  it("treats HTTP 200 with an errors object as a failure (API-Football's quirk)", async () => {
    const fetchFn = fakeFetch({ errors: { token: "Error/Missing application key." }, response: [] });
    const client = createApiFootballClient({ apiKey: "wrong", fetchFn });

    await expect(client.get("/status")).rejects.toMatchObject({ kind: "api" });
  });

  it("reports non-2xx statuses as http errors", async () => {
    const fetchFn = fakeFetch({}, { status: 500 });
    const client = createApiFootballClient({ apiKey: "k", fetchFn });

    await expect(client.get("/status")).rejects.toMatchObject({ kind: "http" });
  });

  it("reports a failed connection as a network error", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const client = createApiFootballClient({ apiKey: "k", fetchFn });

    await expect(client.get("/status")).rejects.toBeInstanceOf(ApiFootballError);
    await expect(client.get("/status")).rejects.toMatchObject({ kind: "network" });
  });

  it("rejects a body without a response field", async () => {
    const client = createApiFootballClient({ apiKey: "k", fetchFn: fakeFetch({ hello: "world" }) });

    await expect(client.get("/status")).rejects.toMatchObject({ kind: "invalid-response" });
  });
});

describe("createApiFootballClient.getStatus", () => {
  const statusBody = ok({
    account: { firstname: "Test", lastname: "User", email: "someone@example.com" },
    subscription: { plan: "Free", end: "2027-12-25T00:00:00+00:00", active: true },
    requests: { current: 3, limit_day: 100 },
  });

  it("maps the plan and usage, and drops personal account details", async () => {
    const client = createApiFootballClient({ apiKey: "k", fetchFn: fakeFetch(statusBody) });

    const { data } = await client.getStatus();
    expect(data).toEqual({
      plan: "Free",
      active: true,
      subscriptionEnds: "2027-12-25T00:00:00+00:00",
      requestsToday: 3,
      dailyLimit: 100,
    });
    expect(JSON.stringify(data)).not.toContain("example.com");
  });

  it("rejects an unexpected status shape", async () => {
    const client = createApiFootballClient({ apiKey: "k", fetchFn: fakeFetch(ok({ subscription: "?" })) });

    await expect(client.getStatus()).rejects.toMatchObject({ kind: "invalid-response" });
  });
});
