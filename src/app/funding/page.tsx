import type { Metadata } from "next";
import Card from "@/components/ui/Card";
import { FUNDING, safeHttps, type FundingType } from "@/lib/funding";
import { dict, fmtDay, getLang, type Dict } from "@/lib/i18n";
import { SUPPORT_EMAIL } from "@/lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].whfTitle };
}

const TYPE_KEY: Record<FundingType, keyof Dict> = { grant: "whfTypeGrant", contract: "whfTypeContract", donation: "whfTypeDonation", own: "whfTypeOwn", other: "whfTypeOther" };
const link = "inline-flex min-h-11 items-center text-civic underline";
const pending = (text: string) => <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-muted">{text}</p>;

/**
 * Who funds us (improvement plan row 12): the neutrality rules, how Jonokotha is paid for, and the list of
 * funders. The facts live in src/lib/funding.ts and are filled in by the team; until then each block says "not published yet"
 * instead of printing a placeholder or a guess.
 */
export default async function Funding() {
  const lang = await getLang();
  const t = dict[lang];
  const f = FUNDING;
  const accounts = safeHttps(f.accountsUrl);
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.whfTitle}</h1>
      <p className="text-muted">{t.whfLead}</p>
      {f.updated && <p className="text-sm text-muted">{t.whfUpdated}: {fmtDay(f.updated, lang)}</p>}

      <Card tone="info" title={t.whfRulesTitle}>
        <ul className="list-disc space-y-1 ps-5">{[t.whfRule1, t.whfRule2, t.whfRule3, t.whfRule4, t.whfRule5].map((x) => <li key={x}>{x}</li>)}</ul>
      </Card>

      <Card title={t.whfModelTitle}><p>{t.whfModel}</p></Card>

      <Card title={t.whfFundersTitle}>
        {f.sources.length === 0 ? pending(t.whfNone) : (
          // On a phone each source stacks into labelled lines, so no column (the conditions above all) hides off screen.
          <table className="w-full text-start text-[0.9375rem]">
            <thead className="max-sm:sr-only">
              <tr className="border-b border-slate-200 text-start">
                {[t.whfColSource, t.whfColType, t.whfColAmount, t.whfColPeriod, t.whfColTerms].map((h) => <th key={h} scope="col" className="py-2 pe-3 text-start font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {f.sources.map((s) => {
                const url = safeHttps(s.url);
                const cells: [string, React.ReactNode][] = [
                  [t.whfColType, t[TYPE_KEY[s.type]] as string],
                  [t.whfColAmount, s.amount ?? <span className="text-muted">{t.whfAmountNone}</span>],
                  [t.whfColPeriod, s.period[lang]],
                  [t.whfColTerms, s.conditions[lang]],
                ];
                return (
                  <tr key={s.name.en} className="border-b border-slate-100 align-top max-sm:block max-sm:py-2">
                    <th scope="row" className="py-2 pe-3 text-start font-medium max-sm:block max-sm:pt-0">{url ? <a href={url} className="text-civic underline" rel="noopener noreferrer">{s.name[lang]}</a> : s.name[lang]}</th>
                    {cells.map(([label, value]) => (
                      <td key={label} className="py-2 pe-3 max-sm:flex max-sm:justify-between max-sm:gap-4 max-sm:py-1 max-sm:pe-0">
                        <span aria-hidden className="text-muted sm:hidden">{label}</span>
                        <span className="max-sm:text-end">{value}</span>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <Card title={t.whfOrgTitle}>
        {!f.org ? pending(t.whfOrgPending) : (
          <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">
            <dt className="font-medium">{t.whfOrgName}</dt><dd>{f.org.name[lang]}</dd>
            <dt className="font-medium">{t.whfOrgReg}</dt><dd>{f.org.registration[lang]}</dd>
            <dt className="font-medium">{t.whfOrgAddress}</dt><dd>{f.org.address[lang]}</dd>
          </dl>
        )}
      </Card>

      <Card title={t.whfReportTitle}>
        {accounts ? <a href={accounts} className={link} rel="noopener noreferrer">{t.whfReportLink}</a> : pending(t.whfReportPending)}
      </Card>

      {SUPPORT_EMAIL && <p>{t.whfContact} <a className="text-civic underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>}
    </div>
  );
}
