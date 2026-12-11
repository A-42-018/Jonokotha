"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Card from "@/components/ui/Card";
import ConfirmAction from "@/components/ui/ConfirmAction";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { api, ApiError } from "@/lib/api-client";
import type { DisasterMode } from "@/lib/disaster";
import { fmtDay, fmtNum } from "@/lib/format";

/** P5-7: the office's switch for flood and cyclone mode. Shows nothing where the database does not have it yet. */
export default function DisasterModeCard(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

const select = "min-h-11 w-full rounded-lg border border-line bg-white px-3";

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const cache = useQueryClient();
  const [kind, setKind] = useState<DisasterMode["kind"]>("flood");
  const [days, setDays] = useState(3);
  const [note, setNote] = useState("");
  const q = `?${new URLSearchParams({ constituency })}`;
  const status = useQuery({ queryKey: ["disaster-mode", constituency], queryFn: () => api<{ available: boolean; mode: DisasterMode | null }>(`/office/disaster-mode${q}`).then((r) => r.data), retry: false });
  const done = () => { toast("success", t.dmDone); void cache.invalidateQueries({ queryKey: ["disaster-mode", constituency] }); };
  const fail = (e: unknown) => toast("error", e instanceof ApiError && e.status === 403 ? t.ckoNoAccess : t.r1FailMsg);
  const start = useMutation({ mutationFn: () => api("/office/disaster-mode", { body: { constituency, kind, days, ...(note.trim() ? { note: note.trim() } : {}) } }), onSuccess: () => { setNote(""); done(); }, onError: fail });
  const stop = useMutation({ mutationFn: () => api(`/office/disaster-mode${q}`, { method: "DELETE" }), onSuccess: done, onError: fail });
  if (status.isError) return <p role="alert" className="text-sm text-muted">{t.dmTitle}: {t.r1FailMsg}</p>;
  if (!status.data?.available) return null;
  const mode = status.data.mode;
  const name = (k: DisasterMode["kind"]) => (k === "flood" ? t.dmFlood : t.dmCyclone);
  return (
    <Card as="section" title={t.dmTitle}>
      <div className="space-y-3">
        <p className="text-muted">{t.dmLead}</p>
        {mode ? (
          <>
            <p role="status" className="font-medium text-danger">{t.dmOnUntil.replace("{kind}", name(mode.kind)).replace("{date}", fmtDay(mode.ends_at, lang))}</p>
            <ConfirmAction label={t.dmStop} body={t.dmStopConfirm} variant="secondary" loading={stop.isPending} onConfirm={() => stop.mutateAsync()} />
          </>
        ) : (
          <>
            <label className="block space-y-1"><span className="font-medium">{t.dmKind}</span>
              <select className={select} value={kind} onChange={(e) => setKind(e.target.value as DisasterMode["kind"])}>
                <option value="flood">{t.dmFlood}</option>
                <option value="cyclone">{t.dmCyclone}</option>
              </select>
            </label>
            <label className="block space-y-1"><span className="font-medium">{t.dmDays}</span>
              <select className={select} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {[1, 3, 7, 14].map((d) => <option key={d} value={d}>{fmtNum(d, lang)}</option>)}
              </select>
            </label>
            <Textarea label={t.dmNote} optional rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            <ConfirmAction label={t.dmStart} body={t.dmStartConfirm} loading={start.isPending} onConfirm={() => start.mutateAsync()} />
          </>
        )}
      </div>
    </Card>
  );
}
