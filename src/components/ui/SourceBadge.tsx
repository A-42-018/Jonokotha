"use client";
import Badge from "@/components/ui/Badge";
import { useT } from "@/components/ui/useT";
import { freshness } from "@/lib/freshness";
import { safeHref } from "@/lib/safe";

/** Where a fact comes from and how old the check is: a link to the source, the check date, and one word (recent, old, no date). Sample data says so. */
export default function SourceBadge({ name, url, checkedAt, sample }: { name: string; url?: string | null; checkedAt?: string | null; sample?: boolean }) {
  const t = useT();
  const f = freshness(checkedAt);
  const href = safeHref(url ?? undefined);
  const tone = f.state === "fresh" ? "success" : f.state === "old" ? "warning" : "neutral";
  const word = f.state === "fresh" ? t.fbFresh : f.state === "old" ? t.fbOld : t.fbUnknown;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>{t.fbSource}: {href ? <a href={href} className="underline" target="_blank" rel="noreferrer">{name}</a> : name}</span>
      {f.date && <span>{t.fbChecked.replace("{date}", f.date)}</span>}
      <Badge tone={tone} icon={f.state === "fresh" ? "✓" : f.state === "old" ? "!" : "?"}>{word}</Badge>
      {sample && <Badge tone="neutral">{t.fbSample}</Badge>}
    </span>
  );
}
