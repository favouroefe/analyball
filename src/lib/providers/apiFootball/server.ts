// The app's entry point to API-Football. "server-only" makes importing this file
// from a Client Component a build error, so the key can never reach the browser.
import "server-only";
import { createApiFootballClient } from "@/lib/providers/apiFootball/client";

export const apiFootball = createApiFootballClient({
  apiKey: process.env.FOOTBALL_API_KEY,
});
