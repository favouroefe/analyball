// Small runtime checks for validating API-Football JSON.
// TypeScript types vanish at runtime, so data from outside the app must be
// checked with real code before we trust its shape.

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Short description of an unexpected value, for error messages. Never prints whole objects. */
export function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  if (typeof value === "string") return `the string "${value.slice(0, 20)}"`;
  return typeof value;
}
