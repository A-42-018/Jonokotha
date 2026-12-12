"use client";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/client";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { cx, fill } from "@/components/ui/cx";
import { landingUrl } from "@/lib/landing";
import { useT } from "@/components/ui/useT";

type Mode = "signin" | "signup" | "forgot";
const MIN = 8;
const okEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/**
 * Email and password, run by Supabase Auth (the same accounts as the email code and Google/Facebook):
 * sign in, open a new account (Supabase emails a confirmation link; the account works once it is opened),
 * and "forgot password" (an emailed link lands on /reset-password through /auth/callback).
 * Supabase sends these emails; with its built-in sender only the project team receives them, so a custom SMTP sender must be set in the project.
 */
export type PasswordMode = Mode;

/** `top` sits under the sign-in / new-account tabs (the Google and Facebook buttons), `bottom` under the main button; neither shows on "forgot password". `onMode` tells the page which tab is open. */
export default function PasswordAuth({ next = "", top, bottom, onMode, signUp = true }: { next?: string; signUp?: boolean; top?: ReactNode; bottom?: ReactNode; onMode?: (m: Mode) => void }) {
  const t = useT();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field?: "name" | "email" | "password"; text: string } | null>(null);
  const [sent, setSent] = useState<"" | "signup" | "forgot">("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resent, setResent] = useState(false);

  const back = (to: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;
  const say = (e: AuthError) => {
    if (e.status === 429 || e.code === "over_email_send_rate_limit" || e.code === "over_request_rate_limit") return t.paErrTooMany;
    if (e.code === "weak_password") return t.paErrWeak;
    if (e.code === "invalid_credentials") return t.paErrWrong;
    if (e.code === "email_not_confirmed") return t.paErrUnconfirmed;
    return t.paErrGeneric;
  };
  const switchTo = (m: Mode) => { setMode(m); onMode?.(m); setErr(null); setSent(""); setUnconfirmed(false); setResent(false); };

  async function submit() {
    setErr(null); setUnconfirmed(false);
    if (mode === "signup" && !name.trim()) return setErr({ field: "name", text: t.paErrName });
    if (!okEmail(email)) return setErr({ field: "email", text: t.paErrEmail });
    if (mode !== "forgot" && password.length < (mode === "signup" ? MIN : 1)) return setErr({ field: "password", text: t.paErrShort });
    const auth = supabaseBrowser().auth;
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await auth.signInWithPassword({ email: email.trim(), password });
        if (error) { setUnconfirmed(error.code === "email_not_confirmed"); setErr({ text: say(error) }); return; }
        router.push(landingUrl(next)); router.refresh();
      } else if (mode === "signup") {
        const { data, error } = await auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() }, emailRedirectTo: back(next) } });
        if (error) { setErr({ field: error.code === "weak_password" ? "password" : undefined, text: say(error) }); return; }
        // With email confirmation off, the account is live at once.
        if (data.session) { router.push(landingUrl(next)); router.refresh(); return; }
        setSent("signup");
      } else {
        const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo: back("/reset-password") });
        if (error) { setErr({ text: say(error) }); return; }
        setSent("forgot");
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    const { error } = await supabaseBrowser().auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: back(next) } });
    if (error) setErr({ text: say(error) }); else setResent(true);
  }

  const tab = (m: Mode, label: string) => (
    <button
      type="button" aria-pressed={mode === m} onClick={() => switchTo(m)}
      className={cx("min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic",
        mode === m ? "jk-lift bg-brand-deep text-white" : "text-foreground hover:bg-white/70")}
    >{label}</button>
  );

  if (sent) {
    return (
      <div role="status" className="space-y-3 rounded-xl border border-civic/30 bg-civic/5 p-4">
        <p>{sent === "signup" ? fill(t.paSignUpSent, { email: email.trim() }) : t.paForgotSent}</p>
        {sent === "signup" && (resent ? <p className="text-sm text-muted">{t.paResent}</p> : <Button variant="ghost" onClick={() => void resend()}>{t.paResend}</Button>)}
        <Button variant="secondary" onClick={() => switchTo("signin")}>{t.paBack}</Button>
      </div>
    );
  }

  return (
    <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }} aria-label={mode === "forgot" ? t.paForgotTitle : mode === "signup" ? t.paTabSignUp : t.paTabSignIn}>
      {mode === "forgot" ? (
        <h2 className="text-lg font-semibold">{t.paForgotTitle}</h2>
      ) : !signUp ? null : (
        <div role="group" aria-label={t.paModes} className="flex gap-1 rounded-full bg-slate-100 p-1 jk-pa-tabs [&>button]:rounded-full">
          {tab("signin", t.paTabSignIn)}
          {signUp && tab("signup", t.paTabSignUp)}
        </div>
      )}
      {mode !== "forgot" && top}
      {mode === "signup" && <Input label={t.paName} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} error={err?.field === "name" ? err.text : undefined} />}
      <Input label={t.paEmail} type="email" autoComplete="email" inputMode="email" dir="ltr" placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={err?.field === "email" ? err.text : undefined} />
      {mode !== "forgot" && (
        <Input
          label={mode === "signup" ? t.paPasswordNew : t.paPassword}
          type={show ? "text" : "password"}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          dir="ltr" className="pe-12"
          value={password} onChange={(e) => setPassword(e.target.value)}
          hint={mode === "signup" ? t.paPasswordHint : undefined}
          error={err?.field === "password" ? err.text : undefined}
          labelAside={mode === "signin" ? (
            <button type="button" onClick={() => switchTo("forgot")} className="inline-flex min-h-11 items-center text-sm font-medium text-civic underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-civic">{t.paForgot}</button>
          ) : undefined}
          trailing={(
            <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-label={show ? t.paHide : t.paShow} title={show ? t.paHide : t.paShow} className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-civic">
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {!show && <path d="M3 3l18 18" />}
              </svg>
            </button>
          )}
        />
      )}
      {err && !err.field && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">{err.text}</p>}
      {unconfirmed && (resent ? <p className="text-sm text-muted">{t.paResent}</p> : <Button variant="ghost" onClick={() => void resend()}>{t.paResend}</Button>)}
      <Button type="submit" full loading={busy} className="jk-cta jk-cta-green">
        {busy ? t.paWorking : mode === "signup" ? t.paSignUp : mode === "forgot" ? t.paForgotSend : t.paSignIn}
        {!busy && <span aria-hidden className="ms-2">→</span>}
      </Button>
      {mode !== "forgot" && bottom}
      {mode === "forgot" && <button type="button" onClick={() => switchTo("signin")} className="inline-flex min-h-11 items-center text-sm font-medium text-civic underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-civic">{t.paBack}</button>}
    </form>
  );
}
