"use client";
import { useEffect, useRef, useState, type ComponentType } from "react";

type Props = { names: string[]; play: string; pause: string };

/** The home card's clip is usually below the first screen, so its code loads when the card is about to scroll into view (a plain `import()`), outside the
 * first-load JavaScript (tests/e2e/perf.spec.ts). Until then the same box shows the clip's still picture, so nothing jumps when it arrives. */
export default function VisionClipLazy(props: Props) {
  const [Real, setReal] = useState<ComponentType<Props> | null>(null);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => void import("./VisionClip").then((m) => setReal(() => m.default), () => { /* offline: the still picture stays */ });
    const el = holder.current;
    if (!el || typeof IntersectionObserver === "undefined") { load(); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (Real) return <Real {...props} />;
  return (
    <div ref={holder} className="relative aspect-[5/3] self-center overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/illustrations/vision/home-clip.webp" alt="" aria-hidden="true" className="size-full object-cover" />
    </div>
  );
}
