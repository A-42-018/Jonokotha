"use client";
import { useRef, useState } from "react";
import { fillNum } from "@/lib/format";
import { type Dict, type Lang } from "@/lib/i18n";
import { checkVideo, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, VIDEO_TYPES, type CheckedVideo } from "@/lib/video-client";
import Button from "../ui/Button";
import Card from "../ui/Card";

/**
 * Video evidence beside the photo button (WP 17a). One video, checked on the phone for size, real type and length; it is sent only after the
 * report itself, and only when the person has ticked the consent line. It stays private to the person and the office until the office approves it.
 */
export default function VideoPicker({ t, lang, video, consent, onVideo, onConsent }: {
  t: Dict; lang: Lang; video: CheckedVideo | null; consent: boolean; onVideo: (v: CheckedVideo | null) => void; onConsent: (v: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>("");
  const mb = MAX_VIDEO_BYTES / 1_000_000;

  async function pick(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    setBusy(true); setProblem("");
    const r = await checkVideo(f);
    setBusy(false);
    if (input.current) input.current.value = "";
    if ("problem" in r) {
      setProblem(r.problem === "type" ? t.vdErrType : r.problem === "size" ? fillNum(t.vdErrSize, { mb }, lang) : r.problem === "long" ? fillNum(t.vdErrLong, { sec: MAX_VIDEO_SECONDS }, lang) : t.vdErrRead);
      return;
    }
    onVideo(r.video); onConsent(false);
  }

  return (
    <Card as="div" className="space-y-3">
      <h3 className="jk-h3">{t.vdTitle}</h3>
      <p className="text-sm text-muted">{t.vdLead}</p>
      <p className="text-sm text-muted">{fillNum(t.vdLimits, { sec: MAX_VIDEO_SECONDS, mb }, lang)}</p>
      <input ref={input} type="file" accept={VIDEO_TYPES.join(",")} hidden onChange={(e) => void pick(e.target.files)} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<span aria-hidden>🎥</span>} loading={busy} onClick={() => input.current?.click()}>{video ? t.vdChange : t.vdAdd}</Button>
        {video && <Button variant="ghost" onClick={() => { onVideo(null); onConsent(false); }}>{t.vdRemove}</Button>}
      </div>
      <div aria-live="polite">{problem && <p role="alert" className="text-sm text-danger">{problem}</p>}</div>
      {video && (
        <div className="space-y-2">
          <p className="text-sm">{fillNum(t.vdChosen, { sec: video.seconds, mb: Math.max(0.1, Math.round(video.file.size / 100_000) / 10) }, lang)}</p>
          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-5" checked={consent} onChange={(e) => onConsent(e.target.checked)} />
            <span>{t.vdConsent}</span>
          </label>
          <p className="text-sm text-muted">{t.vdVisibility}</p>
          <p className="text-sm text-muted">{t.vdRetention}</p>
        </div>
      )}
    </Card>
  );
}
