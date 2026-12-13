import ChallengeForm from "@/components/ChallengeForm";
import LegalMeta from "@/components/LegalMeta";
import { dict, getLang } from "@/lib/i18n";
import { SUPPORT_EMAIL } from "@/lib/legal";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("chTitle");

export default async function Challenge({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const lang = await getLang();
  const t = dict[lang];
  const ref = ((await searchParams).ref ?? "").slice(0, 41);
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.chTitle}</h1>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="min-w-0">
          <ChallengeForm supportEmail={SUPPORT_EMAIL} defaultRef={ref} />
        </div>
        <aside className="space-y-4">
          <section aria-labelledby="ch-how" className="jk-card rounded-2xl p-4">
            <h2 id="ch-how" className="jk-h3">{t.b5ChHow}</h2>
            <ol className="mt-2 list-decimal space-y-2 ps-5 text-sm">
              <li>{t.b5ChStep1}</li>
              <li>{t.b5ChStep2}</li>
              <li>{t.b5ChStep3}</li>
            </ol>
          </section>
          <div className="jk-sand rounded-2xl p-4">
            <LegalMeta t={t} lang={lang} />
          </div>
        </aside>
      </div>
    </div>
  );
}
