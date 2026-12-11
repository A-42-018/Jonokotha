import Link from "next/link";
import { HelpIcon } from "@/components/help/HelpParts";
import LegalMeta from "@/components/LegalMeta";
import PlainSummary from "@/components/PlainSummary";
import { buttonClass } from "@/components/ui/Button";
import Toc from "@/components/ui/Toc";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("pnTitle");

export default async function Privacy() {
  const lang = await getLang();
  const t = dict[lang];
  const parts = [
    { id: "collect", title: t.pnCollectTitle, body: t.pnCollect },
    { id: "who", title: t.pnWhoTitle, body: t.pnWho },
    { id: "paper", title: t.pnPaperTitle, body: t.pnPaper },
    { id: "keep", title: t.pnKeepTitle, body: t.pnKeep },
    { id: "rights", title: t.pnRightsTitle, body: t.pnRights },
    { id: "children", title: t.pnChildrenTitle, body: t.pnChildren },
    { id: "changes", title: t.pnChangeTitle, body: t.pnChange },
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="jk-h1">{t.pnTitle}</h1>
        <span className="flex flex-wrap gap-2">
          <Link href="/trust" className={`${buttonClass({ variant: "secondary" })} !rounded-full`}>{t.fpTrPageTitle}</Link>
          <Link href="/settings" className={`${buttonClass({ variant: "secondary" })} !rounded-full`}>{t.b6PnSettings}</Link>
        </span>
      </div>
      <LegalMeta t={t} lang={lang} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
        <Toc label={t.b6Toc} items={[{ id: "plain", label: t.plainTitle }, { id: "summary", label: t.pnSummaryTitle }, ...parts.map((p) => ({ id: p.id, label: p.title }))]} />
        <div className="min-w-0 space-y-4">
          <div id="plain" className="scroll-mt-20"><PlainSummary t={t} page="privacy" /></div>
          <section id="summary" aria-labelledby="summary-h" className="jk-mint scroll-mt-20 rounded-2xl p-4 sm:p-5">
            <h2 id="summary-h" className="jk-h3 mb-2 flex items-center gap-2"><HelpIcon name="shield" className="size-5" />{t.pnSummaryTitle}</h2>
            <ul className="list-disc space-y-1 ps-5">{[t.pnS1, t.pnS2, t.pnS3, t.pnSPaper, t.pnS4, t.pnS5, t.pnS6].map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
          <h2 id="original" className="jk-h2 scroll-mt-20">{t.pnDetailTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {parts.map((p) => (
              <section key={p.id} id={p.id} aria-labelledby={`${p.id}-h`} className="jk-card scroll-mt-20 rounded-2xl p-4">
                <h3 id={`${p.id}-h`} className="jk-h3 mb-2">{p.title}</h3>
                <p>{p.body}</p>
                {p.id === "rights" && <Link href="/settings" className="inline-flex min-h-11 items-center text-civic underline">{t.stTitle}</Link>}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
