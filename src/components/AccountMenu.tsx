"use client";
import { useEffect, useRef, useState, type ComponentType } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Labels = { account: string; signIn: string; signOut: string; signingOut: string; staff: string; admin: string; citizen: string; profile: string; settings: string; office: string; menu: string };
export type AccountPanelProps = { email: string; avatar: string | null; role: "citizen" | "staff" | "admin" | null; labels: Labels; roleText?: string | null; work?: { href: string; label: string } | null; busy: boolean; onClose: () => void; onSignOut: () => void };

/** The round account picture: the person's own Google/Facebook photo when there is one (and it loads), otherwise their initial. */
export function Avatar({ src, letter, size }: { src: string | null; letter: string; size: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`${size} shrink-0 rounded-full bg-white object-cover ring-2 ring-white`} />;
  }
  // The initial is drawn by CSS (data-letter), so it is not part of the button text: WCAG 2.5.3 compares visible text with the accessible name.
  return <span aria-hidden data-letter={letter} className={`${size} flex shrink-0 items-center justify-center rounded-full bg-amber font-semibold uppercase text-ink ring-2 ring-white before:content-[attr(data-letter)]`} />;
}

export default function AccountMenu({ email, avatar = null, role, labels, roleText = null, work = null }: { email: string | null; avatar?: string | null; role: "citizen" | "staff" | "admin" | null; labels: Labels; roleText?: string | null; /** Replaces the "office" entry for a job with another home (a publisher). */ work?: { href: string; label: string } | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [Panel, setPanel] = useState<ComponentType<AccountPanelProps> | null>(null);
  // A plain `import()` (as in DaduLauncher): the drop-down's code is fetched the first time the button is touched or focused.
  const load = () => { if (!Panel) void import("./AccountMenuPanel").then((m) => setPanel(() => m.default), () => setOpen(false)); };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  if (!email) {
    return (
      <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg border-2 border-white bg-white px-2.5 font-medium text-civic min-[360px]:px-3 hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
        {labels.signIn}
      </Link>
    );
  }

  async function signOut() {
    setBusy(true);
    // Loaded on demand: the Supabase client is ~70 KB and only signing out needs it here.
    const { supabaseBrowser } = await import("@/lib/supabase/client");
    await supabaseBrowser().auth.signOut();
    setBusy(false);
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${labels.account}: ${email}`}
        onPointerEnter={load}
        onFocus={load}
        onClick={() => { load(); setOpen((v) => !v); }}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg p-1 text-white sm:pe-2 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Avatar src={avatar} letter={email[0]} size="size-9 text-base" />
        <svg aria-hidden viewBox="0 0 20 20" className={`size-4 max-sm:hidden transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 7.5 5 5 5-5" /></svg>
      </button>
      {open && Panel && <Panel email={email} avatar={avatar} role={role} labels={labels} roleText={roleText} work={work} busy={busy} onClose={() => setOpen(false)} onSignOut={signOut} />}
    </div>
  );
}
