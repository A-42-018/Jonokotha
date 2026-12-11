import Link from "next/link";
import DemoLogin from "@/components/DemoLogin";
import { HelpIcon } from "@/components/help/HelpParts";
import LoginForm from "@/components/LoginForm";
import SocialLogin from "@/components/SocialLogin";
import SessionExpired from "@/components/ui/SessionExpired";
import State from "@/components/ui/State";
import { demoEnabled } from "@/lib/demo";
import { safeNext } from "@/lib/guard";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("loginTitle");

/** Sign-in: one card. On wide screens a green welcome panel (illustration and what the account is for) sits beside the form; on phones only the form. */
export default async function Login({ searchParams }: PageProps<"/login">) {
  const lang = await getLang();
  const t = dict[lang];
  const sp = await searchParams;
  const next = safeNext(sp.next);
  // Someone sent here from an office or admin page gets one narrow card that says so, and a way back for everyone else.
  const admin = next === "/admin" || next.startsWith("/admin/");
  const staff = admin || next === "/office" || next.startsWith("/office/");
  return (
    <div className={staff ? "mx-auto max-w-lg lg:pt-4" : "mx-auto max-w-5xl lg:pt-4"}>
      <div className={staff ? "jk-card overflow-hidden" : "jk-card overflow-hidden lg:grid lg:grid-cols-2 lg:gap-2 lg:p-3"}>
        {!staff && <aside className="jk-lg-panel hidden flex-col justify-center rounded-2xl bg-brand-deep p-6 text-white lg:flex xl:p-8">
          <picture>
            <source type="image/avif" srcSet="/illustrations/home/hero-neighbours-800.avif 800w, /illustrations/home/hero-neighbours-1200.avif 1200w" sizes="(min-width: 64rem) 30rem, 0px" />
            <img src="/illustrations/home/hero-neighbours-800.webp" srcSet="/illustrations/home/hero-neighbours-800.webp 800w, /illustrations/home/hero-neighbours-1200.webp 1200w" sizes="(min-width: 64rem) 30rem, 0px" alt="" width={800} height={588} loading="lazy" decoding="async" className="w-full rounded-xl" />
          </picture>
          <h2 className="mt-6 font-heading text-2xl font-bold leading-snug xl:text-[1.75rem]">{t.lgWelcome}</h2>
          <ul className="mt-4 space-y-2.5 text-[1.0625rem]">
            {[t.lgPoint1, t.lgPoint2, t.lgPoint3].map((p) => (
              <li key={p} className="flex gap-3">
                <svg aria-hidden viewBox="0 0 20 20" className="mt-1 size-5 shrink-0 text-[#9be0bf]" fill="currentColor"><path d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.7-9.3-4.2 4.2a1 1 0 0 1-1.4 0l-2-2a1 1 0 1 1 1.4-1.4l1.3 1.3 3.5-3.5a1 1 0 1 1 1.4 1.4Z" /></svg>
                {p}
              </li>
            ))}
          </ul>
        </aside>}
        <div className="flex flex-col p-5 sm:p-8 lg:px-10 lg:py-8">
          {staff && (
            <div className="jk-amber-soft jk-solid mb-5 rounded-2xl px-4 py-3">
              <p className="flex items-center gap-2 font-semibold"><HelpIcon name="lock" className="size-5" />{admin ? t.b7AdminOnly : t.b6StaffOnly}</p>
              <p className="mt-1 text-sm">{admin ? t.b7AdminBody : t.b6StaffBody}</p>
              {admin && <p className="mt-1 text-sm">{t.b7AdminAudit}</p>}
            </div>
          )}
          <div className="mb-5 space-y-3 empty:hidden">
            {sp.expired === "1" && <SessionExpired t={t} />}
            {sp.need === "1" && <State kind="expired" as="h2" title={t.stSignInNeededTitle} body={t.stSignInNeededBody} compact live="polite" />}
            {sp.error === "link" && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">{t.slFailed}</p>}
          </div>
          <LoginForm next={next} social={<SocialLogin next={next} />} withPassword />
          <p className="jk-lg-note mt-6 flex items-center justify-center gap-2 rounded-xl bg-[#e3f4ec] px-4 py-3 text-center text-sm text-foreground">
            <svg aria-hidden viewBox="0 0 20 20" className="size-4 shrink-0" fill="currentColor"><path d="M10 1.5a4.5 4.5 0 0 0-4.5 4.5v2H5a2 2 0 0 0-2 2v6.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2h-.5V6A4.5 4.5 0 0 0 10 1.5ZM7.5 8V6a2.5 2.5 0 0 1 5 0v2h-5Z" /></svg>
            {t.slNote}
          </p>
          {staff && <Link href="/" className="mt-3 inline-flex min-h-11 items-center justify-center text-civic underline">{t.b6StaffBack}</Link>}
        </div>
      </div>
      {/* Temporary dev-period demo login (backend-owned, env-gated); see src/components/DemoLogin.tsx. */}
      {demoEnabled() && <div className="mt-6"><DemoLogin bn={lang === "bn"} failed={sp.error === "demo"} /></div>}
    </div>
  );
}
