import DemoLogin from "@/components/DemoLogin";
import LoginForm from "@/components/LoginForm";
import SocialLogin from "@/components/SocialLogin";
import PasswordAuth from "@/components/PasswordAuth";
import SessionExpired from "@/components/ui/SessionExpired";
import State from "@/components/ui/State";
import { demoEnabled } from "@/lib/demo";
import { safeNext } from "@/lib/guard";
import { dict, getLang } from "@/lib/i18n";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const lang = await getLang();
  const t = dict[lang];
  const sp = await searchParams;
  return (
    <>
      {sp.expired === "1" && <SessionExpired t={t} />}
      {sp.need === "1" && <State kind="expired" as="h2" title={t.stSignInNeededTitle} body={t.stSignInNeededBody} compact live="polite" />}
      {sp.error === "link" && <p role="alert" className="mb-4 rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">{t.slFailed}</p>}
      <LoginForm next={safeNext(sp.next)} social={<SocialLogin next={safeNext(sp.next)} />} password={<PasswordAuth next={safeNext(sp.next)} />} />
      {/* Temporary dev-period demo login (backend-owned, env-gated); see src/components/DemoLogin.tsx. */}
      {demoEnabled() && <DemoLogin bn={lang === "bn"} failed={sp.error === "demo"} />}
    </>
  );
}
