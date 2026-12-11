"use client";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import { useLang } from "@/components/ui/useLang";
import { useLocalValue } from "@/components/ui/useLocalValue";
import { useT } from "@/components/ui/useT";
import type { Area } from "@/lib/constituency";
import { MY_AREA_KEY, type MyArea } from "@/lib/areas-api";
import AreaPicker from "@/components/mp/AreaPicker";
import QueryProvider from "@/components/QueryProvider";

/** Settings: the citizen's own area, chosen with the same picker as Find your MP. Kept on this device until the server can store it (B5.7). */
export default function MyAreaCard({ current }: { current?: Area } = {}) {
  const t = useT();
  const lang = useLang();
  const [mine, setMine] = useLocalValue<MyArea | null>(MY_AREA_KEY, null);
  const [open, setOpen] = useState(false);
  return (
    <div className="jk-sand rounded-2xl p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">{t.arMyAreaTitle}</p>
          <p className="font-bold">{mine ? (lang === "bn" ? mine.name_bn : mine.name_en) : current ? (lang === "bn" ? current.nameBn : current.nameEn) : t.arNoneSaved}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="rounded-full!" onClick={() => setOpen(true)}>{mine ? t.arMyAreaOpen : t.arMyAreaPick}</Button>
          {mine && <Button variant="ghost" onClick={() => setMine(null)}>{t.arClear}</Button>}
        </div>
      </div>
      {mine && <p className="mt-1 text-sm text-muted">{t.arSavedHere}</p>}
      <Dialog open={open} onClose={() => setOpen(false)} title={t.arTitle} description={t.arLead}
        actions={<Button variant="ghost" onClick={() => setOpen(false)}>{t.arClose}</Button>}>
        {open && (
          <QueryProvider>
            <AreaPicker mode="choose" onConfirm={(m) => { setMine({ key: m.constituency.key, name_bn: m.constituency.name_bn, name_en: m.constituency.name_en, sample: m.constituency.is_demo }); setOpen(false); }} />
          </QueryProvider>
        )}
      </Dialog>
    </div>
  );
}
