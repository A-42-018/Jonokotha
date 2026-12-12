import Link from "next/link";
import { redirect } from "next/navigation";
import { dict, getLang } from "@/lib/i18n";
import { HOME, resolveLanding } from "@/lib/landing";
import { currentWho } from "@/lib/landing-server";
import { loginUrl } from "@/lib/guard";

export const metadata = { robots: { index: false } };

/** "Continue as": shown only to an account that holds more than one working role. The choices come from the database, never from the request. */
export default async function Continue({ searchParams }: PageProps<"/auth/continue">) {
  const t = dict[await getLang()] as unknown as Record<string, string>;
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : null;
  const who = await currentWho();
  if (!who) redirect(loginUrl("/auth/continue"));
  const landing = resolveLanding(who, next);
  if (landing.kind === "go") redirect(landing.to);
  const q = (as: string) => `/auth/landing?as=${as}${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  const card = "jk-card flex min-h-11 flex-col gap-0.5 p-4 hover:bg-white focus-visible:outline-2 focus-visible:outline-civic";
  return (
    <section aria-labelledby="rc-h" className="mx-auto max-w-lg space-y-4 lg:pt-4">
      <h1 id="rc-h" className="jk-h1 text-brand-deep">{t.rcxTitle}</h1>
      <p className="text-muted">{t.rcxLead}</p>
      <ul className="space-y-3">
        {landing.options.map((o) => (
          <li key={o.role}>
            <Link href={q(o.role)} className={card}>
              <span className="font-semibold text-brand-deep">{t[`rcxRole_${o.role}`]}</span>
              <span className="text-sm text-muted">{t[`rcxHint_${o.role}`]}</span>
            </Link>
          </li>
        ))}
        <li>
          <Link href={HOME.citizen} className={card}>
            <span className="font-semibold text-brand-deep">{t.rcxCitizen}</span>
            <span className="text-sm text-muted">{t.rcxCitizenHint}</span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
