import type { DataSource } from "@/types/football";

interface SampleDataNoticeProps {
  source: DataSource;
}

/** Shown whenever sample data is on screen, so it can never be mistaken for real statistics. */
export function SampleDataNotice({ source }: SampleDataNoticeProps) {
  if (source.kind !== "sample") return null;

  return (
    <div role="note" className="border-b border-floodlight/30 bg-floodlight/10">
      <p className="mx-auto max-w-6xl px-4 py-2 text-sm text-chalk sm:px-6">
        <strong className="font-semibold text-floodlight">Sample data.</strong> {source.label}: every club,
        player and number here is made up for development. Real data arrives with the API integration.
      </p>
    </div>
  );
}
