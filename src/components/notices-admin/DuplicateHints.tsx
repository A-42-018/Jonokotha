"use client";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import type { QueueDetail } from "@/lib/notices-admin-api";

/** Likely duplicates found by the database, each with the button that drops this item as a copy of it. */
export default function DuplicateHints({ hints, busy, onDuplicate }: { hints: QueueDetail["possible_duplicates"]; busy: boolean; onDuplicate: (ref: string) => Promise<unknown> }) {
  const t = useT();
  const lang = useLang();
  if (!hints.length) return null;
  return (
    <div className="space-y-2 rounded-xl border border-amber/60 bg-amber/10 p-3">
      <h3 className="font-medium">{t.ncaDupTitle}</h3>
      <ul className="space-y-2">
        {hints.map((h) => (
          <li key={`${h.ref}-${h.reason}`} className="flex flex-wrap items-center gap-2 text-sm">
            <span>{h.ref} · {t[`ncaDup_${h.reason}`]}</span>
            <ConfirmAction label={fillNum(t.ncaDupMark, { ref: h.ref }, lang)} variant="secondary" body={t.ncaDupMarkBody} loading={busy} onConfirm={() => onDuplicate(h.ref)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
