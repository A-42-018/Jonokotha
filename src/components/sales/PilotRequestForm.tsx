"use client";
import { useState } from "react";
import Button from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { BUYER_TYPES, EMPTY_REQUEST, checkPilotRequest, sendPilotRequest, type BuyerType, type PilotRequestInput } from "@/lib/pilot-request";

/** "Request a free pilot". The person ticks consent; the details are stored for administrators only. */
export default function PilotRequestForm({ supportEmail }: { supportEmail: string }) {
  const t = useT();
  const lang = useLang();
  const [v, setV] = useState<PilotRequestInput>(EMPTY_REQUEST);
  const [errs, setErrs] = useState<ReturnType<typeof checkPilotRequest>>({});
  const [state, setState] = useState<"idle" | "sending" | "done" | "failed" | "limited">("idle");
  const set = <K extends keyof PilotRequestInput>(k: K, value: PilotRequestInput[K]) => setV((old) => ({ ...old, [k]: value }));
  const message = (p?: "need" | "contact" | "consent") => (p === "need" ? t.sxRqNeed : p === "contact" ? t.sxRqBadContact : p === "consent" ? t.sxRqNeedConsent : undefined);
  const typeName = (b: BuyerType) => (b === "ngo" ? t.sxRqNgo : b === "other" ? t.sxRqOther : t[`sxPlan_${b}`]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = checkPilotRequest(v);
    setErrs(found);
    if (Object.keys(found).length) return;
    setState("sending");
    try {
      await sendPilotRequest(v, lang);
      setState("done");
    } catch (err) {
      setState(err instanceof ApiError && err.code === "rate_limited" ? "limited" : "failed");
    }
  }

  return (
    <section id="pilot" aria-labelledby="pilot-title" className="jk-card scroll-mt-24 space-y-4 p-4 sm:p-6">
      <div className="space-y-1">
        <h2 id="pilot-title" className="jk-h2">{t.sxRqTitle}</h2>
        <p className="text-muted">{t.sxRqLead}</p>
      </div>
      {state === "done" ? <p role="status" className="rounded-xl border border-civic/30 bg-civic/5 p-4 font-semibold">{t.sxRqDone}</p> : (
        <form noValidate onSubmit={(e) => void submit(e)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t.sxRqOrg} value={v.organisation} maxLength={120} autoComplete="organization" error={message(errs.organisation)} onChange={(e) => set("organisation", e.target.value)} />
            <Select label={t.sxRqType} placeholder={t.sxRqTypePick} required value={v.buyer_type} error={message(errs.buyer_type)} onChange={(e) => set("buyer_type", e.target.value as BuyerType)}
              options={BUYER_TYPES.map((b) => ({ value: b, label: typeName(b) }))} />
            <Input label={t.sxRqName} value={v.contact_name} maxLength={80} autoComplete="name" error={message(errs.contact_name)} onChange={(e) => set("contact_name", e.target.value)} />
            <Input label={t.sxRqContact} value={v.contact} maxLength={120} error={message(errs.contact)} onChange={(e) => set("contact", e.target.value)} />
            <Input label={t.sxRqArea} optional value={v.area} maxLength={120} onChange={(e) => set("area", e.target.value)} />
          </div>
          <Textarea label={t.sxRqMessage} hint={t.sxRqMessageHint} optional value={v.message} maxLength={1000} rows={3} onChange={(e) => set("message", e.target.value)} />
          {/* A trap for scripts: people never see or reach it. */}
          <input type="text" name="website" value={v.website} onChange={(e) => set("website", e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <Checkbox label={t.sxRqConsent} checked={v.consent} error={message(errs.consent)} onChange={(e) => set("consent", e.target.checked)} />
          {(state === "failed" || state === "limited") && (
            <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-3">
              {state === "limited" ? t.sxRqLimit : t.sxRqFail}
              {supportEmail && <> {t.sxRqMail} <a className="text-civic underline" href={`mailto:${supportEmail}`}>{supportEmail}</a></>}
            </p>
          )}
          <Button type="submit" loading={state === "sending"} className="jk-cta jk-cta-green !rounded-full">{t.sxRqSend}</Button>
        </form>
      )}
    </section>
  );
}
