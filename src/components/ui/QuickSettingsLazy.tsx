"use client";
import { useEffect, useState, type ComponentType } from "react";

/** Desktop only (phones use the header tools button). The quick-settings tab floats over the page, so its code can arrive just after the page does without moving anything.
 * A plain `import()` (not `next/dynamic`), as in DaduLauncher, keeps it out of every page's first-load JavaScript (tests/e2e/perf.spec.ts). */
export default function QuickSettingsLazy() {
  const [Tab, setTab] = useState<ComponentType | null>(null);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const load = () => { if (wide.matches) void import("./QuickSettings").then((m) => setTab(() => m.default), () => { /* offline: the same settings are on /settings */ }); };
    load();
    wide.addEventListener("change", load);
    return () => wide.removeEventListener("change", load);
  }, []);
  return Tab ? <Tab /> : null;
}
