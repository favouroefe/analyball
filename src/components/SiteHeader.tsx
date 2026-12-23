import Link from "next/link";

const sections = [
  { label: "Overview", available: true },
  { label: "Players", available: false },
  { label: "Teams", available: false },
  { label: "Rankings", available: false },
];

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-pitch">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-4 sm:px-6">
        <Link href="/" className="font-display text-2xl font-bold uppercase tracking-wide text-chalk no-underline">
          Analy<span className="text-floodlight">ball</span>
        </Link>

        <nav aria-label="Main">
          <ul className="flex flex-wrap items-center gap-1 text-sm font-medium">
            {sections.map((section) =>
              section.available ? (
                <li key={section.label}>
                  <Link
                    href="/"
                    aria-current="page"
                    className="block rounded px-3 py-2 text-chalk underline decoration-floodlight decoration-2 underline-offset-8"
                  >
                    {section.label}
                  </Link>
                </li>
              ) : (
                // Pages that don't exist yet aren't links: no dead ends.
                <li key={section.label} className="flex items-center gap-1.5 px-3 py-2 text-muted">
                  {section.label}
                  <span className="rounded-sm bg-stand px-1.5 py-0.5 text-[0.65rem] uppercase tracking-wider">
                    Soon
                  </span>
                </li>
              ),
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
