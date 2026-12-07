"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useT } from "@/components/ui/useT";

const MIN = 8;

/** Set a new password. Reached from the "forgot password" email: /auth/callback has already turned the link into a session for this account. */
export default function ResetPasswordForm() {
  const t = useT();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field?: "password" | "again"; text: string } | null>(null);
  const [done, setDone] = useState(false);

  async function save() {
    setErr(null);
    if (password.length < MIN) return setErr({ field: "password", text: t.paErrShort });
    if (password !== again) return setErr({ field: "again", text: t.paErrMatch });
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (error) { setErr({ field: error.code === "weak_password" ? "password" : undefined, text: error.code === "weak_password" ? t.paErrWeak : error.code === "same_password" ? t.paErrWeak : t.paErrGeneric }); return; }
    setDone(true);
    setTimeout(() => { router.push("/"); router.refresh(); }, 1500);
  }

  if (done) return <p role="status" className="rounded-xl border border-civic/30 bg-civic/5 p-4">{t.paResetDone}</p>;
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <Input label={t.paPasswordNew} type="password" autoComplete="new-password" dir="ltr" hint={t.paPasswordHint} value={password} onChange={(e) => setPassword(e.target.value)} error={err?.field === "password" ? err.text : undefined} />
      <Input label={t.paPasswordAgain} type="password" autoComplete="new-password" dir="ltr" value={again} onChange={(e) => setAgain(e.target.value)} error={err?.field === "again" ? err.text : undefined} />
      {err && !err.field && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">{err.text}</p>}
      <Button type="submit" full loading={busy} className="jk-cta jk-cta-green">{busy ? t.paWorking : t.paResetSave}</Button>
    </form>
  );
}
