"use client";
import Badge from "@/components/ui/Badge";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import type { Suggested, QueueTimer } from "@/lib/office-queue";
import { timerView } from "@/lib/office-queue";

/** Suggested priority from the WP 4 rules, as text plus a tone. A withheld level says so; it never shows a guess. */
export function PriorityCell({ s }: { s: Suggested | undefined }) {
  const t = useT();
  if (!s) return <span className="text-muted">{t.q15LevelNone}</span>;
  if (!s.level) return <span className="text-muted">{t.q15LevelWithheld}</span>;
  const tone = s.level === "urgent" ? "danger" : s.level === "high" ? "warning" : "neutral";
  return <Badge tone={tone}>{t[`q15Level_${s.level}` as const]}</Badge>;
}

/** Reply-time goal of one case. "No goal set" when none exists: a date is never made up. Staff only; never shown to citizens. */
export function TimerCell({ timer, now }: { timer: QueueTimer | undefined; now: number }) {
  const t = useT();
  const lang = useLang();
  const v = timerView(timer, now);
  if (v.kind === "none") return <span className="text-muted">{t.q15NoTarget}</span>;
  if (v.kind === "met") return <span className="text-muted">{t.q15Met}</span>;
  if (v.kind === "paused") return <span className="text-muted">{v.why === "waiting_citizen" ? t.q15PausedCitizen : v.why === "waiting_agency" ? t.q15PausedAgency : t.q15Paused}</span>;
  if (v.hours === null) return <span className="text-muted">{t.q15NoTarget}</span>;
  const late = v.kind === "overdue";
  const span = v.hours >= 48
    ? fillNum(late ? t.q15OverdueD : t.q15DueD, { n: Math.floor(v.hours / 24) }, lang)
    : fillNum(late ? t.q15Overdue : t.q15Due, { n: v.hours }, lang);
  const kind = v.due ? t[`q15Kind_${v.due}` as const] : "";
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge tone={late ? "danger" : v.kind === "due_soon" ? "warning" : "neutral"}>{v.kind === "due_soon" ? t.q15DueSoon : span}</Badge>
      {v.kind === "due_soon" && <span className="text-xs">{span}</span>}
      {kind && <span className="text-xs text-muted">{kind}</span>}
    </span>
  );
}
