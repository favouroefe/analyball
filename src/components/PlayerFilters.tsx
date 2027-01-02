import Form from "next/form";
import Link from "next/link";
import { MINUTES_OPTIONS, POSITION_OPTIONS, SORT_OPTIONS, type Filters } from "@/lib/analytics/discovery";

interface PlayerFiltersProps {
  filters: Filters;
  /** Clubs to pick from, sorted by name. */
  teams: { id: string; name: string }[];
}

const field = "flex flex-col gap-1 text-xs uppercase tracking-wider text-muted";
const control =
  "h-10 rounded-sm border border-line bg-stand px-3 text-sm normal-case tracking-normal text-chalk focus-visible:outline-2 focus-visible:outline-floodlight";

/** GET form: filters live in the URL, so a filtered list can be bookmarked or shared. */
export function PlayerFilters({ filters, teams }: PlayerFiltersProps) {
  return (
    <Form action="/players" className="flex flex-wrap items-end gap-3" aria-label="Filter players">
      <label className={`${field} min-w-48 flex-1`}>
        Search
        <input name="q" type="search" defaultValue={filters.query} placeholder="Player name" maxLength={50} className={control} />
      </label>
      <label className={field}>
        Position
        <select name="position" defaultValue={filters.position ?? ""} className={control}>
          <option value="">All</option>
          {POSITION_OPTIONS.map((p) => (
            <option key={p} value={p}>{p}s</option>
          ))}
        </select>
      </label>
      <label className={field}>
        Club
        <select name="team" defaultValue={filters.teamId ?? ""} className={control}>
          <option value="">All</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </label>
      <label className={field}>
        Minutes
        <select name="min" defaultValue={String(filters.minMinutes)} className={control}>
          {MINUTES_OPTIONS.map((m) => (
            <option key={m} value={m}>{m === 0 ? "Any" : `${m}+`}</option>
          ))}
        </select>
      </label>
      <label className={field}>
        Sort by
        <select name="sort" defaultValue={filters.sort} className={control}>
          {Object.entries(SORT_OPTIONS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="h-10 rounded-sm bg-floodlight px-4 font-display text-sm font-bold uppercase tracking-wider text-floodlight-ink hover:brightness-110">
        Apply
      </button>
      <Link href="/players" className="flex h-10 items-center px-2 text-sm text-muted hover:text-chalk">
        Clear
      </Link>
    </Form>
  );
}
