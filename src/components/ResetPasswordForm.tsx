"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { HelpIcon } from "@/components/help/HelpParts";
import Button from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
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

  if (done) return <p role="status" className="jk-mint flex items-center justify-center gap-2 rounded-xl p-4 font-semibold"><HelpIcon name="check" />{t.paResetDone}</p>;
  // Only the rules the form really checks, shown as they are met.
  const rules = [
    { met: password.length >= MIN, label: t.auRuleLength },
    { met: again !== "" && password === again, label: t.auRuleMatch },
  ];
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <Input label={t.paPasswordNew} type="password" autoComplete="new-password" dir="ltr" hint={t.paPasswordHint} value={password} onChange={(e) => setPassword(e.target.value)} error={err?.field === "password" ? err.text : undefined} />
      <Input label={t.paPasswordAgain} type="password" autoComplete="new-password" dir="ltr" value={again} onChange={(e) => setAgain(e.target.value)} error={err?.field === "again" ? err.text : undefined} />
      <ul aria-label={t.auRules} className="jk-sand space-y-1 rounded-xl p-3 text-sm">
        {rules.map((rule) => (
          <li key={rule.label} data-met={rule.met} className={cx("flex items-center gap-2", rule.met && "font-semibold text-civic")}>
            <HelpIcon name={rule.met ? "check" : "circle"} />
            {rule.label}
            <span className="sr-only">: {rule.met ? t.auRuleDone : t.auRuleNot}</span>
          </li>
        ))}
      </ul>
      {err && !err.field && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">{err.text}</p>}
      <Button type="submit" size="lg" full loading={busy} icon={<HelpIcon name="lock" />} className="jk-cta jk-cta-green !rounded-full">{busy ? t.paWorking : t.paResetSave}</Button>
    </form>
  );
}
