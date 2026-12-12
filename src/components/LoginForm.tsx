"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useT } from "@/components/ui/useT";
import PasswordAuth, { type PasswordMode } from "@/components/PasswordAuth";
import { cleanDigits } from "@/lib/numerals";
import { landingUrl } from "@/lib/landing";

/**
 * The sign-in form. With `withPassword`, it opens on email and password (sign in / new account tabs), with `social` (the Google and Facebook
 * buttons) under the tabs and a button that switches to an emailed code instead. Without it, the emailed code is the whole form.
 */
export default function LoginForm({ next = "", social, withPassword = false, signUp = true, heading }: { next?: string; social?: React.ReactNode; withPassword?: boolean; signUp?: boolean; heading?: { title: string; sub: string } }) {
  const t = useT();
  const [view, setView] = useState<"password" | "code">(withPassword ? "password" : "code");
  const [mode, setMode] = useState<PasswordMode>("signin");

  const divider = (text: string) => (
    <div className="flex items-center gap-3 text-sm font-medium text-muted">
      <span aria-hidden className="h-px flex-1 bg-line/50" />
      {text}
      <span aria-hidden className="h-px flex-1 bg-line/50" />
    </div>
  );
  const pill = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line/60 bg-[#f7f1e3] px-4 py-2 text-center sm:rounded-full font-semibold text-foreground hover:bg-[#efe6d0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic jk-lg-alt";

  return (
    <div className="space-y-5">
      <header className="text-center">
        <h1 className="jk-h1 text-brand-deep jk-lg-title">{heading ? heading.title : view === "password" && mode === "signup" ? t.lgTitleNew : t.lgTitle}</h1>
        <p className="mt-1 text-muted">{heading ? heading.sub : t.lgSub}</p>
      </header>
      {view === "password" ? (
        <PasswordAuth
          next={next}
          signUp={signUp}
          onMode={setMode}
          top={social && <>{social}{divider(t.lgOrEmail)}</>}
          bottom={<button type="button" className={pill} onClick={() => setView("code")}>{t.lgUseCode}<span aria-hidden>→</span></button>}
        />
      ) : (
        <>
          {social && !withPassword && <>{social}{divider(t.slOr)}</>}
          <CodeForm next={next} create={signUp} />
          {withPassword && <button type="button" className={pill} onClick={() => setView("password")}><span aria-hidden>←</span>{t.lgUsePassword}</button>}
        </>
      )}
    </div>
  );
}

/** Sign in with a one-time code sent by email (also opens an account for a new email, unless `create` is off: the office and platform doors only sign in). */
function CodeForm({ next, create }: { next: string; create: boolean }) {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [emailErr, setEmailErr] = useState("");
  const [codeErr, setCodeErr] = useState("");

  async function send() {
    if (!email.includes("@")) { setEmailErr(t.loginEmailBad); return; }
    setBusy(true); setEmailErr("");
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email, options: { shouldCreateUser: create, emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    setBusy(false);
    if (error) setEmailErr(t.loginSendFail); else setSent(true);
  }
  async function verify() {
    setBusy(true); setCodeErr("");
    const { error } = await supabaseBrowser().auth.verifyOtp({ email, token: cleanDigits(code), type: "email" });
    setBusy(false);
    if (error) setCodeErr(t.loginVerifyFail); else { router.push(landingUrl(next)); router.refresh(); }
  }

  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void (sent ? verify() : send()); }}>
      <p className="text-muted">{t.loginHint}</p>
      <Input label={t.loginEmail} type="email" autoComplete="email" inputMode="email" placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={sent} error={emailErr} />
      {!sent ? (
        <Button type="submit" full loading={busy} disabled={!email} className="jk-cta jk-cta-green">{busy ? t.loginSending : t.loginSend}</Button>
      ) : (
        <>
          <Input label={t.loginCode} hint={t.loginCodeHint} inputMode="numeric" autoComplete="one-time-code" dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} error={codeErr} />
          <Button type="submit" variant="success" full loading={busy} disabled={cleanDigits(code).length < 6}>{busy ? t.loginVerifying : t.loginVerify}</Button>
        </>
      )}
    </form>
  );
}
