"use client";
import { useEffect, useState, type ComponentType } from "react";
import { whenIdle } from "./whenIdle";

/** The offline banner and the queued-report sender have nothing to show or do at first paint, so they load once the page is idle (a plain `import()`),
 * outside the first-load JavaScript (tests/e2e/perf.spec.ts). Rendered inside the toast provider, which the sender needs. */
export default function ShellIdle() {
  const [Parts, setParts] = useState<ComponentType | null>(null);
  useEffect(() => {
    let off = false;
    const cancel = whenIdle(() => void import("./ShellIdleParts").then((m) => { if (!off) setParts(() => m.default); }, () => { /* offline: nothing to send yet */ }));
    return () => { off = true; cancel(); };
  }, []);
  return Parts ? <Parts /> : null;
}
