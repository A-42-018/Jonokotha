"use client";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { fetchPhotoMatches } from "@/lib/office-ops-api";

/** Staff-only hint: another report holds a photo identical to one on this case. Draws nothing when there is no match; says so briefly if the check fails. Nothing is changed or merged. */
export default function SamePhotoHint({ cref }: { cref: string }) {
  return <QueryProvider><Inner cref={cref} /></QueryProvider>;
}

function Inner({ cref }: { cref: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["office-photo-matches", cref], queryFn: () => fetchPhotoMatches(cref), retry: false });
  if (q.isError) return <p role="alert" className="text-xs text-muted">{t.spmError}</p>;
  if (!q.data || q.data.length === 0) return null;
  return (
    <section aria-labelledby="spm-h" className="space-y-2 jk-card p-4">
      <h2 id="spm-h" className="font-medium">{t.spmTitle}</h2>
      <p className="text-xs text-muted">{t.spmLead}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {q.data.map((r) => <li key={r}>{fillNum(t.spmItem, { ref: r }, lang)}</li>)}
      </ul>
    </section>
  );
}
