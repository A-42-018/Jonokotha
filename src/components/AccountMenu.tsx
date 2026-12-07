"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Labels = { account: string; signIn: string; signOut: string; signingOut: string; staff: string; admin: string; citizen: string };

/** The round account picture: the person's own Google/Facebook photo when there is one (and it loads), otherwise their initial. */
function Avatar({ src, letter, size }: { src: string | null; letter: string; size: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`${size} shrink-0 rounded-full bg-white object-cover ring-2 ring-white`} />;
  }
  // The initial is drawn by CSS (data-letter), so it is not part of the button text: WCAG 2.5.3 compares visible text with the accessible name.
  return <span aria-hidden data-letter={letter} className={`${size} flex shrink-0 items-center justify-center rounded-full bg-amber font-semibold uppercase text-ink ring-2 ring-white before:content-[attr(data-letter)]`} />;
}

export default function AccountMenu({ email, avatar = null, role, labels }: { email: string | null; avatar?: string | null; role: "citizen" | "staff" | "admin" | null; labels: Labels }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);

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
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/60 bg-white/10 p-1 pe-2 text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Avatar src={avatar} letter={email[0]} size="size-9 text-base" />
        <svg aria-hidden viewBox="0 0 20 20" className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 7.5 5 5 5-5" /></svg>
      </button>
      {open && (
        <div role="menu" className="absolute end-0 z-20 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 text-foreground shadow-lg">
          <div className="flex items-center gap-3">
            <Avatar src={avatar} letter={email[0]} size="size-10 text-lg" />
            <p className="min-w-0 truncate text-sm text-slate-600">{email}</p>
          </div>
          <p className="mt-2 inline-block rounded-full bg-teal/15 px-2 py-0.5 text-xs text-teal-strong">{role === "admin" ? labels.admin : role === "staff" ? labels.staff : labels.citizen}</p>
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={signOut}
            className="mt-3 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-start font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-civic"
          >
            {busy ? labels.signingOut : labels.signOut}
          </button>
        </div>
      )}
    </div>
  );
}
