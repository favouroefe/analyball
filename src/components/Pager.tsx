import Link from "next/link";
import type { ReactNode } from "react";
import { pageNumbers } from "@/lib/analytics/discovery";

interface PagerProps {
  page: number;
  pageCount: number;
  /** Builds the link for a page, keeping the current filters. */
  hrefFor: (page: number) => string;
}

const tile =
  "grid h-10 min-w-10 place-items-center rounded-sm px-2 font-display text-base font-bold tabular-nums transition-colors";

/** Scoreboard-style page links. Plain links: they work without JavaScript and every page has its own URL. */
export function Pager({ page, pageCount, hrefFor }: PagerProps) {
  if (pageCount <= 1) return null;
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
      <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-muted">
        Page <span className="text-chalk">{pad(page)}</span> / {pad(pageCount)}
      </p>
      <ul className="flex flex-wrap items-center gap-1.5">
        <li>
          <Step href={page > 1 ? hrefFor(page - 1) : null} label="Previous page">
            ←
          </Step>
        </li>
        {pageNumbers(page, pageCount).map((n, i) =>
          n === "gap" ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
              ···
            </li>
          ) : (
            <li key={n}>
              {n === page ? (
                <span aria-current="page" className={`${tile} bg-floodlight text-floodlight-ink`}>
                  {n}
                </span>
              ) : (
                <Link
                  href={hrefFor(n)}
                  aria-label={`Page ${n}`}
                  className={`${tile} border border-line text-chalk hover:border-floodlight hover:text-floodlight`}
                >
                  {n}
                </Link>
              )}
            </li>
          ),
        )}
        <li>
          <Step href={page < pageCount ? hrefFor(page + 1) : null} label="Next page">
            →
          </Step>
        </li>
      </ul>
    </nav>
  );
}

function Step({ href, label, children }: { href: string | null; label: string; children: ReactNode }) {
  if (!href) {
    return (
      <span aria-hidden="true" className={`${tile} border border-line/50 text-muted/40`}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={label} className={`${tile} border border-line text-chalk hover:border-floodlight hover:text-floodlight`}>
      {children}
    </Link>
  );
}
