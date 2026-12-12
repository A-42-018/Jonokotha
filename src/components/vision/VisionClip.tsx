"use client";
import { useEffect, useRef, useState } from "react";
import { CLIP_PINS } from "./clip-pins";

/**
 * The home card's moving picture: a silent loop recorded from the /vision scene, with the problem marks drawn on top in the page's language.
 * It downloads nothing until it is on screen, and does not start by itself for people who ask for less motion or less data.
 */
export default function VisionClip({ names, play, pause }: { names: string[]; play: string; pause: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false); // the person pressed pause: scrolling back must not restart it
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = video.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) stopped.current = true;
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) el.pause();
      else if (!stopped.current) void el.play()?.catch(() => {}); // a browser may refuse to start it; the still picture stays
    }, { threshold: 0.25 });
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  const toggle = () => {
    const el = video.current!;
    stopped.current = playing;
    if (playing) el.pause();
    else void el.play()?.catch(() => {});
  };

  return (
    <div className="relative aspect-[5/3] self-center overflow-hidden">
      <video ref={video} muted loop playsInline preload="none" poster="/illustrations/vision/home-clip.webp" aria-hidden="true" tabIndex={-1}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="size-full object-cover">
        <source src="/illustrations/vision/home-clip.mp4" type="video/mp4" />
      </video>
      {/* decoration: the card's text says what the marks are, and every type is listed on /vision */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {CLIP_PINS.map((p, i) => (
          <span key={p.category} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <span className={`block whitespace-nowrap rounded-2xl rounded-bl-sm bg-brick px-2 py-0.5 text-[0.6875rem] font-semibold text-white shadow-md sm:text-sm ${playing ? "jk-clip-pin motion-reduce:animate-none" : ""}`} style={{ animationDelay: `${i * 1.5}s` }}>
              {names[i]}
            </span>
          </span>
        ))}
      </div>
      {/* above the card's stretched link, so pausing does not open the page */}
      <button type="button" onClick={toggle} aria-label={playing ? pause : play}
        className="absolute bottom-2 start-2 z-10 inline-flex size-11 items-center justify-center rounded-full border border-white/70 bg-black/55 text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic">
        <span aria-hidden="true">{playing ? "⏸" : "▶"}</span>
      </button>
    </div>
  );
}
