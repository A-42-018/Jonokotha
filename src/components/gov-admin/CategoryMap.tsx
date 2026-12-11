"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fetchCategoryMap, linkAgency, setCategoryBody } from "@/lib/gov-api";
import { CATEGORY_BASES, SLUG_RE } from "@/lib/gov-rules";
import { useGovFail } from "./bits";

/** Which body answers for which kind of problem (statistics and the directory only: report routing is not changed), and which agency belongs to which body. */
export default function CategoryMap() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const fail = useGovFail();
  const q = useQuery({ queryKey: ["gov-category-map"], queryFn: fetchCategoryMap });
  const [f, setF] = useState({ category: "", body: "", basis: "primary", note: "" });
  const [bad, setBad] = useState(false);
  const done = () => { toast("success", t.gvaDone); void qc.invalidateQueries({ queryKey: ["gov-category-map"] }); };
  const set = useMutation({ mutationFn: () => setCategoryBody({ category: f.category, body_slug: f.body.trim(), basis: f.basis, ...(f.note.trim() ? { note: f.note.trim() } : {}) }), onSuccess: () => { done(); setF((s) => ({ ...s, body: "", note: "" })); }, onError: fail });
  const remove = useMutation({ mutationFn: (e: { category: string; slug: string }) => setCategoryBody({ category: e.category, body_slug: e.slug, remove: true }), onSuccess: done, onError: fail });
  const okForm = f.category !== "" && SLUG_RE.test(f.body.trim());
  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <h2 className="jk-h2">{t.gvaMapTitle}</h2>
        <p className="text-sm text-muted">{t.gvaMapLead}</p>
        <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()} errorText={t.gvaError}>
          <form noValidate onSubmit={(e) => { e.preventDefault(); if (!okForm) { setBad(true); return; } set.mutate(); }} className="space-y-3">
            {bad && <p role="alert" className="text-sm text-danger">{t.gvaFixFields}</p>}
            <Select label={t.gvaMapCategory} value={f.category} onChange={(e) => { setF((s) => ({ ...s, category: e.target.value })); setBad(false); }}
              options={[{ value: "", label: "—" }, ...(q.data?.categories ?? []).map((c) => ({ value: c.slug, label: lang === "bn" ? c.name_bn : c.name_en }))]} />
            <Input label={t.gvaMapBody} value={f.body} onChange={(e) => { setF((s) => ({ ...s, body: e.target.value })); setBad(false); }} />
            <Select label={t.gvaMapBasis} value={f.basis} onChange={(e) => setF((s) => ({ ...s, basis: e.target.value }))} options={CATEGORY_BASES.map((b) => ({ value: b, label: t[`gvaBasis_${b}`] }))} />
            <Input label={t.gvaMapNote} optional value={f.note} onChange={(e) => setF((s) => ({ ...s, note: e.target.value }))} maxLength={300} />
            <Button type="submit" loading={set.isPending}>{t.gvaMapSet}</Button>
          </form>
          {(q.data?.map ?? []).length === 0 ? <EmptyState title={t.gvaMapNone} /> : (
            <ul className="space-y-2">{(q.data?.map ?? []).map((e) => (
              <li key={`${e.category}:${e.body.slug}`} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <Badge tone="teal">{e.category}</Badge>
                <span className="min-w-0 break-words">{lang === "bn" ? e.body.name_bn : e.body.name_en}</span>
                <Badge>{t[`gvaBasis_${e.basis}`]}</Badge>
                <Button variant="ghost" loading={remove.isPending} onClick={() => remove.mutate({ category: e.category, slug: e.body.slug })}>{t.gvaMapRemove}</Button>
              </li>
            ))}</ul>
          )}
        </AsyncBlock>
      </section>
      <AgencyLink />
    </div>
  );
}

function AgencyLink() {
  const t = useT();
  const toast = useToast();
  const fail = useGovFail();
  const [agency, setAgency] = useState("");
  const [body, setBody] = useState("");
  const [bad, setBad] = useState(false);
  const m = useMutation({ mutationFn: () => linkAgency(agency.trim(), body.trim() || null), onSuccess: () => toast("success", t.gvaDone), onError: fail });
  const ok = /^[A-Za-z0-9._-]{1,60}$/.test(agency.trim()) && (body.trim() === "" || SLUG_RE.test(body.trim()));
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (!ok) { setBad(true); return; } m.mutate(); }} className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-label={t.gvaAgencyTitle}>
      <h2 className="jk-h2">{t.gvaAgencyTitle}</h2>
      {bad && <p role="alert" className="text-sm text-danger">{t.gvaFixFields}</p>}
      <Input label={t.gvaAgencyKey} value={agency} onChange={(e) => { setAgency(e.target.value); setBad(false); }} />
      <Input label={t.gvaAgencyBody} optional value={body} onChange={(e) => { setBody(e.target.value); setBad(false); }} />
      <Button type="submit" loading={m.isPending}>{t.gvaAgencyLink}</Button>
    </form>
  );
}
