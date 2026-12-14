"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { countryName } from "@/lib/country";
import { findPlaces, type Found } from "@/lib/geocode";
import { inCountry, searchPlaces, type Pin } from "@/lib/places";

const PinMap = dynamic(() => import("./PinMap"), { ssr: false });

/**
 * Location helpers for the report wizard: area search, "use my location" (only on click, explicit permission),
 * tap-to-place pin. The area text field below stays the required, always-available fallback.
 */
export default function LocationPicker({ pin, onPin, onArea }: { pin?: Pin; onPin: (p?: Pin) => void; onArea: (name: string) => void }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState<Pin>();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const results = searchPlaces(q, lang);
  // The map search runs only when the button (or Enter) is pressed, never while typing.
  const [online, setOnline] = useState<{ state: "idle" | "busy" | "done" | "fail"; items: Found[] }>({ state: "idle", items: [] });
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  function change(v: string) {
    abort.current?.abort();
    setOnline({ state: "idle", items: [] });
    setQ(v);
  }

  async function find() {
    const text = q.trim();
    if (!text || online.state === "busy") return;
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setOnline({ state: "busy", items: [] });
    try {
      const items = await findPlaces(text, lang, ctl.signal);
      if (!ctl.signal.aborted) setOnline({ state: "done", items });
    } catch {
      if (!ctl.signal.aborted) setOnline({ state: "fail", items: [] });
    }
  }

  function choose(label: string, at: Pin) {
    abort.current?.abort();
    onArea(label);
    setFocus({ lat: at.lat, lng: at.lng });
    setOpen(true);
    setQ("");
    setOnline({ state: "idle", items: [] });
  }

  function place(p: Pin) {
    if (!inCountry(p)) { setMsg(t.lpOutside.replace("{country}", countryName(lang))); return; }
    setMsg("");
    onPin(p);
  }

  function locate() {
    if (!navigator.geolocation) { setMsg(t.lpUnavailable); return; }
    setBusy(true);
    setMsg("");
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(false); const c = { lat: p.coords.latitude, lng: p.coords.longitude }; setOpen(true); setFocus(c); place(c); },
      () => { setBusy(false); setMsg(t.lpDenied); },
      { timeout: 10_000, enableHighAccuracy: true },
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t.lpNote}</p>
      <Input
        label={t.lpSearch}
        type="search"
        hint={`${t.lpSearchHint} ${t.srBanglish}`}
        value={q}
        onChange={(e) => change(e.target.value)}
        // Enter here must not send the whole report form; it runs the map search instead.
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void find(); } }}
      />
      {q.trim() && (
        <div aria-live="polite" className="space-y-2">
          {results.length > 0 && (
            <>
              <p className="sr-only">{fillNum(t.lpResults, { n: results.length }, lang)}</p>
              <ul className="flex flex-wrap gap-2">
                {results.map((p) => (
                  <li key={p.id}>
                    <Button variant="secondary" onClick={() => choose(p[lang], p)}>{p[lang]}</Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {results.length === 0 && online.state === "idle" && <p className="text-sm text-muted">{t.lpNotListed}</p>}
          {online.items.length > 0 && (
            <>
              <p className="sr-only">{fillNum(t.lpResults, { n: online.items.length }, lang)}</p>
              <ul className="flex flex-col gap-2">
                {online.items.map((p) => (
                  <li key={p.id}>
                    <Button variant="secondary" className="h-auto min-h-11 w-full justify-start py-2 text-start" onClick={() => choose(p.label, p)}>{p.label}</Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {online.state === "done" && online.items.length === 0 && results.length === 0 && <p className="text-sm text-muted">{t.lpNoPlace}</p>}
          {online.state === "fail" && <p role="status" className="text-sm text-danger">{t.lpFindFail}</p>}
          <div className="space-y-1">
            <Button variant={results.length === 0 ? "primary" : "secondary"} loading={online.state === "busy"} onClick={() => void find()}>{online.state === "busy" ? t.lpFinding : t.lpFind}</Button>
            <p className="text-xs text-muted">{t.lpFindNote}</p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={busy} onClick={locate}>{busy ? t.lpLocating : t.lpUseLocation}</Button>
        <Button variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t.lpHideMap : t.lpShowMap}</Button>
      </div>
      {msg && <p role="status" className="text-sm text-danger">{msg}</p>}
      {open && (
        <div className="space-y-2">
          <PinMap pin={pin} focus={focus} onPick={place} />
          <p className="text-sm text-muted">{t.lpPinHint} {t.exMapCredit}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <span className="text-sm font-medium">{pin ? t.lpPinPlaced : t.lpPinNone}</span>
        {pin && <Button variant="ghost" onClick={() => onPin(undefined)}>{t.lpPinClear}</Button>}
      </div>
    </div>
  );
}
