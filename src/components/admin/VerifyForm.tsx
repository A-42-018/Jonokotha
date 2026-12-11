"use client";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { HelpIcon } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { UUID_RE, verifyRepresentative, type RepStatus } from "@/lib/admin-api";
import { ApiError } from "@/lib/api-client";

const DECISIONS = [
  { value: "verified", label: "adVfVerified", icon: "✓" },
  { value: "revoked", label: "adVfRevoked", icon: "✕" },
  { value: "pending", label: "adVfPending", icon: "◐" },
] as const;

export default function VerifyForm() {
  return <QueryProvider><VerifyInner /></QueryProvider>;
}

/** Verify, revoke or reset a representative by id. Verifying needs an official source link; the decision is audited. */
function VerifyInner() {
  const t = useT();
  const toast = useToast();
  const [id, setId] = useState("");
  const [status, setStatus] = useState<RepStatus>("verified");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [errs, setErrs] = useState<{ id?: string; source?: string }>({});
  const save = useMutation({
    mutationFn: () => verifyRepresentative(id.trim(), status, source, note),
    onSuccess: () => { toast("success", t.adVfDone); setId(""); setSource(""); setNote(""); },
    onError: (e) => toast("error", e instanceof ApiError && e.status === 404 ? t.adVfNotFound : e instanceof ApiError && e.status === 403 ? t.ofToastForbidden : t.ofToastFail),
  });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const x = { id: UUID_RE.test(id.trim()) ? undefined : t.adVfBadId, source: status === "verified" && !/^https?:\/\//i.test(source.trim()) ? t.adVfNeedSource : undefined };
    setErrs(x);
    if (!x.id && !x.source) save.mutate();
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form onSubmit={submit} noValidate className="jk-card space-y-4 p-4 sm:p-5">
        <Input label={t.adVfId} hint={t.adVfIdHint} value={id} error={errs.id} onChange={(e) => setId(e.target.value)} />
        <fieldset>
          <legend className="mb-2 font-medium">{t.adVfStatus}</legend>
          <div className="flex flex-wrap gap-2">
            {DECISIONS.map((d) => (
              <label key={d.value} className={cx("inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-civic", status === d.value ? "jk-seg-on bg-civic text-white" : "jk-sand")}>
                <input type="radio" name="vf-status" value={d.value} checked={status === d.value} onChange={() => setStatus(d.value)} className="sr-only" />
                <span aria-hidden>{d.icon}</span>{t[d.label]}
              </label>
            ))}
          </div>
        </fieldset>
        <Input label={t.adVfSource} hint={status === "verified" ? t.b7VfSourceNeeded : undefined} type="url" inputMode="url" value={source} error={errs.source} onChange={(e) => setSource(e.target.value)} />
        <Textarea label={t.adVfNote} optional rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        <Button type="submit" loading={save.isPending} className="w-full sm:w-auto">{t.adVfSubmit}</Button>
      </form>
      <div className="space-y-3">
        <p className="jk-amber-soft jk-solid flex items-start gap-2 rounded-2xl p-4 text-sm"><HelpIcon name="alert" className="mt-0.5 size-5 shrink-0" />{t.adVfNoQueue}</p>
        <p className="jk-mint flex items-start gap-2 rounded-2xl p-4 text-sm"><HelpIcon name="shield" className="mt-0.5 size-5 shrink-0" />{t.b7AdminAudit}</p>
      </div>
    </div>
  );
}
