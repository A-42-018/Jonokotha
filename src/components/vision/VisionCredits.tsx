"use client";
import { useRef } from "react";

/** One outside model: [name, author, source link]. The licence is the same for all three (CC BY 4.0). Kept in step with docs/vision/CREDITS.md. */
const CREDITS = [
  ["Coconut Palm", "evolveduk", "https://sketchfab.com/3d-models/coconut-palm-26e787f2ff2e4c0fb004c3b0210805a3"],
  ["Rickshaw", "Indian theft auto", "https://sketchfab.com/3d-models/rickshaw-cf0ed3955bea45119ccacde916a6d54a"],
  ["Modern LED Solar Street Light FREE Low Poly", "LordSamueliSolo / Lady Lion Studios", "https://sketchfab.com/3d-models/modern-led-solar-street-light-free-low-poly-1a7b3b671f1149268af9aab207e3fbee"],
] as const;
const LICENCE_URL = "https://creativecommons.org/licenses/by/4.0/";

/**
 * The credit for the three outside 3D models in the scene. Their licence (CC BY 4.0) requires the author's credit, a link to the licence and a note that
 * we changed them, wherever the scene is shown, so this must stay on the page (docs/vision/CREDITS.md). It is a quiet text link that opens a small dialog
 * (Escape closes it, focus returns to the link) so it does not compete with the type buttons.
 */
export default function VisionCredits({ labels }: { labels: { link: string; title: string; licence: string; close: string } }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
        className="inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-2 hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic"
      >
        {labels.link}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="vision-credits-title"
        onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}
        className="mx-auto mb-0 mt-auto max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-0 text-foreground jk-lift backdrop:bg-black/40 backdrop:backdrop-blur-sm sm:m-auto sm:rounded-3xl"
      >
        <div className="space-y-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id="vision-credits-title" className="text-lg font-semibold">{labels.title}</h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label={labels.close}
              className="-me-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-civic"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <ul lang="en" className="space-y-3 text-[0.9375rem]">
            {CREDITS.map(([name, author, href]) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">{name}</a>
                <span className="block text-muted">{author}</span>
              </li>
            ))}
          </ul>
          <p className="text-[0.9375rem] text-muted">
            {labels.licence}: <a href={LICENCE_URL} target="_blank" rel="noopener noreferrer" lang="en" className="underline underline-offset-2">CC BY 4.0</a>
          </p>
        </div>
      </dialog>
    </>
  );
}
