// Wrap an API-Football client so every request is counted and the latest quota is remembered.
// Syncs use this to log requests used and, later, to stop before the daily limit.

import type { ApiFootballClient, Quota } from "./client.ts";

export interface CountedClient {
  client: ApiFootballClient;
  /** Requests attempted so far (failed ones included: they may still count against the quota). */
  requestsUsed(): number;
  /** The most recent quota the API reported, or null before the first successful response. */
  lastQuota(): Quota | null;
}

export function withRequestCounter(inner: ApiFootballClient): CountedClient {
  let count = 0;
  let quota: Quota | null = null;

  async function track<T extends { quota: Quota }>(call: () => Promise<T>): Promise<T> {
    count += 1; // count before the call, so a request that throws is still counted
    const result = await call();
    quota = result.quota;
    return result;
  }

  return {
    client: {
      get: (path, params) => track(() => inner.get(path, params)),
      getStatus: () => track(() => inner.getStatus()),
    },
    requestsUsed: () => count,
    lastQuota: () => quota,
  };
}
