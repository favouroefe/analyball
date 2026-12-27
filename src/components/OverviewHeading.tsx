interface OverviewHeadingProps {
  title: string;
  /** e.g. "After matchweek 38" */
  progress: string;
  /** ISO date string. */
  updatedAt: string;
  /** Where the numbers came from, e.g. "API-Football". Omitted for sample data. */
  attribution?: string;
}

/** The page title with how far the season has gone, when it was updated and where the data came from. */
export function OverviewHeading({ title, progress, updatedAt, attribution }: OverviewHeadingProps) {
  return (
    <>
      <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">{title}</h1>
      <p className="mt-2 text-muted">
        {progress} · updated{" "}
        <time dateTime={updatedAt}>
          {new Date(updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
        </time>
        {attribution && <> · data: {attribution}</>}
      </p>
    </>
  );
}
