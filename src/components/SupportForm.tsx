"use client";
import { useState } from "react";
import { AlertStrip, HelpIcon } from "@/components/help/HelpParts";
import Button, { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { useLang } from "@/components/ui/useLang";
import { fmtNum } from "@/lib/format";
import { mailtoUrl } from "@/lib/legal";
import { looksPersonal, supportText, validateSupport, type SupportInput, type SupportKind } from "@/lib/pilot";

/**
 * Contact and pilot feedback (F6.2). There is no endpoint for it yet (docs/frontend.md Phase 6), so the form prepares the text and hands it
 * over by email (when the operator set a support address) or by copy. It never asks for a password or code and warns when the text looks personal.
 */
export default function SupportForm({ supportEmail, initialKind = "question" }: { supportEmail: string; initialKind?: SupportKind }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [v, setV] = useState<SupportInput>({ kind: initialKind, where: "", clarity: "", what: "" });
  const [errs, setErrs] = useState<ReturnType<typeof validateSupport>>({});
  const [ready, setReady] = useState(false);
  const kinds: { value: SupportKind; label: string }[] = [
    { value: "question", label: t.spKindQuestion },
    { value: "problem", label: t.spKindProblem },
    { value: "tester", label: t.spKindTester },
    { value: "access", label: t.hrKindAccess },
  ];
  const kindName = kinds.find((k) => k.value === v.kind)!.label;
  const numbered = (n: number, label: string) => `${fmtNum(n, lang)}. ${label}`;
  const text = supportText(v, { kind: t.spBodyKind, where: t.spBodyWhere, clarity: t.spBodyClarity, what: t.spBodyWhat, kindName }, (n) => fmtNum(Number(n), lang));
  const personal = looksPersonal(v.what) || looksPersonal(v.where);

  if (ready) {
    const copy = async () => {
      try { await navigator.clipboard.writeText(text); toast("success", t.spCopied); } catch { /* the text is visible; the person can select it */ }
    };
    return (
      <div className="jk-card space-y-4 p-4 sm:p-6">
        <p role="status" className="font-medium">{t.spReady}</p>
        <pre className="jk-sand whitespace-pre-wrap break-words rounded-xl p-3 text-sm">{text}</pre>
        {personal && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">{t.spPiiWarn}</p>}
        {!supportEmail && <p className="text-sm text-muted">{t.spNoContact}</p>}
        <div className="flex flex-wrap gap-2">
          {supportEmail && <a className={cx(buttonClass(), "jk-cta jk-cta-green !rounded-full")} href={mailtoUrl(supportEmail, t.spMailSubject.replace("{kind}", kindName), text)}>{t.spSend}</a>}
          <Button variant="secondary" className="!rounded-full" onClick={() => void copy()}>{t.spCopy}</Button>
          <Button variant="ghost" onClick={() => setReady(false)}>{t.spEdit}</Button>
        </div>
        <p className="text-sm text-muted">{t.spNote}</p>
      </div>
    );
  }
  const tester = v.kind === "tester";
  return (
    <div className="jk-card p-4 sm:p-6">
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); const er = validateSupport(v); setErrs(er); if (!er.what && !er.clarity) setReady(true); }}>
        <AlertStrip>{t.spEmergency}</AlertStrip>
        <fieldset>
          <legend className="mb-2 font-semibold">{numbered(1, t.spKind)}</legend>
          <div className="flex flex-wrap gap-2">
            {kinds.map((k) => (
              <label key={k.value} className={cx(
                "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-civic",
                v.kind === k.value ? "jk-seg-on border-civic bg-civic text-white" : "jk-sand border-slate-300",
              )}>
                <input type="radio" name="support-kind" value={k.value} checked={v.kind === k.value} onChange={() => setV({ ...v, kind: k.value })} className="sr-only" />
                {k.label}
              </label>
            ))}
          </div>
          {tester && <p className="mt-2 text-sm text-muted">{t.spKindNote}</p>}
        </fieldset>
        <Input label={numbered(2, t.spWhere)} hint={t.spWhereHint} optional value={v.where} maxLength={120} autoComplete="off" onChange={(e) => setV({ ...v, where: e.target.value })} />
        {tester && (
          <Select label={numbered(3, t.spClarity)} placeholder={t.spClarityPick} value={v.clarity} error={errs.clarity && t[errs.clarity]} onChange={(e) => setV({ ...v, clarity: e.target.value })}
            options={(["spClarity1", "spClarity2", "spClarity3", "spClarity4", "spClarity5"] as const).map((k, i) => ({ value: String(i + 1), label: t[k] }))} />
        )}
        <div className="space-y-2">
          <Textarea label={numbered(tester ? 4 : 3, t.spWhat)} hint={t.spWhatHint} value={v.what} maxLength={1500} rows={6} error={errs.what && t[errs.what]} onChange={(e) => setV({ ...v, what: e.target.value })} />
          <p className="flex items-start gap-2 text-sm text-muted"><HelpIcon name="lock" className="mt-0.5 size-4" />{t.spWarn}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">{t.spNote}</p>
          <Button type="submit" className="jk-cta jk-cta-green shrink-0 !rounded-full">{t.spPrepare}</Button>
        </div>
      </form>
    </div>
  );
}
