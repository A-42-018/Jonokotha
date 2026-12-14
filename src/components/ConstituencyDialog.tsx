"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveConstituency, type Area } from "@/lib/constituency";
import { api } from "@/lib/api-client";
import type { AreaMatch } from "@/lib/geo";
import { fmtNum } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import Button from "@/components/ui/Button";
import { fill } from "@/components/ui/cx";

export type Labels = { open: string; choose: string; title: string; hint: string; current?: string; sample: string; close: string; none: string; searchLabel: string; searchHint: string; noResults: string; error: string; searching: string; seat: string; vacant: string; ls: { btn: string; busy: string; privacy: string; denied: string; unsupported: string; failed: string; outside: string; foundSeat: string; foundDistrict: string; or: string } };

export default function ConstituencyDialog({ selected, lang, labels, openCount }: { selected: Area; lang: Lang; labels: Labels; openCount: number }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const current = selected;
  const [q, setQ] = useState("");
  const [results, setResults] = useState<AreaMatch[] | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  // "Find my seat from my location": ask the browser once, send the point to the server for this one lookup, show the seat or the district's seats.
  type Located = { method: "boundary" | "district" | "none"; seat: AreaMatch | null; district: { name_bn: string; name_en: string } | null; seats: AreaMatch[] };
  const [loc, setLoc] = useState<"idle" | "busy" | "denied" | "unsupported" | "failed">("idle");
  const [located, setLocated] = useState<Located | null>(null);
  function locate() {
    setLocated(null);
    if (!("geolocation" in navigator)) { setLoc("unsupported"); return; }
    setLoc("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        api<Located>(`/constituencies/locate?${new URLSearchParams({ lat: p.coords.latitude.toFixed(5), lng: p.coords.longitude.toFixed(5) })}`)
          .then((r) => { setLocated(r.data); setLoc("idle"); })
          .catch(() => setLoc("failed"));
      },
      (e) => setLoc(e.code === e.PERMISSION_DENIED ? "denied" : "failed"),
      { timeout: 10_000, maximumAge: 300_000 },
    );
  }

  // The shell counts each request to open; the first one arrives with the mount of this lazily loaded part.
  useEffect(() => { if (openCount > 0 && !dialog.current?.open) dialog.current?.showModal(); }, [openCount]);

  const searchable = q.trim().length >= 2 || /^[0-9০-৯]$/.test(q.trim());
  const shown = searchable ? results : null;
  // Search the 300 seats as the person types (waits 250 ms after the last key; ignores slow answers that arrive late).
  useEffect(() => {
    if (!searchable) return;
    const term = q.trim();
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      setState("loading");
      api<AreaMatch[]>(`/constituencies/search?${new URLSearchParams({ q: term })}`, { signal: ctl.signal })
        .then((r) => { setResults(r.data); setState("idle"); })
        .catch((e) => { if (!ctl.signal.aborted) { setResults(null); setState("error"); void e; } });
    }, 250);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [q, searchable]);

  function choose(id: string) {
    saveConstituency(id);
    dialog.current?.close();
    router.refresh();
  }

  // A large tap target: seat name, then its number and district; a mint row with a tick when it is the current seat.
  const seatRow = (c: AreaMatch) => {
    const district = lang === "bn" ? c.district_bn ?? c.district : c.district;
    const sub = [c.seat_no ? `${labels.seat} ${fmtNum(c.seat_no, lang)}` : "", district ?? ""].filter(Boolean).join(" · ");
    return (
    <li key={c.key}>
      <button
        type="button"
        onClick={() => choose(c.key)}
        aria-pressed={c.key === current.id}
        className="jk-cp-row flex min-h-14 w-full items-center justify-between gap-2 px-4 py-2 text-start text-foreground transition-colors hover:bg-civic/10 aria-pressed:bg-[#dff3ea] focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-civic"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{lang === "bn" ? c.name_bn : c.name_en}</span>
          {sub ? <span className="block truncate text-[0.9375rem] text-ink-2">{sub}</span> : null}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {c.seat_status === "vacant" && <span className="rounded-full bg-white px-2 py-0.5 text-sm text-ink">{labels.vacant}</span>}
          {c.key === current.id && <svg aria-hidden viewBox="0 0 24 24" className="size-5 text-civic" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
        </span>
      </button>
    </li>
    );
  };
  // Rows sit in one bordered list card with thin lines between, like a dropdown.
  const listCls = "jk-cp-list divide-y divide-slate-200 overflow-hidden overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-md";

  return (
    <>
      <dialog
        ref={dialog}
        aria-labelledby="cp-title"
        onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}
        // Phones: a bottom sheet. From sm: a centred card.
        className="mx-auto mb-0 mt-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-0 text-foreground jk-lift backdrop:bg-black/40 backdrop:backdrop-blur-sm sm:m-auto sm:max-h-[90dvh] sm:rounded-3xl"
      >
        <div className="space-y-5 p-5 sm:p-6">
          <span aria-hidden className="mx-auto -mt-1 block h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 id="cp-title" className="jk-h2">{labels.title}</h2>
              <p className="text-ink-2">{labels.hint}</p>
              {labels.current && (
                <p className="jk-cp-current !mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#dff3ea] px-3 py-1.5 text-[0.9375rem] font-medium text-foreground">
                  <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 text-civic" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
                  {fill(labels.current, { name: lang === "bn" ? current.nameBn : current.nameEn })}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label={labels.close}
              className="-me-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-civic"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>

          <section className="space-y-2">
            <Button full size="lg" loading={loc === "busy"} onClick={locate} className="jk-cta jk-cta-green" icon={<svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2" fill="currentColor" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>}>{loc === "busy" ? labels.ls.busy : labels.ls.btn}</Button>
            <p className="flex items-start gap-1.5 text-[0.9375rem] text-ink-2">
              <svg aria-hidden viewBox="0 0 24 24" className="mt-1 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
              {labels.ls.privacy}
            </p>
            <div aria-live="polite" className="space-y-2">
              {loc === "denied" && <p className="rounded-xl bg-amber/15 p-3">{labels.ls.denied}</p>}
              {loc === "unsupported" && <p className="rounded-xl bg-amber/15 p-3">{labels.ls.unsupported}</p>}
              {loc === "failed" && <p className="rounded-xl bg-amber/15 p-3">{labels.ls.failed}</p>}
              {located?.method === "none" && <p className="rounded-xl bg-amber/15 p-3">{labels.ls.outside}</p>}
              {located?.method === "boundary" && located.seat && (
                <>
                  <p className="font-semibold">{labels.ls.foundSeat}</p>
                  <ul className={listCls}>{seatRow(located.seat)}</ul>
                </>
              )}
              {located?.method === "district" && located.district && (
                <>
                  {/* A calm note, not a bold block: icon, a mint edge, normal weight and roomy lines; set apart from the privacy line above. */}
                  <p className="jk-cp-note !mt-4 flex items-start gap-2.5 rounded-xl border-s-4 border-civic bg-civic/10 px-3.5 py-3 leading-relaxed text-foreground">
                    <svg aria-hidden viewBox="0 0 24 24" className="mt-1 size-5 shrink-0 text-civic" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
                    <span>{fill(labels.ls.foundDistrict, { district: lang === "bn" ? located.district.name_bn : located.district.name_en })}</span>
                  </p>
                  <ul className={`${listCls} max-h-[40dvh]`}>{located.seats.map((s) => seatRow({ ...s, district_bn: located.district?.name_bn }))}</ul>
                </>
              )}
            </div>
          </section>

          <div aria-hidden className="flex items-center gap-3 text-[0.9375rem] text-muted">
            <span className="h-px flex-1 bg-slate-200" />{labels.ls.or}<span className="h-px flex-1 bg-slate-200" />
          </div>

          <section className="space-y-2">
            <label htmlFor="cp-search" className="block font-semibold">{labels.searchLabel}</label>
            <div className="relative">
              <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
              <input
                id="cp-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" inputMode="search"
                aria-describedby="cp-hint" className="min-h-12 w-full rounded-xl border-2 border-line/70 bg-white ps-11 pe-3.5 text-base text-foreground focus:border-civic focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-civic"
              />
            </div>
            <p id="cp-hint" className="text-[0.9375rem] text-muted">{labels.searchHint}</p>
            <div aria-live="polite" className="text-ink-2">
              {searchable && state === "loading" && labels.searching}
              {searchable && state === "error" && labels.error}
              {searchable && state === "idle" && shown && shown.length === 0 && labels.noResults}
            </div>
            {(shown ?? []).length > 0 && <ul className={`${listCls} max-h-[40dvh]`}>{(shown ?? []).map(seatRow)}</ul>}
          </section>
        </div>
      </dialog>
    </>
  );
}
