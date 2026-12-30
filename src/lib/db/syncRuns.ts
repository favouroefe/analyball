// Record sync runs in public.sync_runs. Needs the SECRET-key client (the table is private).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season } from "../providers/types.ts";
import { isRecord } from "../providers/apiFootball/guards.ts";

/** Must match the sync_runs_job_check constraint (latest: migration 6). */
export type SyncJob = "standings" | "players" | "fixtures" | "match-players";

export interface RunOutcome {
  requestsUsed: number;
  quotaRemaining: number | null;
  rowsSaved?: number;
  /** Warnings worth keeping (stored in sync_runs.notes). */
  notes?: string[];
  /** Halted on purpose before finishing (quota reserve, page limit). Resumable. */
  stopped?: boolean;
  /** Set only for a failed run. Keep it short; it must never contain secrets. */
  error?: string;
}

/** The parts of a previous run that decide where the next one starts. */
export interface PreviousRun {
  status: string;
  /** Units (e.g. teams) finished, counted from 1 in a fixed order. */
  progressDone: number | null;
  progressTotal: number | null;
}

/**
 * Which unit (counted from 1) a sync should start from, given the latest previous run
 * and how many units this pass has.
 * - No previous run, or it succeeded: start a fresh pass at 1.
 * - Its total differs from ours: its progress counted something else (e.g. pages, or a
 *   different number of teams), so it can't be trusted: start fresh.
 * - It stopped, failed or was killed (still 'running'): continue after its last finished unit.
 * - It finished every unit but never got marked succeeded: that pass is complete: start fresh.
 */
export function resumeFrom(previous: PreviousRun | null, total: number): number {
  if (previous === null || previous.status === "succeeded") return 1;
  if (previous.progressTotal !== null && previous.progressTotal !== total) return 1;
  const done = previous.progressDone ?? 0;
  return done >= total ? 1 : done + 1;
}

/** The latest run of this job, or null if there has never been one. */
export async function findPreviousRun(
  db: SupabaseClient,
  job: SyncJob,
  competition: CompetitionKey,
  season: Season,
): Promise<PreviousRun | null> {
  const { data, error } = await db
    .from("sync_runs")
    .select("status, progress_done, progress_total")
    .eq("job", job)
    .eq("competition", competition)
    .eq("season", season)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not read the sync log: ${error.message}`);
  if (data === null) return null;
  if (!isRecord(data) || typeof data.status !== "string") throw new Error("Sync log returned an unexpected row");
  const asNumber = (value: unknown) => (typeof value === "number" ? value : null);
  return { status: data.status, progressDone: asNumber(data.progress_done), progressTotal: asNumber(data.progress_total) };
}

/**
 * Insert a 'running' row and return its id.
 * `progressDone` carries progress over from the run being resumed, so that progress
 * isn't lost if this run dies before finishing a unit of its own.
 */
export async function startRun(
  db: SupabaseClient,
  job: SyncJob,
  competition: CompetitionKey,
  season: Season,
  progress: { done: number; total: number } | null = null,
): Promise<number> {
  const { data, error } = await db
    .from("sync_runs")
    .insert({ job, competition, season, progress_done: progress?.done ?? null, progress_total: progress?.total ?? null })
    .select("id")
    .single();
  if (error) throw new Error(`Could not start sync log: ${error.message}`);
  if (typeof data?.id !== "number") throw new Error("Sync log did not return an id");
  return data.id;
}

/**
 * Record that a unit (e.g. a team) is finished. Call this only AFTER its rows are saved:
 * a crash in between means the unit is fetched again next time (harmless, thanks to
 * upserts), never that it's skipped.
 */
export async function markProgress(
  db: SupabaseClient,
  id: number,
  progress: { done: number; total: number; rowsSaved: number; requestsUsed: number; quotaRemaining: number | null },
): Promise<void> {
  const { error } = await db
    .from("sync_runs")
    .update({
      progress_done: progress.done,
      progress_total: progress.total,
      rows_saved: progress.rowsSaved,
      requests_used: progress.requestsUsed,
      quota_remaining: progress.quotaRemaining,
    })
    .eq("id", id);
  if (error) throw new Error(`Could not record progress: ${error.message}`);
}

/** Mark a run as succeeded, stopped or failed, with what it used. */
export async function finishRun(db: SupabaseClient, id: number, outcome: RunOutcome): Promise<void> {
  const status = outcome.error !== undefined ? "failed" : outcome.stopped ? "stopped" : "succeeded";
  const { error } = await db
    .from("sync_runs")
    .update({
      status,
      finished_at: new Date().toISOString(),
      requests_used: outcome.requestsUsed,
      quota_remaining: outcome.quotaRemaining,
      rows_saved: outcome.rowsSaved ?? null,
      error: outcome.error?.slice(0, 500) ?? null,
      notes: outcome.notes?.length ? outcome.notes.join("\n").slice(0, 2000) : null,
    })
    .eq("id", id);
  if (error) throw new Error(`Could not finish sync log: ${error.message}`);
}
