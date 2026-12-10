"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { NoticeCard } from "@/components/notices/NoticeList";
import ReadingCheck from "@/components/plain/ReadingCheck";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { searchAreaRecords, AREA_SEARCH_MIN, type AreaRow } from "@/lib/admin-rest-api";
import { fillNum } from "@/lib/format";
import type { GovMembershipView } from "@/lib/gov-members";
import { FIELD_MAX, KIND_LABELS, NOTICE_KINDS } from "@/lib/notice-rules";
import type { NoticeRow } from "@/lib/notices-board";
import { createDraft, emptyForm, fetchMine, formProblems, payload, saveDraft, type Form, type FormScope } from "@/lib/publisher";
import { useStepFail } from "./useStepFail";

const LABELS = {
  title_bn: "gpbTitleBn", title_en: "gpbTitleEn", summary_bn: "gpbSummaryBn", summary_en: "gpbSummaryEn", body_bn: "gpbTextBn", body_en: "gpbTextEn",
  memo_no: "gpbMemo", closing_note: "gpbClosingNote", closes_at: "gpbCloses", source_url: "gpbSource", areas: "gpbScope", scope_level: "gpbScope", kind: "gpbKind",
} as const;

/** One notice, new or a draft being changed, with the public card beside it as the person types. */
export default function Composer({ memberships, draft, onSaved }: { memberships: GovMembershipView[]; draft?: { ref: string; form: Form }; onSaved: (ref: string) => void }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const fail = useStepFail();
  const writable = memberships.filter((m) => m.actions.includes("draft"));
  const [slug, setSlug] = useState(writable[0]?.body.slug ?? "");
  const [f, setF] = useState<Form>(draft?.form ?? emptyForm());
  const [seats, setSeats] = useState<AreaRow[]>([]);
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  // the allowlist of official domains comes with the list answer
  const allow = useQuery({ queryKey: ["pub-suffixes", slug], queryFn: () => fetchMine("draft", slug), enabled: !!slug });
  const keys = seats.map((s) => s.key);
  const problems = allow.data ? formProblems(f, allow.data.source_suffixes, keys, false) : [];
  const save = useMutation({
    mutationFn: () => (draft ? saveDraft(draft.ref, payload(f, draft.form, keys)) : createDraft({ body: slug, ...payload(f, null, keys) })),
    onSuccess: (r) => { toast("success", t.gpbSaved); onSaved(r.ref); },
    onError: fail,
  });
  const body = writable.find((m) => m.body.slug === slug)?.body;
  const preview: NoticeRow = {
    ref: draft?.ref ?? "NT", origin: "office", kind: f.kind, title_bn: f.title_bn || null, title_en: f.title_en || null, summary_bn: f.summary_bn || null, summary_en: f.summary_en || null,
    summary_source: "human", memo_no: f.memo_no || null, issued_on: f.issued_on || null, closes_at: f.closes ? `${f.closes}T12:00:00Z` : null, closing_note: f.closing_note || null,
    expires_at: null, published_at: new Date().toISOString(), is_urgent: false, scope_level: "national", source_url: f.source_url || null, issuer_slug: slug,
    issuer_name_bn: body?.name_bn ?? "", issuer_name_en: body?.name_en ?? "", state_label: "active", corrected_by: null, withdraw_reason: null, has_files: false, is_demo: false,
  };
  const text = (k: "title_bn" | "title_en" | "memo_no" | "closing_note", max: number) => <Input label={t[LABELS[k]]} value={f[k]} onChange={set(k)} maxLength={max} />;
  const long = (k: "summary_bn" | "summary_en" | "body_bn" | "body_en", max: number, rows: number) => <Textarea label={t[LABELS[k]]} rows={rows} value={f[k]} onChange={set(k)} maxLength={max} />;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-2">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {!draft && <Select label={t.gpbBody} value={slug} onChange={(e) => setSlug(e.target.value)} options={writable.map((m) => ({ value: m.body.slug, label: lang === "bn" ? m.body.name_bn : m.body.name_en }))} />}
        <Select label={t.gpbKind} value={f.kind} onChange={set("kind")} options={NOTICE_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k][lang === "bn" ? "bn" : "en"] }))} />
        {text("title_bn", FIELD_MAX.title)}
        {text("title_en", FIELD_MAX.title)}
        {long("summary_bn", FIELD_MAX.summary, 4)}
        <ReadingCheck text={f.summary_bn} />
        {long("summary_en", FIELD_MAX.summary, 3)}
        {long("body_bn", FIELD_MAX.body, 6)}
        {long("body_en", FIELD_MAX.body, 4)}
        <Select label={t.gpbScope} value={f.scope} onChange={set("scope")}
          options={([...(draft ? ["keep"] : []), "national", "constituency"] as FormScope[]).map((s) => ({ value: s, label: t[`gpbScope_${s}`] }))} />
        {f.scope === "constituency" && <Seats chosen={seats} onChange={setSeats} />}
        <Input label={t.gpbIssued} type="date" value={f.issued_on} onChange={set("issued_on")} />
        <Input label={t.gpbCloses} type="date" value={f.closes} onChange={set("closes")} />
        {text("closing_note", FIELD_MAX.closingNote)}
        {text("memo_no", FIELD_MAX.memo)}
        <Input label={t.gpbSource} hint={t.gpbSourceHint} type="url" value={f.source_url} onChange={set("source_url")} maxLength={FIELD_MAX.url} />
        {problems.length > 0 && <p role="alert" className="text-sm text-danger">{t.gpbFix} {problems.map((p) => t[LABELS[p as keyof typeof LABELS] ?? "gpbKind"]).join(", ")}</p>}
        <Button type="submit" loading={save.isPending} disabled={!slug || problems.length > 0 || (!f.title_bn.trim() && !f.title_en.trim())}>{t.gpbSave}</Button>
      </form>
      <section aria-label={t.gpbPreview} className="space-y-2">
        <h2 className="jk-h3">{t.gpbPreview}</h2>
        <ul><NoticeCard n={preview} now={new Date()} t={t} lang={lang === "bn" ? "bn" : "en"} heading="h3" untitled={t.gpbNoTitle} /></ul>
      </section>
    </div>
  );
}

function Seats({ chosen, onChange }: { chosen: AreaRow[]; onChange: (v: AreaRow[]) => void }) {
  const t = useT();
  const lang = useLang();
  const [q, setQ] = useState("");
  const wanted = q.trim().length >= AREA_SEARCH_MIN;
  const found = useQuery({ queryKey: ["seat-search", q.trim()], queryFn: () => searchAreaRecords(q), enabled: wanted });
  const name = (a: AreaRow) => (lang === "bn" ? a.name_bn : a.name_en);
  return (
    <div className="space-y-2">
      <Input label={t.gpbSeatSearch} value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} error={found.error ? t.gpbError : undefined} />
      {wanted && found.data && found.data.length === 0 && <p className="text-sm text-muted">{t.gpbSeatNone}</p>}
      <div className="flex flex-wrap gap-2">
        {(found.data ?? []).filter((a) => !chosen.some((c) => c.key === a.key)).slice(0, 8).map((a) => <Button key={a.key} variant="secondary" onClick={() => onChange([...chosen, a])}>{name(a)}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {chosen.map((a) => <Button key={a.key} variant="ghost" onClick={() => onChange(chosen.filter((c) => c.key !== a.key))}>{fillNum(t.gpbSeatRemove, { name: name(a) }, lang)}</Button>)}
      </div>
    </div>
  );
}
