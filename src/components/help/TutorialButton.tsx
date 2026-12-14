"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { cx, focusRing } from "@/components/ui/cx";
import { useLang } from "@/components/ui/useLang";
import { TUTORIAL_TEXT, tutorialById, tutorialFile } from "@/lib/tutorials";
import PlayMark from "./PlayMark";

const TutorialDialog = dynamic(() => import("./TutorialDialog"), { ssr: false });

/** "Watch the video" at the top of a page. Without JavaScript it is a plain link to the video file. */
export default function TutorialButton({ id, className }: { id: string; className?: string }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const video = tutorialById(id);
  if (!video) return null;
  const t = TUTORIAL_TEXT[lang];
  return (
    <div className={cx("flex justify-end print:hidden", className)}>
      <a
        href={tutorialFile(id)}
        onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setOpen(true); }}
        aria-label={`${t.watch}: ${video.title[lang]}`}
        className={cx("inline-flex min-h-11 items-center gap-2 rounded-full border border-civic/30 bg-white py-1 pe-4 ps-1.5 text-sm font-semibold text-civic", focusRing)}
      >
        <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-[#c2410c] text-white"><PlayMark className="ms-0.5 size-4" /></span>
        {t.watch}
      </a>
      {open && <TutorialDialog video={video} onClose={() => setOpen(false)} more={video.for === "citizen"} />}
    </div>
  );
}
