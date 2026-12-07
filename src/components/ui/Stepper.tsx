import { cx } from "./cx";

/**
 * Progress through a multi-step flow (e.g. the report wizard): numbered circles joined by a line, each name under its circle.
 * `current` is 0-based. `label` names the list; `stepOf` is the already-formatted "Step 2 of 5" text, read out before the list.
 */
export default function Stepper({ steps, current, label, stepOf }: { steps: string[]; current: number; label: string; stepOf: string }) {
  return (
    <nav aria-label={label} className="jk-stepper">
      <p className="sr-only">{stepOf}: {steps[current]}</p>
      <ol className="flex items-start">
        {steps.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={s} aria-current={active ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
              {i < steps.length - 1 && (
                <span aria-hidden className={cx("absolute top-4 h-0.5 -translate-y-1/2 rounded start-[calc(50%+1.25rem)] end-[calc(-50%+1.25rem)]", done ? "bg-leaf-strong" : "bg-line")} />
              )}
              <span className={cx(
                "jk-step-dot relative inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold",
                done && "border-leaf-strong bg-leaf-strong text-white",
                active && "border-civic bg-civic text-white ring-4 ring-civic/15",
                !done && !active && "border-line bg-white text-muted",
              )}>
                {done
                  ? <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                  : <span aria-hidden>{i + 1}</span>}
                <span className="sr-only">{s}{done ? " ✓" : ""}</span>
              </span>
              <span aria-hidden className={cx("max-w-full truncate text-xs sm:text-sm", active ? "font-semibold text-foreground" : "text-muted")}>{s}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
