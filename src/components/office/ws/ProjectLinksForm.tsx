"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fetchAreaReps, linkBody, linkFormErrors, saveProjectLinks, WORK_KINDS, type LinkForm } from "@/lib/mp-works-api";
import type { ProjectItem } from "@/lib/projects-api";
import { label, saveError } from "./Boundary";

/** Who the work is by, which body carries it out, what kind it is and roughly where. Only what changed is sent; an MP's approval, where switched on, applies. */
export default function ProjectLinksForm({ p, constituency }: { p: ProjectItem; constituency: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const before: LinkForm = {
    representative_id: p.representative_id ?? "", implementing_body_slug: p.implementing_body_slug ?? "", agency_key: p.agency_key ?? "", work_kind: p.work_kind ?? "",
    location_text: p.location_text ?? "", lat: p.lat == null ? "" : String(p.lat), lng: p.lng == null ? "" : String(p.lng),
  };
  const [f, setF] = useState<LinkForm>(before);
  const [err, setErr] = useState<ReturnType<typeof linkFormErrors>>({});
  const reps = useQuery({ queryKey: ["area-reps", constituency], queryFn: () => fetchAreaReps(constituency), retry: false });
  const set = (k: keyof LinkForm) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => saveProjectLinks(p.ref, body),
    onSuccess: (r) => {
      toast("success", r.approval_required ? t.plkSentToMp : t.plkSaved);
      void qc.invalidateQueries({ queryKey: ["office-projects", constituency] });
      void qc.invalidateQueries({ queryKey: ["approval-queue", constituency] });
    },
    onError: (e) => toast("error", saveError(t, e)),
  });
  const submit = () => {
    const e = linkFormErrors(f);
    setErr(e);
    if (Object.keys(e).length > 0) return;
    const body = linkBody(f, before);
    if (Object.keys(body).length === 0) { toast("info", t.plkNothing); return; }
    save.mutate(body);
  };
  const repName = (r: { full_name: string; full_name_bn?: string | null }) => (lang === "bn" ? r.full_name_bn || r.full_name : r.full_name);
  return (
    <form noValidate className="space-y-3 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <h3 className="font-medium">{t.plkTitle}</h3>
      <p className="text-sm text-muted">{t.plkLead}</p>
      <Select label={t.plkRep} value={f.representative_id} onChange={set("representative_id")} optional
        options={[{ value: "", label: t.plkRepNone }, ...(reps.data ?? []).map((r) => ({ value: r.id, label: repName(r) }))]} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label={t.plkBody} hint={t.plkBodyHint} dir="ltr" value={f.implementing_body_slug} onChange={set("implementing_body_slug")} maxLength={80} optional />
        <Input label={t.plkAgency} dir="ltr" value={f.agency_key} onChange={set("agency_key")} maxLength={60} optional />
        <Select label={t.plkKind} value={f.work_kind} onChange={set("work_kind")} optional options={[{ value: "", label: t.plkKindNone }, ...WORK_KINDS.map((k) => ({ value: k, label: label(t, "plkKind_", k) }))]} />
        <Input label={t.plkPlace} value={f.location_text} onChange={set("location_text")} maxLength={200} optional />
        <Input label={t.plkLat} inputMode="decimal" dir="ltr" value={f.lat} onChange={set("lat")} error={err.lat ? t.plkLatBad : err.latlng ? t.plkLatLng : undefined} optional />
        <Input label={t.plkLng} inputMode="decimal" dir="ltr" value={f.lng} onChange={set("lng")} error={err.lng ? t.plkLatBad : err.latlng ? t.plkLatLng : undefined} optional />
      </div>
      <Button type="submit" disabled={save.isPending}>{t.plkSave}</Button>
    </form>
  );
}
