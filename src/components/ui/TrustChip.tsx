"use client";
import Link from "next/link";
import { useId, useState } from "react";
import { cx, ringOnDark } from "./cx";
import { useLang } from "./useLang";
import { useT } from "./useT";
import { fmtDay } from "@/lib/format";
import { historyState, type HistoryCheck } from "@/lib/trust";

/**
 * A small chip under the header that opens a plain explanation of how data is protected (e-trustchip). It is plain text: it shows no badge, no tick and no
 * colour of "safe". The history line says "intact" only when a real, dated check is passed in; nothing passes one today, so it says that no check is shown.
 */
export default function TrustChip({ check = null, signedAs = null }: { check?: HistoryCheck | null; signedAs?: string | null }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const id = useId();
  const state = historyState(check);
  const history = state === "none" ? t.fpTcHistory_none : t[state === "matched" ? "fpTcHistory_matched" : "fpTcHistory_mismatch"].replace("{date}", fmtDay(check!.at, lang));
  return (
    <div className="mx-auto w-full max-w-[90rem] px-3 pb-1 min-[360px]:px-4 sm:px-6 lg:px-8 2xl:max-w-[120rem]">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}
        className={cx("inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm text-white/90 underline-offset-4 hover:text-white hover:underline", ringOnDark)}>
        <span aria-hidden>ⓘ</span>{t.fpTcLabel}
      </button>
      {signedAs && <p data-testid="signed-as" className="text-sm font-medium text-white"><span className="text-white/80">{t.rcxSignedAs}: </span>{signedAs}</p>}
      </div>
      {open && (
        <section id={id} aria-label={t.fpTcTitle} className="mb-2 max-w-2xl space-y-2 rounded-xl bg-white p-4 text-ink">
          <h2 className="font-heading text-base font-bold">{t.fpTcTitle}</h2>
          <ul className="list-disc space-y-1 ps-5 text-sm">
            <li>{t.fpTcP1}</li>
            <li>{t.fpTcP2}</li>
            <li>{history}</li>
          </ul>
          <p className="flex flex-wrap items-center gap-x-4">
            <Link href="/trust" onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center font-medium text-civic underline">{t.fpTcMore}</Link>
            <button type="button" onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center text-sm text-ink-2 underline">{t.fpTcClose}</button>
          </p>
        </section>
      )}
    </div>
  );
}
