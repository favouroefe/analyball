interface StatBlockProps {
  label: string;
  /** Already formatted for display, e.g. "2.80" or "18%". */
  value: string;
  detail?: string;
}

/** One headline number with its label. Reused anywhere we show a single statistic. */
export function StatBlock({ label, value, detail }: StatBlockProps) {
  return (
    <div className="flex flex-col gap-1 py-4 pr-6">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-display text-4xl font-semibold leading-none tabular-nums">{value}</dd>
      {detail && <dd className="text-xs text-muted">{detail}</dd>}
    </div>
  );
}
