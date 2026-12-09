"use client";
import { useCallback, useEffect, useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import type { QueuedVideo } from "@/lib/media-queue";

const FLAG = "jonokotha:media-waiting";

/**
 * Videos kept on this phone (NT-V2): ones whose upload did not finish and ones saved with a report that is still waiting for signal. Shows nothing, and loads no
 * video code, unless the phone says one may be waiting. The send itself is quiet and automatic (QueueSync); this list is for looking, sending now and discarding.
 */
export default function WaitingVideos() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [items, setItems] = useState<QueuedVideo[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [pct, setPct] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    let may = false;
    try { may = localStorage.getItem(FLAG) === "1"; } catch { /* blocked */ }
    // The state is set only after an await, never in the same turn as the effect that calls this.
    const list = await (may ? import("@/lib/video-send").then((m) => m.listWaitingVideos(m.browserEnv())).catch(() => [] as QueuedVideo[]) : Promise.resolve([] as QueuedVideo[]));
    setItems(list);
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);                   // read after the page is up, not inside the effect itself
    window.addEventListener("online", load);
    window.addEventListener("jk-local-change", load);
    return () => { clearTimeout(first); window.removeEventListener("online", load); window.removeEventListener("jk-local-change", load); };
  }, [load]);

  async function sendNow(v: QueuedVideo, again: boolean) {
    if (!v.ref) return;
    if (!navigator.onLine) { toast("info", t.qStillOffline); return; }
    setBusy(v.id);
    try {
      const m = await import("@/lib/video-send");
      const env = m.browserEnv();
      if (again) await m.retryVideo(v.id, env);
      const out = await m.flushVideos(env, { only: v.id, manual: true, onProgress: (id, a, b) => setPct((p) => ({ ...p, [id]: b > 0 ? Math.round((a / b) * 100) : 0 })) });
      if (out.sent.length) toast("success", t.vpSent);
      else if (out.refused.some((r) => r.reason === "daily_limit")) toast("error", t.vpDailyLimit);
      else if (out.refused.length) toast("error", t.vdFailed);
      else toast("error", t.vpQueuedLater);
    } finally { setBusy(null); setPct({}); await load(); }
  }
  async function discard(v: QueuedVideo) {
    const m = await import("@/lib/video-send");
    await m.discardVideo(v.id, m.browserEnv());
    await load();
  }

  if (items.length === 0) return null;
  return (
    <Card title={t.vpWaitingTitle} tone="warning">
      <p className="mb-3 text-sm text-muted">{t.vpWaitingLead}</p>
      <ul className="space-y-3">
        {items.map((v) => (
          <li key={v.id} className="space-y-2 rounded-xl border border-line/40 bg-white p-3">
            <p className="break-words font-medium">{v.ref ? fillNum(t.vpWaitingItem, { sec: v.seconds, ref: v.ref }, lang) : fillNum(t.vpWaitingReport, { sec: v.seconds }, lang)}</p>
            {v.state === "rejected" && <Badge tone="danger" icon="!">{v.reason === "daily_limit" ? t.vpDailyLimit : t.vpWaitingRefused}</Badge>}
            {busy === v.id && pct[v.id] !== undefined && <p className="text-sm" role="status">{fillNum(t.vpUploadingPct, { pct: pct[v.id] }, lang)}</p>}
            <div className="flex flex-wrap gap-2">
              {v.ref && v.state === "waiting" && <Button variant="secondary" loading={busy === v.id} onClick={() => void sendNow(v, false)}>{t.vpSendNow}</Button>}
              {v.ref && v.state === "rejected" && <Button variant="secondary" loading={busy === v.id} onClick={() => void sendNow(v, true)}>{t.vpRetry}</Button>}
              <Button variant="ghost" disabled={busy === v.id} onClick={() => void discard(v)}>{t.vpDiscard}</Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
