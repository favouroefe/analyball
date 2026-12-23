import type { ScorerRate } from "@/lib/analytics/standings";
import type { Player, Team } from "@/types/football";

interface ScorersPer90Props {
  ranked: ScorerRate[];
  excluded: Player[];
  minMinutes: number;
  teamsById: Map<string, Team>;
}

export function ScorersPer90({ ranked, excluded, minMinutes, teamsById }: ScorersPer90Props) {
  // Bars are scaled against the leader so the top rate fills the track.
  const best = ranked[0]?.goalsPer90 ?? 0;

  if (ranked.length === 0) {
    return <p className="text-sm text-muted">No player has reached {minMinutes} minutes yet.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col">
        {ranked.map(({ player, goalsPer90 }, index) => (
          <li key={player.id} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-3 gap-y-1.5 border-b border-line/60 py-3">
            <span className="font-display text-base font-semibold text-muted tabular-nums">{index + 1}</span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{player.name}</span>
              <span className="text-xs text-muted">
                {teamsById.get(player.teamId)?.name} · {player.goals} goals in {player.minutesPlayed.toLocaleString("en-GB")} min
              </span>
            </span>
            <span className="font-display text-2xl font-semibold tabular-nums">{goalsPer90.toFixed(2)}</span>
            <span aria-hidden="true" className="col-start-2 col-end-4 h-1 overflow-hidden rounded-full bg-stand">
              <span
                className={`block h-full rounded-full ${index === 0 ? "bg-floodlight" : "bg-muted/60"}`}
                style={{ width: `${best > 0 ? (goalsPer90 / best) * 100 : 0}%` }}
              />
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs leading-relaxed text-muted">
        Minimum {minMinutes} minutes, so short cameos don&apos;t top the list.
        {excluded.length > 0 && (
          <>
            {" "}Not ranked:{" "}
            {excluded.map((p) => `${p.name} (${p.goals} in ${p.minutesPlayed} min)`).join(", ")}.
          </>
        )}
      </p>
    </div>
  );
}
