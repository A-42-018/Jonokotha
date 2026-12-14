"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { cx, focusRing } from "@/components/ui/cx";
import { useLang } from "@/components/ui/useLang";
import { fmtNum } from "@/lib/format";
import { TUTORIAL_TEXT, tutorialById, tutorialCover, tutorialFile, type Tutorial } from "@/lib/tutorials";
import PlayMark from "./PlayMark";

const TutorialDialog = dynamic(() => import("./TutorialDialog"), { ssr: false });

/** A row of tutorial covers. Only the small covers load, and those only when they come near the screen; a video loads after a press. */
export default function TutorialGrid({ ids }: { ids: string[] }) {
  const lang = useLang();
  const t = TUTORIAL_TEXT[lang];
  const [open, setOpen] = useState<Tutorial | null>(null);
  const items = ids.map(tutorialById).filter((x): x is Tutorial => !!x);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {items.map((v) => (
          <li key={v.id}>
            <a
              href={tutorialFile(v.id)}
              onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setOpen(v); }}
              aria-label={`${t.play}: ${v.title[lang]}`}
              className={cx("group block h-full overflow-hidden rounded-xl border border-slate-200 bg-white", focusRing)}
            >
              <img src={tutorialCover(v.id)} alt="" width={360} height={360} loading="lazy" decoding="async" className="block aspect-square w-full bg-[#0b3d2e] object-cover" />
              <span className="flex items-start gap-2 p-2.5">
                <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#c2410c] text-white"><PlayMark className="ms-0.5 size-4" /></span>
                <span className="min-w-0">
                  <span className="block font-semibold text-civic group-hover:underline">{v.title[lang]}</span>
                  <span className="block text-sm text-muted">{t.time.replace("{m}", fmtNum(Math.floor(v.seconds / 60), lang)).replace("{s}", fmtNum(v.seconds % 60, lang))}</span>
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {open && <TutorialDialog video={open} onClose={() => setOpen(null)} />}
    </>
  );
}
