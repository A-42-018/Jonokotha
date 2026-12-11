"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { changeLink, fetchLinkState, LINK_KINDS, type LinkKind } from "@/lib/idea-links-api";
import { saveError } from "./Boundary";

/** Link an idea to a consultation, poll or budget option of its own area. The database checks that the target is public and in the area; every change is audited. */
export default function IdeaLinksOffice({ idea }: { idea: string }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const key = ["idea-links", idea];
  const q = useQuery({ queryKey: key, queryFn: () => fetchLinkState(idea), retry: false });
  const [kind, setKind] = useState<LinkKind>("consultation");
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const done = (msg: string) => () => { toast("success", msg); setTarget(""); setNote(""); void qc.invalidateQueries({ queryKey: key }); void qc.invalidateQueries({ queryKey: ["idea-journey"] }); };
  const add = useMutation({ mutationFn: () => changeLink(idea, { action: "add", kind, target_ref: target, note: note.trim() || undefined }), onSuccess: done(t.fpIlAdded), onError: (e) => toast("error", saveError(t, e)) });
  const remove = useMutation({ mutationFn: (l: { kind: LinkKind; target_ref: string }) => changeLink(idea, { action: "remove", ...l }), onSuccess: done(t.fpIlRemoved), onError: (e) => toast("error", saveError(t, e)) });
  const kindLabel = (k: LinkKind) => t[`fpJyKind_${k}` as "fpJyKind_poll"];
  if (q.isPending) return null;
  if (q.isError || !q.data?.available) return q.isError && !(q.error as { status?: number })?.status ? null : <p className="text-sm text-muted">{t.fpIlNotOn}</p>;
  const choices = q.data.choices?.[kind] ?? [];
  const title = (k: LinkKind, ref: string) => q.data!.choices?.[k]?.find((c) => c.ref === ref)?.title ?? ref;
  return (
    <section aria-label={t.fpIlTitle} className="space-y-2 border-t border-line pt-3">
      <h3 className="font-medium">{t.fpIlTitle}</h3>
      <p className="text-sm text-muted">{t.fpIlLead}</p>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (target) add.mutate(); }}>
        <Select label={t.fpIlKind} value={kind} onChange={(e) => { setKind(e.target.value as LinkKind); setTarget(""); }} options={LINK_KINDS.map((k) => ({ value: k, label: kindLabel(k) }))} />
        {choices.length === 0 ? <p className="text-sm text-muted">{t.fpIlNoChoices}</p> : (
          <Select label={t.fpIlTarget} value={target} onChange={(e) => setTarget(e.target.value)} options={[{ value: "", label: "—" }, ...choices.map((c) => ({ value: c.ref, label: c.title }))]} />
        )}
        <Input label={t.fpIlNote} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} optional />
        <Button type="submit" variant="secondary" disabled={!target || add.isPending}>{t.fpIlAdd}</Button>
      </form>
      <h4 className="text-sm font-medium">{t.fpIlLinked}</h4>
      {q.data.links.length === 0 ? <p className="text-sm text-muted">{t.fpIlNoneLinked}</p> : (
        <ul className="space-y-1">
          {q.data.links.map((l) => (
            <li key={`${l.kind}-${l.target_ref}-${l.option_position ?? 0}`} className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 break-words"><span className="text-muted">{kindLabel(l.kind)}: </span>{title(l.kind, l.target_ref)}</span>
              <Button variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(l)}>{t.fpIlRemove}<span className="sr-only">: {title(l.kind, l.target_ref)}</span></Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
