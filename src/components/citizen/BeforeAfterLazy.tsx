"use client";
import { useEffect, useRef, useState, type ComponentType } from "react";
import type { BeforeAfterLabels } from "./BeforeAfter";

type Props = { labels: BeforeAfterLabels; lang: "bn" | "en" };

/** The compare slider sits below the first screen, so its code loads when the frame is about to scroll into view (plain `import()`, no `next/dynamic`),
 * which keeps it out of the first-load JavaScript budget (tests/e2e/perf.spec.ts). The empty frame has the same box, so nothing jumps when it arrives. */
export default function BeforeAfterLazy(props: Props) {
  const [Real, setReal] = useState<ComponentType<Props> | null>(null);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => void import("./BeforeAfter").then((m) => setReal(() => m.default));
    const el = holder.current;
    if (!el || typeof IntersectionObserver === "undefined") { load(); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (Real) return <Real {...props} />;
  return <div ref={holder} aria-hidden className="jk-card relative aspect-[4/3] w-full overflow-hidden rounded-2xl sm:aspect-[7/3]" />;
}
