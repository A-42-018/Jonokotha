import Link from "next/link";
import type { DisasterMode } from "@/lib/disaster";
import { fmtDay } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";

/** P5-7: what a resident of a flooded or storm-hit area sees first. The safety lines are fixed text; the note is the office's own. */
export default function DisasterBanner({ t, lang, mode }: { t: Dict; lang: Lang; mode: DisasterMode }) {
  const flood = mode.kind === "flood";
  const steps = flood ? [t.dmFlood1, t.dmFlood2, t.dmFlood3] : [t.dmCyclone1, t.dmCyclone2, t.dmCyclone3];
  return (
    <section aria-labelledby="dm-h" className="space-y-3 rounded-2xl border-2 border-danger bg-white p-4">
      <h2 id="dm-h" className="text-xl font-semibold text-danger">{flood ? t.dmBannerFlood : t.dmBannerCyclone}</h2>
      {mode.note && <p className="whitespace-pre-line font-medium">{mode.note}</p>}
      <ul className="list-disc space-y-1 ps-5">{steps.map((s) => <li key={s}>{s}</li>)}</ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href="tel:999" className="inline-flex min-h-11 items-center rounded-full bg-danger px-5 font-semibold text-white">{t.dmCall}</a>
        <Link href="/report" className="inline-flex min-h-11 items-center text-civic underline">{t.dmReport}</Link>
      </div>
      <p className="text-sm text-muted">{t.dmUntil.replace("{date}", fmtDay(mode.ends_at, lang))}</p>
    </section>
  );
}
