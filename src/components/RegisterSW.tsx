"use client";
import { useEffect, useState, type ComponentType } from "react";

type Stash = Event & { prompt?: () => Promise<void> };
declare global { interface Window { __jkInstallEvent?: Stash } }

/** Registers the service worker. The install banner (about 1 KB gzip) loads with a plain `import()` once the page is idle, so it is not part of the
 * first-load JavaScript budget (tests/e2e/perf.spec.ts). A `beforeinstallprompt` that fires before it arrives is kept on `window` and read by the banner. */
export default function RegisterSW() {
  const [Prompt, setPrompt] = useState<ComponentType | null>(null);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID ?? "dev"}`);
    const keep = (e: Event) => { e.preventDefault(); window.__jkInstallEvent = e as Stash; };
    window.addEventListener("beforeinstallprompt", keep);
    let off = false;
    const load = () => void import("./InstallPrompt").then((m) => { if (!off) setPrompt(() => m.default); });
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const timer = idle ? idle(load) : window.setTimeout(load, 1500);
    return () => { off = true; window.removeEventListener("beforeinstallprompt", keep); if (!idle) clearTimeout(timer); };
  }, []);
  return Prompt ? <Prompt /> : null;
}
