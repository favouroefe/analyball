import type { MatchOutcome } from "@/types/football";

const outcomeStyles: Record<MatchOutcome, { word: string; className: string }> = {
  W: { word: "won", className: "bg-win text-night" },
  D: { word: "drew", className: "bg-draw text-night" },
  L: { word: "lost", className: "bg-loss text-night" },
};

interface FormGuideProps {
  form: MatchOutcome[];
}

/** Last results, oldest to newest. Uses letters as well as colour so it works for colour-blind users. */
export function FormGuide({ form }: FormGuideProps) {
  const spoken = form.map((outcome) => outcomeStyles[outcome].word).join(", ");

  return (
    <span className="inline-flex gap-1">
      <span className="sr-only">Last {form.length}, oldest first: {spoken}</span>
      {form.map((outcome, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={`flex size-5 items-center justify-center rounded-sm font-display text-xs font-bold ${outcomeStyles[outcome].className}`}
        >
          {outcome}
        </span>
      ))}
    </span>
  );
}
