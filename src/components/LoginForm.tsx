"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useT } from "@/components/ui/useT";
import { cleanDigits } from "@/lib/numerals";

/** `social`: the "continue with Google / Facebook" buttons; `password`: email-and-password sign-in. Both sit above the email code, with dividers between. */
export default function LoginForm({ next = "/report", social, password }: { next?: string; social?: React.ReactNode; password?: React.ReactNode }) {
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
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    setBusy(false);
    if (error) setEmailErr(t.loginSendFail); else setSent(true);
  }
  async function verify() {
    setBusy(true); setCodeErr("");
    const { error } = await supabaseBrowser().auth.verifyOtp({ email, token: cleanDigits(code), type: "email" });
    setBusy(false);
    if (error) setCodeErr(t.loginVerifyFail); else { router.push(next); router.refresh(); }
  }

  const divider = (text: string) => (
    <div className="flex items-center gap-4 pt-2 text-sm font-medium text-muted">
      <span aria-hidden className="h-px flex-1 bg-line" />
      {text}
      <span aria-hidden className="h-px flex-1 bg-line" />
    </div>
  );
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.loginTitle}</h1>
      {social}
      {password && <>{social && divider(t.paOrPassword)}{password}</>}
      {(social || password) && divider(t.slOr)}
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void (sent ? verify() : send()); }}>
      <p className="text-muted">{t.loginHint}</p>
      <Input label={t.loginEmail} type="email" autoComplete="email" inputMode="email" placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={sent} error={emailErr} />
      {!sent ? (
        <Button type="submit" full loading={busy} disabled={!email}>{busy ? t.loginSending : t.loginSend}</Button>
      ) : (
        <>
          <Input label={t.loginCode} hint={t.loginCodeHint} inputMode="numeric" autoComplete="one-time-code" dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} error={codeErr} />
          <Button type="submit" variant="success" full loading={busy} disabled={cleanDigits(code).length < 6}>{busy ? t.loginVerifying : t.loginVerify}</Button>
        </>
      )}
    </form>
    </div>
  );
}
