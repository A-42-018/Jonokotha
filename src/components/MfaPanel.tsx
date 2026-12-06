"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { cleanDigits } from "@/lib/numerals";
import { classifyMfaError, type MfaFailure } from "@/lib/mfa";
import { makeRecoveryCodes, recoveryRemaining, redeemRecoveryCodeApi } from "@/lib/mfa-api";
import { ApiError } from "@/lib/api-client";
import { supabaseBrowser } from "@/lib/supabase/client";

type Mode = "loading" | "start" | "enroll" | "challenge" | "unavailable" | "recover" | "codes" | "manage";
interface Enrolment { factorId: string; qr: string; secret: string }

/**
 * TOTP enrolment and step-up (masterplan 5, 18.1). First time: link an authenticator (QR and typed secret), confirm with a code.
 * After that: just the code. Recovery codes (WP 16 a) are made right after the first link and shown once; a lost phone is handled by
 * burning one code, which removes the old authenticator so a new one is linked. A code never opens a session by itself.
 */
export default function MfaPanel({ next, email }: { next: string; email: string }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("loading");
  const [factorId, setFactorId] = useState("");
  const [enrol, setEnrol] = useState<Enrolment | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [codes, setCodes] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [rcCode, setRcCode] = useState("");

  const say = (f: MfaFailure) => setErr(f === "wrong" ? t.mfaWrongCode : f === "tooMany" ? t.mfaTooMany : f === "unavailable" ? t.mfaUnavailable : t.mfaFailed);

  useEffect(() => {
    let live = true;
    void (async () => {
      const { data, error } = await supabaseBrowser().auth.mfa.listFactors();
      if (!live) return;
      if (error) { setMode("unavailable"); say(classifyMfaError(error)); return; }
      const verified = data?.totp?.[0]; // listFactors returns only verified factors in `totp`
      if (!verified) { setMode("start"); return; }
      setFactorId(verified.id);
      const lvl = await supabaseBrowser().auth.mfa.getAuthenticatorAssuranceLevel();
      if (!live) return;
      if (lvl.data?.currentLevel === "aal2") {
        // Already two-step: this screen manages the recovery codes.
        setMode("manage");
        recoveryRemaining().then((n) => live && setRemaining(n)).catch(() => live && setRemaining(null));
      } else setMode("challenge");
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function start() {
    setBusy(true); setErr("");
    const sb = supabaseBrowser();
    // A half-finished earlier attempt would block a new one; clear unverified factors first.
    const all = await sb.auth.mfa.listFactors();
    for (const f of all.data?.all ?? []) if (f.factor_type === "totp" && f.status === "unverified") await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `jonokotha-${Date.now().toString(36)}` });
    setBusy(false);
    if (error || !data) { const f = classifyMfaError(error); say(f); if (f === "unavailable") setMode("unavailable"); return; }
    setEnrol({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    setFactorId(data.id);
    setMode("enroll");
  }

  async function verify() {
    const clean = cleanDigits(code);
    if (!/^\d{6}$/.test(clean)) { setErr(t.mfaCodeShort); return; }
    setBusy(true); setErr("");
    const { error } = await supabaseBrowser().auth.mfa.challengeAndVerify({ factorId, code: clean });
    setBusy(false);
    if (error) { say(classifyMfaError(error)); setCode(""); return; }
    setDone(true);
    if (mode === "enroll") { await newCodes(); return; } // recovery codes come first, before the person moves on
    router.push(next);
    router.refresh();
  }

  async function newCodes() {
    setBusy(true); setErr("");
    try { setCodes(await makeRecoveryCodes()); setSaved(false); setCopied(false); setMode("codes"); }
    catch (e) {
      setErr(e instanceof ApiError && e.isNetwork ? t.mfaRcOffline : t.mfaRcFailed);
      if (mode === "enroll") setMode("manage"); // linked, but no codes yet: the person can try again from here
    }
    setBusy(false);
  }

  async function copyCodes() {
    try { await navigator.clipboard.writeText(codes.join("\n")); setCopied(true); } catch { setCopied(false); }
  }

  function goOn() { router.push(next); router.refresh(); }

  async function recover() {
    if (rcCode.replace(/[\s-]/g, "").length < 10) { setErr(t.mfaRcShort); return; }
    setBusy(true); setErr("");
    try {
      await redeemRecoveryCodeApi(rcCode);
      setRcCode(""); setNotice(t.mfaRcReset); setMode("start");
    } catch (e) {
      setErr(e instanceof ApiError && e.status === 429 ? t.mfaTooMany : e instanceof ApiError && e.status === 503 ? t.mfaRcUnavailable : e instanceof ApiError && e.isNetwork ? t.mfaRcOffline : t.mfaRcWrong);
      setRcCode("");
    }
    setBusy(false);
  }

  const lead = mode === "challenge" ? t.mfaLeadChallenge : mode === "recover" ? t.mfaRcLead : mode === "codes" ? t.mfaRcCodesLead : mode === "manage" ? t.mfaRcManageLead : t.mfaLeadEnroll;
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.mfaTitle}</h1>
      <p className="text-muted">{lead}</p>
      <p className="text-sm text-muted">{t.mfaSignedAs} <span className="break-all font-medium text-foreground">{email}</span></p>

      {mode === "loading" && <p role="status">{t.mfaLoading}</p>}

      {mode === "unavailable" && <p role="alert" className="rounded-lg border border-danger bg-white p-3">{err || t.mfaUnavailable}</p>}

      {mode === "start" && (
        <>
          {notice && <p role="status" className="rounded-lg border border-civic bg-white p-3">{notice}</p>}
          {err && <p role="alert" className="text-danger">{err}</p>}
          <Button full loading={busy} onClick={() => void start()}>{busy ? t.mfaStarting : t.mfaStart}</Button>
        </>
      )}

      {(mode === "enroll" || mode === "challenge") && (
        <form noValidate onSubmit={(e) => { e.preventDefault(); void verify(); }} className="space-y-4">
          {mode === "enroll" && enrol && (
            <div className="space-y-3">
              <ol className="list-none space-y-1 text-sm"><li>{t.mfaStep1}</li><li>{t.mfaStep2}</li><li>{t.mfaStep3}</li></ol>
              {/* The QR is an SVG data URI from Supabase (CSP allows data: images). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={enrol.qr} alt={t.mfaQrAlt} width={200} height={200} className="mx-auto rounded-lg border border-slate-300 bg-white p-2" />
              <p className="text-sm"><span className="text-muted">{t.mfaSecretLabel}</span><br /><code className="break-all select-all rounded bg-slate-100 px-1" dir="ltr">{enrol.secret}</code></p>
            </div>
          )}
          <Input label={t.mfaCode} hint={t.mfaCodeHint} inputMode="numeric" autoComplete="one-time-code" maxLength={14} value={code} onChange={(e) => setCode(e.target.value)} error={err} dir="ltr" />
          <Button type="submit" variant="success" full loading={busy} disabled={cleanDigits(code).length < 6 || done}>{busy ? t.mfaVerifying : t.mfaVerify}</Button>
          {done && mode === "challenge" && <p role="status">{t.mfaDone}</p>}
          {mode === "challenge" && <Button variant="ghost" type="button" onClick={() => { setErr(""); setCode(""); setMode("recover"); }}>{t.mfaRcUse}</Button>}
        </form>
      )}

      {mode === "recover" && (
        <form noValidate onSubmit={(e) => { e.preventDefault(); void recover(); }} className="space-y-4">
          <p className="text-sm text-muted">{t.mfaRcExplain}</p>
          <Input label={t.mfaRcCode} hint={t.mfaRcCodeHint} autoComplete="off" autoCapitalize="characters" maxLength={14} value={rcCode} onChange={(e) => setRcCode(e.target.value)} error={err} dir="ltr" />
          <Button type="submit" full loading={busy}>{busy ? t.mfaVerifying : t.mfaRcSubmit}</Button>
          <Button variant="ghost" type="button" onClick={() => { setErr(""); setMode("challenge"); }}>{t.mfaRcBack}</Button>
        </form>
      )}

      {mode === "codes" && (
        <div className="space-y-4">
          <p role="alert" className="rounded-lg border border-danger bg-white p-3 text-sm">{t.mfaRcOnce}</p>
          <ol className="grid grid-cols-2 gap-2" dir="ltr" aria-label={t.mfaRcListLabel}>
            {codes.map((c) => <li key={c}><code className="block select-all rounded bg-slate-100 px-2 py-1 text-center">{c}</code></li>)}
          </ol>
          <Button variant="secondary" type="button" onClick={() => void copyCodes()}>{copied ? t.mfaRcCopied : t.mfaRcCopy}</Button>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-5" checked={saved} onChange={(e) => setSaved(e.target.checked)} /><span>{t.mfaRcSaved}</span></label>
          <Button full variant="success" disabled={!saved} onClick={goOn}>{t.mfaRcContinue}</Button>
        </div>
      )}

      {mode === "manage" && (
        <div className="space-y-4">
          <p role="status">{remaining === null ? t.mfaRcUnknown : remaining === 0 ? t.mfaRcNone : fillNum(t.mfaRcLeft, { n: remaining }, lang)}</p>
          {err && <p role="alert" className="text-danger">{err}</p>}
          <Button variant="secondary" full loading={busy} onClick={() => void newCodes()}>{remaining ? t.mfaRcRemake : t.mfaRcMake}</Button>
          <Button full onClick={goOn}>{t.mfaRcContinue}</Button>
        </div>
      )}

      <Card title={t.mfaWhyTitle}><p className="text-sm text-muted">{t.mfaWhyBody}</p></Card>
      <Card title={t.mfaLostTitle}><p className="text-sm text-muted">{t.mfaLostBody}</p></Card>
    </div>
  );
}
