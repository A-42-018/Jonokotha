"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { saveBody, type AdminBody } from "@/lib/gov-api";
import { bodyProblems, GOV_KINDS, GOV_LEVELS, parseDomains } from "@/lib/gov-rules";
import { today, useGovFail } from "./bits";

/** Create or edit one body. The same rules as the database are checked here first; the server checks them again. A new or edited body is a draft until a different person verifies it. */
export default function BodyForm({ initial, onDone, onCancel }: { initial?: AdminBody; onDone: () => void; onCancel: () => void }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const fail = useGovFail();
  const [f, setF] = useState({
    slug: initial?.slug ?? "", kind: initial?.kind ?? "ministry", level: initial?.level ?? "national", name_bn: initial?.name_bn ?? "", name_en: initial?.name_en ?? "", short_name: initial?.short_name ?? "",
    parent_slug: "", admin_unit_code: "", website_url: initial?.website_url ?? "", notice_board_url: initial?.notice_board_url ?? "", official_domains: (initial?.official_domains ?? []).join(", "),
    source_url: initial?.source_url ?? "", source_checked_at: initial?.source_checked_at ?? "",
  });
  const [bad, setBad] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF((s) => ({ ...s, [k]: e.target.value })); setBad([]); };
  const orNull = (s: string) => (s.trim() ? s.trim() : null);
  const m = useMutation({
    mutationFn: () => saveBody({
      slug: f.slug.trim(), kind: f.kind, level: f.level, name_bn: f.name_bn.trim(), name_en: f.name_en.trim(), short_name: orNull(f.short_name),
      ...(f.parent_slug.trim() ? { parent_slug: f.parent_slug.trim() } : {}), ...(f.admin_unit_code.trim() ? { admin_unit_code: f.admin_unit_code.trim() } : {}),
      website_url: orNull(f.website_url), notice_board_url: orNull(f.notice_board_url), official_domains: parseDomains(f.official_domains), source_url: orNull(f.source_url), source_checked_at: orNull(f.source_checked_at),
    }),
    onSuccess: () => { toast("success", t.gvaDone); void qc.invalidateQueries({ queryKey: ["gov-bodies"] }); onDone(); },
    onError: fail,
  });
  const err = (k: string) => (bad.includes(k) ? t.gvaFixFields : undefined);
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); const p = bodyProblems(f, today()); if (!f.source_url.trim()) p.push("source_url"); if (!f.source_checked_at) p.push("source_checked_at"); if (p.length) { setBad(p); return; } m.mutate(); }}
      className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-label={initial ? t.gvaBodiesEdit : t.gvaBodiesNew}>
      <h2 className="jk-h2">{initial ? t.gvaBodiesEdit : t.gvaBodiesNew}</h2>
      {initial?.status === "verified" && <p role="note" className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">{t.gvaEditNote}</p>}
      {bad.length > 0 && <p role="alert" className="text-sm text-danger">{t.gvaFixFields}</p>}
      <Input label={t.gvaFSlug} value={f.slug} onChange={set("slug")} error={err("slug")} disabled={!!initial} maxLength={80} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label={t.gvaFKind} value={f.kind} onChange={set("kind")} error={err("kind")} options={GOV_KINDS.map((k) => ({ value: k, label: t[`gvaKind_${k}`] }))} />
        <Select label={t.gvaFLevel} value={f.level} onChange={set("level")} error={err("level")} options={GOV_LEVELS.map((l) => ({ value: l, label: t[`gvaLevel_${l}`] }))} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label={t.gvaFNameBn} value={f.name_bn} onChange={set("name_bn")} error={err("name_bn")} maxLength={200} />
        <Input label={t.gvaFNameEn} value={f.name_en} onChange={set("name_en")} error={err("name_en")} maxLength={200} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label={t.gvaFShort} optional value={f.short_name} onChange={set("short_name")} maxLength={40} />
        <Input label={t.gvaFParent} optional value={f.parent_slug} onChange={set("parent_slug")} />
      </div>
      <Input label={t.gvaFUnit} optional value={f.admin_unit_code} onChange={set("admin_unit_code")} error={err("admin_unit_code")} />
      <Input label={t.gvaFDomains} optional value={f.official_domains} onChange={set("official_domains")} error={err("official_domains")} />
      <Input label={t.gvaFWebsite} optional inputMode="url" value={f.website_url} onChange={set("website_url")} error={err("website_url")} />
      <Input label={t.gvaFNotice} optional inputMode="url" value={f.notice_board_url} onChange={set("notice_board_url")} error={err("notice_board_url")} />
      <Input label={t.gvaFSource} inputMode="url" value={f.source_url} onChange={set("source_url")} error={err("source_url")} />
      <Input type="date" label={t.gvaFChecked} max={today()} value={f.source_checked_at} onChange={set("source_checked_at")} error={err("source_checked_at")} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={m.isPending}>{t.gvaSave}</Button>
        <Button variant="ghost" onClick={onCancel}>{t.gvaCancel}</Button>
      </div>
    </form>
  );
}
