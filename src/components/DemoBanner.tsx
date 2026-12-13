"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { setDemoCookie } from "@/lib/demo-mode";

/** Staff workspaces have no sample data: in demo mode they still read the real thing, and the line says so. */
const STAFF = ["/office", "/admin", "/publish"];

/**
 * One slim line on every page while demo mode is on, so nobody mistakes example data for real reports.
 * Under 1024px it is text only: the demo list and exit are in the header tools panel.
 */
export default function DemoBanner({ text, short, staff, staffShort, gallery, exit }: { text: string; short: string; staff: string; staffShort: string; gallery: string; exit: string }) {
  const router = useRouter();
  const path = usePathname() ?? "/";
  const work = STAFF.some((p) => path === p || path.startsWith(`${p}/`));
  const link = "inline-flex min-h-6 items-center underline";
  return (
    <div role="region" aria-label={work ? staff : text} className="flex items-center justify-center gap-x-4 bg-amber px-3 py-0.5 text-center text-xs font-medium text-[#3b2a00] lg:text-sm">
      <span className="lg:hidden">{work ? staffShort : short}</span>
      <span className="hidden lg:inline">{work ? staff : text}</span>
      <span className="hidden shrink-0 items-center gap-3 lg:flex">
        <Link href="/demo" className={link}>{gallery}</Link>
        <button type="button" className={link} onClick={() => { setDemoCookie(false); router.push("/demo"); router.refresh(); }}>{exit}</button>
      </span>
    </div>
  );
}
