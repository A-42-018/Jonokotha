"use client";
/**
 * /admin/docs: who can see the live docs page, its sections (edit, order, draft, publish, history) and the team. Every change goes
 * through /api/v1/admin/docs*, where the database checks that the person is an administrator and records it in the audit log.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Markup, { Avatar, type MarkupData } from "@/components/docs/Markup";
import Button, { buttonClass } from "@/components/ui/Button";
import ConfirmAction from "@/components/ui/ConfirmAction";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { api, ApiError, type ApiInit } from "@/lib/api-client";
import { fromDhakaInput, toDhakaInput, type DurationUnit } from "@/lib/docs/access";
import type { AdminDocs, AdminMember, AdminSection, SectionVersion } from "@/lib/docs/service";
import { DOC_GROUPS } from "@/lib/docs/sections";
import { fmtDate } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { checkPhoto, compressImage } from "@/lib/image";

const KEY = ["admin", "docs"];
const BOX = "space-y-3 rounded-2xl border border-line bg-white p-4";

function failText(t: Dict, e: unknown) {
  if (!(e instanceof ApiError)) return t.acFailed;
  if (e.isNetwork) return t.acOffline;
  if (e.status === 403) return t.acNoAccess;
  if (e.fieldErrors.ends_at) return t.dxEndBeforeStart;
  if (e.fieldErrors.file) return t.dxPhotoBad;
  if (e.code === "validation_failed" || e.code === "payload_too_large") return t.dxInvalid;
  return t.acFailed;
}

/** One change to the server, then the screen reads the new state. Returns false when it was refused. */
function useChange() {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: ({ path, init }: { path: string; init: ApiInit }) => api<unknown>(path, init) });
  async function send(path: string, init: ApiInit, done: string = t.dxSaved) {
    try {
      await m.mutateAsync({ path, init });
    } catch (e) {
      toast("error", failText(t, e));
      return false;
    }
    await qc.invalidateQueries({ queryKey: KEY });
    toast("success", done);
    return true;
  }
  return { send, busy: m.isPending };
}

export default function DocsAdmin() {
  return <QueryProvider><Screen /></QueryProvider>;
}

function Screen() {
  const t = useT();
  const q = useQuery({ queryKey: KEY, queryFn: async () => (await api<AdminDocs>("/admin/docs")).data });
  if (q.isPending) return <p role="status" className="text-muted">{t.apLoading}</p>;
  if (q.isError) return (
    <div role="alert" className="space-y-2 rounded-xl border border-danger bg-white p-3">
      <p>{failText(t, q.error)}</p>
      <Button variant="secondary" onClick={() => void q.refetch()}>{t.apRetry}</Button>
    </div>
  );
  return <Panels data={q.data} />;
}

export function Panels({ data }: { data: AdminDocs }) {
  const t = useT();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Link href="/docs" className={buttonClass({ variant: "secondary" })}>{t.dxView}</Link>
        <Link href="/docs?preview=draft" className={buttonClass({ variant: "secondary" })}>{t.dxPreview}</Link>
      </div>
      {!data.ready && <p role="alert" className="rounded-xl border border-amber bg-amber/10 p-3">{t.dxNotReady}</p>}
      <Access key={JSON.stringify(data.settings)} data={data} />
      <Sections data={data} />
      <Team data={data} />
    </div>
  );
}

// Who can see it ----------------------------------------------------------------------------------------------------------------------
function Access({ data }: { data: AdminDocs }) {
  const t = useT();
  const { send, busy } = useChange();
  const { settings, state } = data;
  const [enabled, setEnabled] = useState(settings.enabled);
  const [start, setStart] = useState(toDhakaInput(settings.starts_at));
  const [mode, setMode] = useState<"none" | "at" | "for">(settings.ends_at ? "at" : "none");
  const [end, setEnd] = useState(toDhakaInput(settings.ends_at));
  const [amount, setAmount] = useState("7");
  const [unit, setUnit] = useState<DurationUnit>("days");
  const [error, setError] = useState<{ end?: string; amount?: string }>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    const bad = { end: mode === "at" && !end ? t.dxInvalid : undefined, amount: mode === "for" && !(Number.isInteger(n) && n >= 1 && n <= 3650) ? t.dxInvalid : undefined };
    setError(bad);
    if (bad.end || bad.amount) return;
    void send("/admin/docs", { body: {
      action: "access", enabled, starts_at: fromDhakaInput(start), ends_at: mode === "at" ? fromDhakaInput(end) : null,
      duration: mode === "for" ? { amount: n, unit } : null,
    } });
  }
  const now = state.open ? t.dxOpenNow : state.reason === "off" ? t.dxClosedOff : state.reason === "not_yet" ? t.dxClosedNotYet : t.dxClosedEnded;

  return (
    <section aria-labelledby="dx-access" className="space-y-3">
      <h2 id="dx-access" className="jk-h2">{t.dxAccess}</h2>
      <p role="status" className={`rounded-xl border p-3 ${state.open ? "border-leaf bg-civic/5" : "border-amber bg-amber/10"}`}>{now} <span className="text-sm text-muted">{t.dxAdminAlways}</span></p>
      <form onSubmit={submit} noValidate className={BOX}>
        <label className="flex min-h-11 items-center gap-3 font-medium">
          <input type="checkbox" className="h-5 w-5" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          {t.dxOn}
        </label>
        <Input type="datetime-local" label={t.dxStart} hint={t.dxStartHint} value={start} onChange={(e) => setStart(e.target.value)} />
        <Select label={t.dxEndMode} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}
          options={[{ value: "none", label: t.dxEndNone }, { value: "at", label: t.dxEndAt }, { value: "for", label: t.dxEndFor }]} />
        {mode === "at" && <Input type="datetime-local" label={t.dxEnd} hint={t.dxEndHint} error={error.end} value={end} onChange={(e) => setEnd(e.target.value)} />}
        {mode === "for" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label={t.dxAmount} hint={t.dxAmountHint} error={error.amount} inputMode="numeric" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Select label={t.dxUnit} value={unit} onChange={(e) => setUnit(e.target.value as DurationUnit)} options={[{ value: "hours", label: t.dxHours }, { value: "days", label: t.dxDays }]} />
          </div>
        )}
        <Button type="submit" loading={busy} disabled={!data.ready}>{t.dxSaveAccess}</Button>
      </form>
    </section>
  );
}

// Sections ----------------------------------------------------------------------------------------------------------------------------
function Sections({ data }: { data: AdminDocs }) {
  const t = useT();
  const { send, busy } = useChange();
  // An opened editor stays mounted while it is folded away, so typed text is not lost by closing it.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const preview: MarkupData = { switches: data.switches, stats: data.stats, team: { name: data.settings.team_name, members: data.members } };
  const move = (key: string, step: -1 | 1) => void send("/admin/docs", { body: { action: "move", key, step } });

  return (
    <section aria-labelledby="dx-sections" className="space-y-3">
      <h2 id="dx-sections" className="jk-h2">{t.dxSections}</h2>
      <p className="text-sm text-muted">{t.dxSectionsHint}</p>
      {DOC_GROUPS.map((g) => {
        const rows = data.sections.filter((s) => s.group === g);
        return (
          <div key={g} className="space-y-2">
            <h3 className="jk-h3">{g === "pitch" ? t.dxPitch : t.dxTechnical}</h3>
            <ol className="space-y-2">
              {rows.map((s, i) => {
                const name = s.draft?.heading ?? s.published?.heading ?? s.builtin.heading;
                const isOpen = !!opened[s.key];
                return (
                  <li key={s.key} className="rounded-2xl border border-line bg-white p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 flex-1 basis-40 font-semibold" lang="en">{name}</p>
                      <span className={`jk-chip rounded-full px-2.5 py-0.5 text-xs font-bold ${s.published ? "jk-chip-done" : "jk-chip-off"}`}>{s.published ? `${t.dxLive} ${s.published.version}` : t.dxBuiltin}</span>
                      {s.draft && <span className="jk-chip jk-chip-progress rounded-full px-2.5 py-0.5 text-xs font-bold">{t.dxDraft}</span>}
                      <span className="flex gap-1">
                        <Button variant="secondary" className="!px-3" aria-label={`${t.dxUp}: ${name}`} disabled={!data.ready || busy || i === 0} onClick={() => move(s.key, -1)}>↑</Button>
                        <Button variant="secondary" className="!px-3" aria-label={`${t.dxDown}: ${name}`} disabled={!data.ready || busy || i === rows.length - 1} onClick={() => move(s.key, 1)}>↓</Button>
                        <Button variant="secondary" aria-expanded={isOpen} aria-label={`${isOpen ? t.dxClose : t.dxEdit}: ${name}`} onClick={() => setOpened((o) => ({ ...o, [s.key]: !o[s.key] }))}>{isOpen ? t.dxClose : t.dxEdit}</Button>
                      </span>
                    </div>
                    {s.key in opened && <div hidden={!isOpen} className="pt-3"><Editor section={s} ready={data.ready} preview={preview} /></div>}
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </section>
  );
}

const SYNTAX = `## Heading inside a section
Plain paragraph with **bold**, \`code\` and [a link](/area).
- list item          1. numbered item
> a note             > ! a warning

| Column | Column |
|---|---|
| Cell | Cell |

\`\`\`diagram layers
Layer name: Box; Box (small note)
\`\`\`
\`\`\`diagram flow
Step name: what happens
Loop: what feeds back
\`\`\`
\`\`\`features
Feature name | current, upcoming or planned | switch_key, env:name
\`\`\`
\`\`\`live          (live figures; "live usage" for usage)
\`\`\`
\`\`\`team          (the team below; "team compact" for a list)
\`\`\``;

function Editor({ section: s, ready, preview }: { section: AdminSection; ready: boolean; preview: MarkupData }) {
  const t = useT();
  const { send, busy } = useChange();
  const path = `/admin/docs/sections/${s.key}`;
  const current = () => s.draft ?? s.published ?? { ...s.builtin };
  const [heading, setHeading] = useState(current().heading);
  const [text, setText] = useState(current().text);
  const [showPreview, setShowPreview] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  // When the saved draft or the published version changes on the server, the fields show it.
  const source = `${s.draft?.at ?? ""}|${s.published?.version ?? 0}`;
  const [seen, setSeen] = useState(source);
  if (seen !== source) {
    setSeen(source);
    setHeading(current().heading);
    setText(current().text);
  }
  const empty = !heading.trim() || !text.trim();
  const post = (body: Record<string, unknown>, done?: string) => send(path, { body }, done);

  return (
    <div className="space-y-3">
      <Input label={t.dxHeading} value={heading} maxLength={120} onChange={(e) => setHeading(e.target.value)} />
      <Textarea label={t.dxText} hint={t.dxTextHint} rows={14} maxLength={20000} spellCheck className="font-mono !text-sm" value={text} onChange={(e) => setText(e.target.value)} />
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-civic">{t.dxSyntax}</summary>
        <pre lang="en" className="max-w-full overflow-x-auto rounded-xl bg-black/5 p-3 text-xs">{SYNTAX}</pre>
      </details>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={busy} disabled={!ready || empty} onClick={() => void post({ action: "save", heading, text })}>{t.dxSaveDraft}</Button>
        <ConfirmAction label={t.dxPublish} body={t.dxPublishBody} loading={busy} disabled={!ready || empty} onConfirm={() => post({ action: "publish", heading, text }, t.dxPublished)} />
        <Button variant="ghost" aria-expanded={showPreview} onClick={() => setShowPreview((v) => !v)}>{t.dxShowPreview}</Button>
        <Button variant="ghost" onClick={() => { setHeading(s.builtin.heading); setText(s.builtin.text); }}>{t.dxLoadBuiltin}</Button>
        {s.draft && <ConfirmAction variant="ghost" label={t.dxDiscard} body={t.dxDiscardBody} loading={busy} onConfirm={() => post({ action: "discard" })} />}
        {s.published && <ConfirmAction variant="ghost" label={t.dxUnpublish} body={t.dxUnpublishBody} loading={busy} onConfirm={() => post({ action: "unpublish" })} />}
        <Button variant="ghost" aria-expanded={showHistory} disabled={!ready} onClick={() => setShowHistory((v) => !v)}>{t.dxHistory}</Button>
      </div>
      {showPreview && (
        <div lang="en" className="space-y-3 rounded-2xl border border-dashed border-line p-3">
          <p className="jk-h3">{heading}</p>
          <Markup source={text} data={preview} />
        </div>
      )}
      {showHistory && <History sectionKey={s.key} restore={(version) => void post({ action: "restore", version })} busy={busy} />}
    </div>
  );
}

function History({ sectionKey, restore, busy }: { sectionKey: string; restore: (version: number) => void; busy: boolean }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: [...KEY, "versions", sectionKey], queryFn: async () => (await api<SectionVersion[]>(`/admin/docs/sections/${sectionKey}`)).data });
  if (q.isPending) return <p role="status" className="text-muted">{t.apLoading}</p>;
  if (q.isError) return <p role="alert" className="text-danger">{failText(t, q.error)}</p>;
  if (!q.data.length) return <p className="text-muted">{t.dxNoHistory}</p>;
  return (
    <ol className="space-y-2">
      {q.data.map((v) => (
        <li key={v.version} className="space-y-1 rounded-xl border border-line p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm"><strong>{t.dxVersion} {v.version}</strong> · {fmtDate(v.published_at, lang)}{v.published_by && ` · ${v.published_by}`}</p>
            <Button variant="secondary" loading={busy} onClick={() => restore(v.version)}>{t.dxRestore}</Button>
          </div>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium" lang="en">{v.heading}</summary>
            <pre lang="en" className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-black/5 p-3 text-xs">{v.text}</pre>
          </details>
        </li>
      ))}
    </ol>
  );
}

// Team --------------------------------------------------------------------------------------------------------------------------------
function Team({ data }: { data: AdminDocs }) {
  const t = useT();
  const { send, busy } = useChange();
  const [teamName, setTeamName] = useState(data.settings.team_name ?? "");
  const [editing, setEditing] = useState<AdminMember | null>(null);
  const [formKey, setFormKey] = useState(0);
  const act = (id: string, body: Record<string, unknown>) => send(`/admin/docs/team/${id}`, { body });

  async function upload(id: string, input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const form = new FormData();
    try {
      if (await checkPhoto(file)) throw new Error("unreadable");
      form.set("file", new File([await compressImage(file)], "photo.jpg", { type: "image/jpeg" }));
    } catch {
      // The server checks the file again; sending the original lets it say why, when it is small enough to send.
      form.set("file", file);
    }
    await send(`/admin/docs/team/${id}/photo`, { form });
  }

  return (
    <section aria-labelledby="dx-team" className="space-y-3">
      <h2 id="dx-team" className="jk-h2">{t.dxTeam}</h2>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send("/admin/docs", { body: { action: "team_name", name: teamName } }); }}>
        <div className="min-w-0 flex-1 basis-60"><Input label={t.dxTeamName} optional value={teamName} maxLength={120} onChange={(e) => setTeamName(e.target.value)} /></div>
        <Button type="submit" variant="secondary" loading={busy} disabled={!data.ready}>{t.dxTeamNameSave}</Button>
      </form>
      {!data.members.length && <p className="rounded-xl border border-line bg-white p-3 text-muted">{t.dxNoMembers}</p>}
      <ol className="space-y-2">
        {data.members.map((m, i) => (
          <li key={m.id} className="space-y-2 rounded-2xl border border-line bg-white p-3">
            <div className="flex items-center gap-3">
              <Avatar member={m} size="h-14 w-14 text-base" />
              <p className="min-w-0 flex-1 [overflow-wrap:anywhere]"><strong>{m.name}</strong><span className="block text-sm">{m.role}</span>
                {m.email && <span className="block text-sm text-muted">{m.email} · {m.show_email ? t.dxEmailShown : t.dxEmailHidden}</span>}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="!px-3" aria-label={`${t.dxUp}: ${m.name}`} disabled={busy || i === 0} onClick={() => void act(m.id, { action: "move", step: -1 })}>↑</Button>
              <Button variant="secondary" className="!px-3" aria-label={`${t.dxDown}: ${m.name}`} disabled={busy || i === data.members.length - 1} onClick={() => void act(m.id, { action: "move", step: 1 })}>↓</Button>
              <Button variant="secondary" onClick={() => { setEditing(m); setFormKey((k) => k + 1); document.getElementById("dx-member")?.scrollIntoView({ behavior: "smooth" }); }}>{t.dxEdit}</Button>
              <label className={`${buttonClass({ variant: "secondary" })} cursor-pointer focus-within:outline-2 focus-within:outline-civic`}>
                {m.photo ? t.dxPhotoChange : t.dxPhoto}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => void upload(m.id, e.currentTarget)} />
              </label>
              {m.photo && <Button variant="ghost" disabled={busy} onClick={() => void act(m.id, { action: "remove_photo" })}>{t.dxPhotoRemove}</Button>}
              <ConfirmAction variant="ghost" label={t.dxDelete} title={`${t.dxDelete}: ${m.name}`} body={t.dxDeleteBody} loading={busy} onConfirm={async () => { if (await act(m.id, { action: "delete" }) && editing?.id === m.id) setEditing(null); }} />
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted">{t.dxPhotoHint}</p>
      <MemberForm key={formKey} member={editing} ready={data.ready} done={() => { setEditing(null); setFormKey((k) => k + 1); }} />
    </section>
  );
}

function MemberForm({ member, ready, done }: { member: AdminMember | null; ready: boolean; done: () => void }) {
  const t = useT();
  const { send, busy } = useChange();
  const [name, setName] = useState(member?.name ?? "");
  const [role, setRole] = useState(member?.role ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [show, setShow] = useState(member?.show_email ?? false);
  const [tried, setTried] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (name.trim().length < 2 || role.trim().length < 2) return;
    if (await send("/admin/docs/team", { body: { id: member?.id ?? null, name, role, email: email.trim(), show_email: show && !!email.trim() } })) done();
  }
  return (
    <form id="dx-member" onSubmit={(e) => void submit(e)} noValidate className={BOX} aria-labelledby="dx-member-h">
      <h3 id="dx-member-h" className="jk-h3">{member ? t.dxEditMember : t.dxAddMember}</h3>
      <Input label={t.dxName} value={name} maxLength={120} error={tried && name.trim().length < 2 ? t.dxInvalid : undefined} onChange={(e) => setName(e.target.value)} />
      <Input label={t.dxRole} value={role} maxLength={160} error={tried && role.trim().length < 2 ? t.dxInvalid : undefined} onChange={(e) => setRole(e.target.value)} />
      <Input label={t.dxEmail} optional type="email" dir="ltr" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="h-5 w-5" checked={show && !!email.trim()} disabled={!email.trim()} onChange={(e) => setShow(e.target.checked)} />
        {t.dxShowEmail}
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={!ready}>{member ? t.dxSaveAccess : t.dxAddMember}</Button>
        {member && <Button variant="ghost" onClick={done}>{t.dxCancel}</Button>}
      </div>
    </form>
  );
}
