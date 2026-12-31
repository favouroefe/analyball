import Link from "next/link";

export type SectionKey = "overview" | "players" | "teams" | "rankings";

const sections: { key: SectionKey; label: string; href: string | null }[] = [
  { key: "overview", label: "Overview", href: "/" },
  { key: "players", label: "Players", href: "/players" },
  { key: "teams", label: "Teams", href: "/teams" },
  { key: "rankings", label: "Rankings", href: "/rankings" },
];

export function SiteHeader({ current }: { current?: SectionKey }) {
  return (
    <header className="border-b border-line bg-pitch">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-4 sm:px-6">
        <Link href="/" className="font-display text-2xl font-bold uppercase tracking-wide text-chalk no-underline">
          Analy<span className="text-floodlight">ball</span>
        </Link>

        <nav aria-label="Main">
          <ul className="flex flex-wrap items-center gap-1 text-sm font-medium">
            {sections.map((section) =>
              section.href !== null ? (
                <li key={section.key}>
                  <Link
                    href={section.href}
                    aria-current={section.key === current ? "page" : undefined}
                    className={`block rounded px-3 py-2 ${
                      section.key === current
                        ? "text-chalk underline decoration-floodlight decoration-2 underline-offset-8"
                        : "text-muted no-underline hover:text-chalk"
                    }`}
                  >
                    {section.label}
                  </Link>
                </li>
              ) : (
                // Pages that don't exist yet aren't links: no dead ends.
                <li key={section.key} className="flex items-center gap-1.5 px-3 py-2 text-muted">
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
