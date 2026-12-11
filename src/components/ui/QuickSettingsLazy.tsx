"use client";
import { useEffect, useState, type ComponentType } from "react";

/** The quick-settings tab floats over the page, so its code can arrive just after the page does without moving anything.
 * A plain `import()` (not `next/dynamic`), as in DaduLauncher, keeps it out of every page's first-load JavaScript (tests/e2e/perf.spec.ts). */
export default function QuickSettingsLazy() {
  const [Tab, setTab] = useState<ComponentType | null>(null);
  useEffect(() => { void import("./QuickSettings").then((m) => setTab(() => m.default), () => { /* offline: the same settings are on /settings */ }); }, []);
  return Tab ? <Tab /> : null;
}
