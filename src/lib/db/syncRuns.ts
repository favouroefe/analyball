// Record sync runs in public.sync_runs. Needs the SECRET-key client (the table is private).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season } from "../providers/types.ts";

export type SyncJob = "standings";

export interface RunOutcome {
  requestsUsed: number;
  quotaRemaining: number | null;
  rowsSaved?: number;
  /** Set only for a failed run. Keep it short; it must never contain secrets. */
  error?: string;
}

/** Insert a 'running' row and return its id. */
export async function startRun(
  db: SupabaseClient,
  job: SyncJob,
  competition: CompetitionKey,
  season: Season,
): Promise<number> {
  const { data, error } = await db
    .from("sync_runs")
    .insert({ job, competition, season })
    .select("id")
    .single();
  if (error) throw new Error(`Could not start sync log: ${error.message}`);
  if (typeof data?.id !== "number") throw new Error("Sync log did not return an id");
  return data.id;
}

/** Mark a run as succeeded or failed, with what it used. */
export async function finishRun(db: SupabaseClient, id: number, outcome: RunOutcome): Promise<void> {
  const { error } = await db
    .from("sync_runs")
    .update({
      status: outcome.error === undefined ? "succeeded" : "failed",
      finished_at: new Date().toISOString(),
      requests_used: outcome.requestsUsed,
      quota_remaining: outcome.quotaRemaining,
      rows_saved: outcome.rowsSaved ?? null,
      error: outcome.error?.slice(0, 500) ?? null,
    })
    .eq("id", id);
  if (error) throw new Error(`Could not finish sync log: ${error.message}`);
}
