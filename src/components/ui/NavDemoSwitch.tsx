"use client";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { cx, ringOnDark } from "./cx";
import { useT } from "./useT";
import { demoOnBrowser, setDemoCookie } from "@/lib/demo-mode";

const subscribe = (cb: () => void) => { window.addEventListener("jk-demo", cb); return () => window.removeEventListener("jk-demo", cb); };

/**
 * A small on/off switch for the simulated demo mode. Same cookie and event as the switch in Settings (DemoToggle), so all of them
 * always agree. The server snapshot is "off"; the browser corrects it after hydration.
 * `nav`: in the deep green header, beside the language switch (from 640px; the phone header has no room).
 * `hero`: a pill beside the date in the home hero, for phones, styled like the date chip so it works in light, dark and high contrast.
 */
export default function NavDemoSwitch({ variant = "nav", className = "" }: { variant?: "nav" | "hero"; className?: string }) {
  const t = useT();
  const router = useRouter();
  const on = useSyncExternalStore(subscribe, demoOnBrowser, () => false);
  const flip = () => { setDemoCookie(!on); window.dispatchEvent(new Event("jk-demo")); router.refresh(); };
  const hero = variant === "hero";
  return (
    <button type="button" role="switch" aria-checked={on} onClick={flip} title={t.navDemoHint}
      className={cx(
        "group inline-flex shrink-0 items-center gap-1.5 text-sm",
        hero
          ? "min-h-8 rounded-full border border-civic/20 bg-white/70 px-3 font-medium text-ink-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic"
          : cx("min-h-11 rounded-lg px-1.5", ringOnDark),
        className,
      )}>
      <span className={hero ? undefined : on ? "font-semibold text-white" : "text-white/75 group-hover:text-white"}>{t.navDemo}</span>
      <span aria-hidden="true" className={cx("relative h-4 w-7 shrink-0 rounded-full", on ? (hero ? "bg-civic" : "bg-amber/90") : (hero ? "bg-ink-2/30" : "bg-white/25 group-hover:bg-white/35"))}>
        <span className={cx("absolute top-0.5 size-3 rounded-full", on ? cx("start-[0.875rem]", hero ? "bg-white" : "bg-brand-deep") : "start-0.5 bg-white")} />
      </span>
    </button>
  );
}
