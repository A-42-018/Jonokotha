"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fetchAccounts } from "@/lib/admin-panels-api";
import { AREA_SEARCH_MIN, searchAreaRecords } from "@/lib/admin-rest-api";

// Choose by name instead of pasting a code. The code field stays; these only fill it in. Nothing is loaded until asked for.

/** A list of accounts by name. Choosing one fills in the user ID. */
export function PersonPicker({ onPick }: { onPick: (id: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ["admin", "accounts", "", ""], queryFn: () => fetchAccounts("", ""), enabled: open });
  if (!open) return <Button type="button" variant="secondary" onClick={() => setOpen(true)}>{t.acPickPerson}</Button>;
  const names = t as unknown as Record<string, string>;
  return (
    <Select label={t.acPickPerson} defaultValue="" onChange={(e) => e.target.value && onPick(e.target.value)}
      options={[{ value: "", label: q.isError ? t.acFailed : "—" }, ...(q.data ?? []).map((r) => ({ value: r.id, label: `${r.display_name ?? r.id.slice(0, 8)} · ${names[`acRole_${r.role}`] ?? r.role}` }))]} />
  );
}

/** Search the seats by name. Choosing one fills in the area key. */
export function AreaFinder({ onPick }: { onPick: (key: string) => void }) {
  const t = useT();
  const lang = useLang();
  const [text, setText] = useState("");
  const q = useQuery({ queryKey: ["admin", "area-find", text.trim()], queryFn: () => searchAreaRecords(text), enabled: text.trim().length >= AREA_SEARCH_MIN });
  return (
    <div className="space-y-1">
      <Input label={t.acPickArea} value={text} onChange={(e) => setText(e.target.value)} />
      {!!q.data?.length && (
        <ul className="flex flex-wrap gap-2">
          {q.data.slice(0, 8).map((a) => (
            <li key={a.key}><Button type="button" variant="secondary" onClick={() => { onPick(a.key); setText(""); }}>{lang === "bn" ? a.name_bn : a.name_en}</Button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
