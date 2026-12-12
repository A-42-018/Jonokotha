"use client";
import { usePathname } from "next/navigation";
import { useRef, useState, type ComponentType } from "react";

/** The panel (avatar, chat, voice) loads only when someone calls Dadu: a click costs a request, an untouched page costs almost nothing.
 * A plain `import()` in the click handler (not `next/dynamic`) so the loader runtime is not added to every page's first-load JavaScript (tests/e2e/perf.spec.ts). */
type PanelProps = { page: string; onClose: () => void };

/** Pages where a floating button would be in the way: typing flows, sign-in, and the staff and developer areas. */
const HIDDEN = ["/report", "/login", "/mfa", "/office", "/admin", "/dev"];

export default function DaduLauncher({ label, short }: { label: string; short: string }) {
  const path = usePathname() ?? "/";
  const [Panel, setPanel] = useState<ComponentType<PanelProps> | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  if (HIDDEN.some((p) => path === p || path.startsWith(`${p}/`))) return null;
  return (
    <>
      <button ref={btn} data-dadu-launcher type="button" aria-label={`${short}: ${label}`} aria-expanded={!!Panel} aria-haspopup="dialog" onClick={() => void import("./DaduPanel").then((m) => setPanel(() => m.default))}
        className="fixed bottom-[6.5rem] end-3 z-40 inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-white bg-civic px-4 text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic lg:bottom-6">
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2A1E1A" /><ellipse cx="12" cy="13" rx="7.5" ry="8.5" fill="#C9906A" /><path d="M4.5 12 Q4 3 13 4 Q20 4.5 19.5 12.5 Q18 8 15 6.8 Q11 11 4.5 12Z" fill="#2A1E1A" /><circle cx="12" cy="9.6" r="0.9" fill="#C73A2E" /><circle cx="9" cy="13" r="1.1" fill="#2B2018" /><circle cx="15" cy="13" r="1.1" fill="#2B2018" /><path d="M9.5 17 Q12 19 14.5 17" fill="none" stroke="#8E2F3A" strokeWidth="1.3" strokeLinecap="round" /><circle cx="19" cy="6" r="2.6" fill="#F4A236" /></svg>
        <span className="hidden sm:inline">{short}</span>
      </button>
      {Panel && <Panel page={path} onClose={() => { setPanel(null); btn.current?.focus(); }} />}
    </>
  );
}
