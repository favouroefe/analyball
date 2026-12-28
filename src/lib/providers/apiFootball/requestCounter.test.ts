import { describe, expect, it } from "vitest";
import { createApiFootballClient } from "./client.ts";
import { withRequestCounter } from "./requestCounter.ts";

// A fake fetch: answers with an empty API-Football payload and the given quota header.
function fakeFetch(remaining: string | null): typeof fetch {
  return async () =>
    new Response(JSON.stringify({ errors: [], response: [] }), {
      status: 200,
      headers: remaining === null ? {} : { "x-ratelimit-requests-remaining": remaining },
    });
}

const failingFetch: typeof fetch = async () => {
  throw new TypeError("network down");
};

describe("withRequestCounter", () => {
  it("starts at zero with no quota known", () => {
    const counted = withRequestCounter(createApiFootballClient({ apiKey: "test", fetchFn: fakeFetch("90") }));
    expect(counted.requestsUsed()).toBe(0);
    expect(counted.lastQuota()).toBeNull();
  });

  it("counts each request and remembers the latest quota", async () => {
    const counted = withRequestCounter(createApiFootballClient({ apiKey: "test", fetchFn: fakeFetch("97") }));
    await counted.client.get("/standings");
    await counted.client.get("/standings");
    expect(counted.requestsUsed()).toBe(2);
    expect(counted.lastQuota()?.dailyRemaining).toBe(97);
  });

  it("still counts a request that fails", async () => {
    const counted = withRequestCounter(createApiFootballClient({ apiKey: "test", fetchFn: failingFetch }));
    await expect(counted.client.get("/standings")).rejects.toThrow();
    expect(counted.requestsUsed()).toBe(1);
    expect(counted.lastQuota()).toBeNull();
  });
});
