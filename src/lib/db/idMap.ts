import { isRecord } from "../providers/apiFootball/guards.ts";

/**
 * Turn rows like { id: 7, api_football_id: 42 } (returned by an upsert or select)
 * into a map of provider id → our database id.
 */
export function readIdMap(data: unknown, what: string): Map<number, number> {
  if (!Array.isArray(data)) throw new Error(`Reading ${what} ids returned no rows`);
  const ids = new Map<number, number>();
  for (const row of data) {
    if (!isRecord(row) || typeof row.id !== "number" || typeof row.api_football_id !== "number") {
      throw new Error(`Reading ${what} ids returned a row without id/api_football_id`);
    }
    ids.set(row.api_football_id, row.id);
  }
  return ids;
}
