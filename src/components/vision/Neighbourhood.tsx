"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/categories";
import type { Neighbourhood as Scene, View } from "./scene";

const MODEL = "/illustrations/vision/neighbourhood.glb.gz";
export const POSTER = "/illustrations/vision/poster.webp";

export interface Labels {
  scene: string; hint: string; load: string; loading: string; failed: string; retry: string;
  play: string; pause: string; all: string; top: string; street: string; controls: string;
  report: string; close: string; posterAlt: string;
}

type State = "waiting" | "loading" | "ready" | "failed";

const button =
  "min-h-11 rounded-lg border border-black/10 bg-white/95 px-2 text-[0.8125rem] sm:px-3 sm:text-sm font-semibold text-[#164d36] shadow-sm focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic";

/**
 * The 3D view with a marker for each problem type; choosing one offers to report it. A still picture shows until the model
 * is ready. On a connection that asks to save data, nothing is downloaded until the person presses the button.
 */
export default function Neighbourhood({ labels, names }: { labels: Labels; names: [Category, string][] }) {
  const box = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [state, setState] = useState<State>("waiting");
  const [attempt, setAttempt] = useState(0);
  const [asked, setAsked] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [chosen, setChosen] = useState<[Category, string] | null>(null);

  useEffect(() => {
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving && !asked) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const abort = new AbortController();
    let made: Scene | null = null;
    (async () => {
      setState("loading");
      setPlaying(!still);
      try {
        const { createNeighbourhood } = await import("./scene");
        made = await createNeighbourhood({ url: MODEL, box: box.current!, playing: !still, signal: abort.signal });
        if (abort.signal.aborted) return made.dispose();
        scene.current = made;
        setState("ready");
      } catch {
        if (!abort.signal.aborted) setState("failed");
      }
    })();
    return () => {
      abort.abort();
      scene.current = null;
      made?.dispose();
    };
  }, [asked, attempt]);

  const ready = state === "ready";
  const toggle = () => { scene.current?.setPlaying(!playing); setPlaying(!playing); };
  const go = (v: View) => { setChosen(null); scene.current?.view(v); };

  return (
    <div className="space-y-2">
      <div
        ref={box}
        role="group"
        aria-label={labels.scene}
        className="relative h-[70svh] max-h-[44rem] min-h-80 w-full overflow-hidden rounded-2xl bg-[#bce4f3]"
      >
        {!ready && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={POSTER} alt={labels.posterAlt} width={960} height={576} className="absolute inset-0 size-full object-cover" />
            <div className="absolute inset-x-3 bottom-3 flex justify-center">
              <div role="status" className="max-w-md rounded-xl bg-white/95 px-4 py-2 text-center text-sm font-medium text-[#19352e] shadow">
                {state === "loading" && labels.loading}
                {state === "waiting" && <button type="button" className={button} onClick={() => setAsked(true)}>{labels.load}</button>}
                {state === "failed" && (
                  <span className="flex flex-col items-center gap-2">
                    {labels.failed}
                    <button type="button" className={button} onClick={() => setAttempt((n) => n + 1)}>{labels.retry}</button>
                  </span>
                )}
              </div>
            </div>
          </>
        )}

        {ready && names.map(([category, name]) => (
          <button
            key={category}
            type="button"
            data-pin={category}
            aria-pressed={chosen?.[0] === category}
            onClick={() => { setChosen([category, name]); scene.current?.focus(category); }}
            className="invisible absolute left-0 top-0 inline-flex min-h-11 items-center whitespace-nowrap rounded-2xl rounded-bl-sm bg-brick px-2.5 py-1 text-xs font-semibold text-white shadow-md focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-white aria-pressed:z-10 aria-pressed:bg-brick-dark sm:text-sm"
          >
            {name}
          </button>
        ))}

        {ready && (
          <div role="toolbar" aria-label={labels.controls} className="absolute inset-x-2 top-2 flex flex-wrap justify-end gap-1 sm:gap-1.5">
            <button type="button" className={button} onClick={toggle}>{playing ? `⏸ ${labels.pause}` : `▶ ${labels.play}`}</button>
            <button type="button" className={button} onClick={() => go("all")}>{labels.all}</button>
            <button type="button" className={button} onClick={() => go("top")}>{labels.top}</button>
            <button type="button" className={button} onClick={() => go("street")}>{labels.street}</button>
          </div>
        )}

        {ready && chosen && (
          <div className="absolute inset-x-3 bottom-3 z-20 mx-auto flex max-w-md items-center gap-2 rounded-xl bg-white p-3 text-[#19352e] shadow-lg">
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-snug">{chosen[1]}</p>
              <Link href={`/report?category=${chosen[0]}`} className="mt-1 inline-flex min-h-11 items-center rounded-lg bg-brick px-4 text-sm font-semibold text-white hover:bg-brick-dark">
                {labels.report}
              </Link>
            </div>
            <button type="button" aria-label={labels.close} className={`${button} self-start`} onClick={() => setChosen(null)}>✕</button>
          </div>
        )}
      </div>
      {ready && <p className="text-sm text-muted">{labels.hint}</p>}
    </div>
  );
}
