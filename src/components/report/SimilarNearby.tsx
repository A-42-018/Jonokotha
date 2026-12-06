"use client";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api-client";
import { setAffected } from "@/lib/engagement-api";
import { fillNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { fetchSimilar, roundPoint, type SimilarItem } from "@/lib/report-help-client";
import Button from "../ui/Button";
import Card from "../ui/Card";
import { useToast } from "../ui/Toast";

export const REPORT_LOGIN = `/login?need=1&next=${encodeURIComponent("/report")}`;

/**
 * Open public reports of the same type within about 1 km, with a "Me too" button. The server returns no coordinates and no private
 * reports, so nothing here can show a place more exactly than the area name. Shows nothing when there is nothing to show or the call fails.
 */
export default function SimilarNearby({ t, lang, pin, category, signedIn }: { t: Dict; lang: Lang; pin?: { lat: number; lng: number }; category?: string; signedIn: boolean }) {
  const toast = useToast();
  const key = pin && category ? `${roundPoint(pin.lat)},${roundPoint(pin.lng)}|${category}` : "";
  const [got, setGot] = useState<{ key: string; items: SimilarItem[] }>();
  const [done, setDone] = useState<Record<string, number>>({});
  const [needSignIn, setNeedSignIn] = useState(false);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (!pin || !category) return;
    let live = true;
    fetchSimilar(pin.lat, pin.lng, category)
      .then((items) => { if (live) setGot({ key, items }); })
      .catch(() => { if (live) setGot({ key, items: [] }); });
    return () => { live = false; };
    // The pin object changes identity on every render of the parent; the rounded key is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const items = got && got.key === key ? got.items : [];
  if (!items.length) return null;

  async function meToo(ref: string) {
    if (!signedIn) { setNeedSignIn(true); return; }
    setBusy(ref);
    try {
      const n = await setAffected(ref, true);
      setDone((d) => ({ ...d, [ref]: n }));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setNeedSignIn(true);
      else toast("error", t.enActionFail);
    }
    setBusy("");
  }

  return (
    <Card as="section" tone="info" className="space-y-3 text-sm" title={t.rfSimTitle} headingAs="h3">
      <p>{t.rfSimLead}</p>
      <ul className="space-y-2">
        {items.map((it) => {
          const count = done[it.ref] ?? it.affected_count;
          return (
            <li key={it.ref} className="space-y-2 rounded-xl border border-line bg-white p-3">
              <p className="font-medium break-words">{it.title}</p>
              <p className="text-muted">{it.area}{count > 0 ? ` · ${fillNum(t.enMeTooCount, { n: count }, lang)}` : ""}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" loading={busy === it.ref} disabled={it.ref in done} onClick={() => void meToo(it.ref)}>
                  {it.ref in done ? t.enMeTooDone : t.enMeToo}
                </Button>
                <a href={`/issue/${encodeURIComponent(it.ref)}`} target="_blank" rel="noopener noreferrer" aria-label={fillNum(t.rfSimViewFor, { title: it.title }, lang)} className="inline-flex min-h-11 items-center px-2 text-civic underline">{t.rfSimView}</a>
              </div>
            </li>
          );
        })}
      </ul>
      {needSignIn && (
        <p role="status">{t.rfSimSignIn} <a href={REPORT_LOGIN} className="inline-flex min-h-11 items-center text-civic underline">{t.rfSimSignInLink}</a></p>
      )}
      <p className="text-muted">{t.rfSimNote}</p>
      <p>{t.rfSimDifferent}</p>
    </Card>
  );
}
