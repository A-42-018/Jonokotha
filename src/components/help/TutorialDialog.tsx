"use client";
import Link from "next/link";
import { useState } from "react";
import Dialog from "@/components/ui/Dialog";
import { useLang } from "@/components/ui/useLang";
import { TUTORIAL_TEXT, tutorialFile, type Tutorial } from "@/lib/tutorials";

/** Plays one tutorial over the page. The parent shows it only after a press, so a video is never downloaded by itself; closing it stops the sound. */
export default function TutorialDialog({ video, onClose, more = false }: { video: Tutorial; onClose: () => void; more?: boolean }) {
  const lang = useLang();
  const t = TUTORIAL_TEXT[lang];
  const [failed, setFailed] = useState(false);
  return (
    <Dialog open onClose={onClose} title={video.title[lang]}>
      <video
        src={tutorialFile(video.id)}
        aria-label={video.title[lang]}
        controls
        autoPlay
        playsInline
        onError={() => setFailed(true)}
        className="mx-auto block aspect-[9/16] max-h-[calc(100svh-13rem)] max-w-full rounded-xl bg-[#0b3d2e]"
      />
      {failed && <p role="alert" className="text-sm text-danger">{t.fail}</p>}
      {more && <Link href="/help#videos" onClick={onClose} className="inline-flex min-h-11 items-center text-civic underline">{t.all}</Link>}
    </Dialog>
  );
}
