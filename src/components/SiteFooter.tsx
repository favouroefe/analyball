const REPO = "https://github.com/favouroefe/analyball";

/** Data credit, independence notice and a contact route on every page. */
export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-pitch/40">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:px-6">
        <p>
          Data: <a href="https://www.api-football.com" className="underline hover:text-chalk">API-Football</a>. Analyball is a
          free, non-commercial student project and is not affiliated with, sponsored by or endorsed by the Premier League or
          any club.
        </p>
        <p>
          Statistics are provided as is and may contain errors. Ratings and impact scores are Analyball&apos;s own
          calculations. Corrections or removal requests:{" "}
          <a href={`${REPO}/issues`} className="underline hover:text-chalk">open an issue on GitHub</a>.
        </p>
      </div>
    </footer>
  );
}
