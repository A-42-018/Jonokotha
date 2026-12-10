"use client";
import { useQuery } from "@tanstack/react-query";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDay } from "@/lib/format";
import { fetchResponsiveness, medianLabel } from "@/lib/mp-api";

/** The office's response numbers for one constituency, always with their period. */
export default function RepStats({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["responsiveness", constituency], queryFn: () => fetchResponsiveness(constituency), retry: false });
  if (q.isError) return <p role="status" className="text-sm text-muted">{t.mrStatsFail}</p>;
  const s = q.data;
  if (!s || typeof s.received !== "number") return null;
  const median = medianLabel(s.median_hours_to_first_response);
  return (
    <div className="jk-sand space-y-1 rounded-xl p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2 text-muted">
        {fillNum(t.mpResponsePeriod, { from: fmtDay(s.from, lang), to: fmtDay(s.to, lang) }, lang)}
        {s.is_sample && <CapabilityLabel status="sample" />}
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
        <li>{fillNum(t.mrReceived, { n: s.received }, lang)}</li>
        <li>{fillNum(t.mrAnswered, { n: s.answered }, lang)}</li>
        {median && <li>{fillNum(t.mrMedian, { time: fillNum(median.unit === "days" ? t.mpDays : t.mpHoursN, { n: median.n }, lang) }, lang)}</li>}
      </ul>
    </div>
  );
}
