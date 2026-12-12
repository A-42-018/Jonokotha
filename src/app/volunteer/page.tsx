import Link from "next/link";
import { notFound } from "next/navigation";
import { VolunteerHub } from "@/components/r2/Assisted";
import { buttonClass } from "@/components/ui/Button";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { R2 } from "@/lib/flags-r2";
import { fillNum } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("r2AsTitle");

export const dynamic = "force-dynamic";

/** Assisted reporting for volunteers and kiosks (F8.3, Release 2). */
export default async function Volunteer({ searchParams }: PageProps<"/volunteer">) {
  if (!R2.assisted) notFound();
  const lang = await getLang();
  const t = dict[lang];
  const sp = await searchParams;
  let signedIn = false;
  try { signedIn = !!(await currentUser()).user; } catch { /* signed out */ }
  const steps = [
    { title: t.b5AsOne, body: t.b5AsOneBody, tint: "jk-chip-done" },
    { title: t.b5AsTwo, body: t.b5AsTwoBody, tint: "jk-chip-progress" },
    { title: t.b5AsThree, body: t.b5AsThreeBody, tint: "jk-chip-new" },
  ];
  return (
    <div className="space-y-4">
      <div className="jk-mint flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div className="min-w-0 flex-1 basis-72 space-y-1">
          <h1 className="jk-h1">{t.r2AsTitle}</h1>
          <p>{t.r2AsLead}</p>
        </div>
        <Link href="/volunteer/consent" className={`${buttonClass()} w-full !rounded-full sm:w-auto`}>{t.r2AsPaper}</Link>
      </div>
      {sp.idle === "1" && <p role="status" className="jk-amber-soft jk-solid rounded-2xl px-4 py-3">{t.r2AsKioskIdle}</p>}
      <section aria-labelledby="vol-steps">
        <h2 id="vol-steps" className="sr-only">{t.b5AsSteps}</h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="jk-card space-y-2 rounded-2xl p-4">
              <span className={`jk-chip inline-block rounded-full px-3 py-1 text-sm font-semibold ${s.tint}`}>{fillNum(t.b5AsStep, { n: i + 1 }, lang)}</span>
              <h3 className="jk-h3">{s.title}</h3>
              <p className="text-sm text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>
      <VolunteerHub constituency={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} signedIn={signedIn} />
    </div>
  );
}
