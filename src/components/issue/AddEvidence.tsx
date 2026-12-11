"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import VideoPicker from "@/components/report/VideoPicker";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { api, ApiError } from "@/lib/api-client";
import { fillNum } from "@/lib/format";
import type { CheckedVideo } from "@/lib/video-client";

/**
 * Add a short video to a report the person already sent (NT-V2). Shown only to the person who filed it: the same reporter-only call that "who opened my report"
 * uses answers 401, 403 or 404 for everyone else, and then nothing is drawn. The video goes the same way as one sent with the report: straight to storage, in
 * chunks when the server allows it, and kept on the phone if there is no signal. It waits for office review like a photo.
 */
export default function AddEvidence({ refId, signedIn }: { refId: string; signedIn: boolean }) {
  if (!signedIn) return null;
  return <QueryProvider><Inner refId={refId} /></QueryProvider>;
}

function Inner({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [video, setVideo] = useState<CheckedVideo | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState<number | null>(null);
  // The same key and call as the openers card, so the browser asks once. Only the reporter gets an answer.
  const q = useQuery({
    queryKey: ["issue-openers", refId],
    queryFn: () => api<unknown>(`/issues/${encodeURIComponent(refId)}/openers`).then((r) => r.data),
    staleTime: 60_000,
    retry: (n, e) => !(e instanceof ApiError && [401, 403, 404].includes(e.status)) && n < 1,
  });
  if (q.isPending || q.isError) return null;

  async function send() {
    if (!video) return;
    if (!consent) { toast("error", t.vdNeedConsent); return; }
    setBusy(true); setPct(null);
    try {
      const m = await import("@/lib/video-send");
      const out = await m.sendVideoNow(refId, video, m.newVideoKey(), m.browserEnv(), { onProgress: (a, b) => setPct(b > 0 ? Math.round((a / b) * 100) : null) });
      if (out.kind === "sent") { toast("success", t.vpSent); setVideo(null); setConsent(false); }
      else if (out.kind === "queued") { toast("info", t.vpQueuedLater); setVideo(null); setConsent(false); }
      else if (out.kind === "not_saved") toast("error", t.vpNotSaved);
      else toast("error", out.reason === "daily_limit" ? t.vpDailyLimit : out.reason === "off" ? t.vdOff : t.vdFailed);
    } catch { toast("error", t.vdFailed); }
    setBusy(false); setPct(null);
  }

  return (
    <Card title={t.vpAddTitle}>
      <p className="mb-3 text-sm text-muted">{t.vpAddLead}</p>
      <VideoPicker t={t} lang={lang} video={video} consent={consent} onVideo={setVideo} onConsent={setConsent} />
      {video && <div className="mt-3"><Button loading={busy} onClick={() => void send()}>{busy ? (pct !== null ? fillNum(t.vpUploadingPct, { pct }, lang) : t.vdUploading) : t.vpSendNow}</Button></div>}
    </Card>
  );
}
