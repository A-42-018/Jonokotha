import Link from "next/link";
import { HelpIcon } from "@/components/help/HelpParts";
import { buttonClass } from "@/components/ui/Button";
import { dict, getLang } from "@/lib/i18n";
import { PUBLIC_METRICS } from "@/lib/metrics";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("mxTitle");

export default async function Metrics() {
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72 space-y-1">
          <h1 className="jk-h1">{t.mxTitle}</h1>
          <p className="text-muted">{t.mxLead}</p>
        </div>
        <Link href="/transparency" className={`${buttonClass({ variant: "secondary" })} !rounded-full`}>{t.b5MxToTransparency}</Link>
      </div>
      <section aria-labelledby="mx-rules" className="jk-mint rounded-2xl px-4 py-3">
        <h2 id="mx-rules" className="flex items-center gap-2 font-semibold"><HelpIcon name="shield" className="size-5" />{t.b5MxRules}</h2>
        <ul className="mt-1 list-disc space-y-1 ps-5 text-sm"><li>{t.mxNoRank}</li><li>{t.mxSmall}</li><li>{t.mxSample}</li></ul>
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        {PUBLIC_METRICS.map((m) => (
          // The id is the target of the "how is this counted" links next to each number.
          <section key={m.id} id={m.id} aria-labelledby={`${m.id}-h`} className="jk-card flex scroll-mt-20 flex-col gap-2 rounded-2xl p-4 target:ring-2 target:ring-civic">
            <h2 id={`${m.id}-h`} className="jk-h3">{t[`mx_${m.id}` as const]}</h2>
            <dl><dt className="sr-only">{t.mxHow}</dt><dd>{t[`mx_${m.id}_def` as const]}</dd></dl>
            {/* A list of its own: a definition list may wrap each pair in one div, not in two. */}
            <dl className="jk-sand mt-auto space-y-1 rounded-xl p-3 text-sm">
              <div><dt className="inline font-semibold">{t.mxWindowLabel}: </dt><dd className="inline">{t[m.window]}</dd></div>
              <div><dt className="inline font-semibold">{t.mxLimitLabel}: </dt><dd className="inline">{t[`mx_${m.id}_limit` as const]}</dd></div>
            </dl>
          </section>
        ))}
      </div>
      <Link href="/mp" className="inline-flex min-h-11 items-center text-civic underline">{t.mxBackFind}</Link>
    </div>
  );
}
