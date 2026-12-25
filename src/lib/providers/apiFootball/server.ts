// The app's entry point to football data. "server-only" makes importing this file
// from a Client Component a build error, so the key can never reach the browser.
// Server code should use `footballData` (the provider-neutral contract), not the raw client.
import "server-only";
import type { FootballDataProvider } from "@/lib/providers/types";
import { createApiFootballClient } from "@/lib/providers/apiFootball/client";
import { createApiFootballProvider } from "@/lib/providers/apiFootball/provider";

export const apiFootball = createApiFootballClient({
  apiKey: process.env.FOOTBALL_API_KEY,
});

export const footballData: FootballDataProvider = createApiFootballProvider(apiFootball);
