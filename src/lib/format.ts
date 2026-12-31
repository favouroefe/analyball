// Display formatting shared by components. Null always shows as an en dash ("unknown"), never 0.

export const NO_VALUE = "–";

export function formatNumber(value: number | null, digits = 0): string {
  return value === null ? NO_VALUE : value.toFixed(digits);
}

/** 0.854 → "85%" */
export function formatPercent(fraction: number | null): string {
  return fraction === null ? NO_VALUE : `${Math.round(fraction * 100)}%`;
}

/** "2024-08-17T14:00:00+00:00" → "17 Aug 2024" */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Age in whole years on a given day; null if the birth date is unknown. */
export function ageOn(birthDate: string | null, onIso: string): number | null {
  if (birthDate === null) return null;
  const born = new Date(`${birthDate}T00:00:00Z`);
  const on = new Date(onIso);
  let age = on.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    on.getUTCMonth() < born.getUTCMonth() || (on.getUTCMonth() === born.getUTCMonth() && on.getUTCDate() < born.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}
