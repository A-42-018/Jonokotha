"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Boundary, { label } from "@/components/office/ws/Boundary";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fillNum } from "@/lib/format";
import { BATCH_MAX, batchEligible, boundsOf, cellOf, groupByArea, GRID, project, refsInBox, refsInCells, type BatchAction, type BatchOutcome, type QueueMapData, type QueuePoint } from "@/lib/office-ops";
import { fetchQueueMap, runBatchAction } from "@/lib/office-ops-api";
import { TO_LEGACY } from "@/lib/transitions";

const SIZE = 480; // drawing units; the SVG scales to its box
const COLOR = { mine: "#0b6b6d", others: "#1d5fa8", nobody: "#8a4b00" } as const;
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";

/** The office map: open cases as dots, areas chosen by square, by place name or by dragging a box, and two confirmed batch actions. Staff only. */
export default function QueueMap({ canAssign }: { canAssign: boolean }) {
  return <QueryProvider><Inner canAssign={canAssign} /></QueryProvider>;
}

function Inner({ canAssign }: { canAssign: boolean }) {
  const t = useT();
  const q = useQuery({ queryKey: ["office-queue-map"], queryFn: fetchQueueMap });
  return <Boundary q={q} isEmpty={(d) => d.points.length === 0 && d.without_position === 0} emptyTitle={t.ooEmpty}>{(d) => <MapBody d={d} canAssign={canAssign} />}</Boundary>;
}

function MapBody({ d, canAssign }: { d: QueueMapData; canAssign: boolean }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const bounds = useMemo(() => boundsOf(d.points), [d.points]);
  const [picked, setPicked] = useState<string[]>([]);
  const [cells, setCells] = useState<string[]>([]);
  const [pending, setPending] = useState<BatchAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<BatchOutcome | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [box, setBox] = useState<{ a: { x: number; y: number }; z: { x: number; y: number } } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const areas = useMemo(() => groupByArea(d.points), [d.points]);
  const pickedSet = useMemo(() => new Set(picked), [picked]);
  const byRef = useMemo(() => new Map(d.points.map((p) => [p.ref, p])), [d.points]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    if (bounds) for (const p of d.points) { const c = cellOf(project(p, bounds)); const k = `${c.row}:${c.col}`; m.set(k, (m.get(k) ?? 0) + 1); }
    return m;
  }, [d.points, bounds]);

  function toggleCell(key: string) {
    const next = cells.includes(key) ? cells.filter((c) => c !== key) : [...cells, key];
    setCells(next);
    setPicked(refsInCells(d.points, bounds, next));
  }
  function pickArea(refs: string[]) { setCells([]); setPicked(refs); }
  const clear = () => { setCells([]); setPicked([]); setOutcome(null); };

  // Dragging a box is an extra for mouse users. A plain click still reaches the square under it: the pointer is captured only once it has moved.
  const at = (e: React.PointerEvent) => { const r = frame.current!.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  const far = (a: { x: number; y: number }, z: { x: number; y: number }) => Math.abs(z.x - a.x) >= 0.02 || Math.abs(z.y - a.y) >= 0.02;
  function down(e: React.PointerEvent) { if (e.button === 0 && e.pointerType === "mouse") drag.current = at(e); }
  function move(e: React.PointerEvent) {
    const a = drag.current;
    if (!a) return;
    const z = at(e);
    if (!far(a, z)) return;
    if (!box) frame.current?.setPointerCapture(e.pointerId);
    setBox({ a, z });
  }
  function up(e: React.PointerEvent) {
    const a = drag.current; drag.current = null;
    setBox(null);
    if (!a) return;
    const z = at(e);
    if (far(a, z)) pickArea(refsInBox(d.points, bounds, a, z));
  }

  const statusOf = (ref: string) => byRef.get(ref)!.status;
  const eligible = pending ? picked.filter((r) => batchEligible(pending, statusOf(r))) : [];
  const over = picked.length > BATCH_MAX;

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    try {
      const out = await runBatchAction(pending, eligible);
      setOutcome(out);
      toast(out.failed === 0 ? "success" : out.ok === 0 ? "error" : "info", out.failed === 0 ? fillNum(t.ooResDone, { ok: out.ok }, lang) : out.ok === 0 ? t.ooResFailed : fillNum(t.ooResPartial, { ok: out.ok, failed: out.failed }, lang));
      setPicked([]); setCells([]);
      await qc.invalidateQueries({ queryKey: ["office-queue-map"] });
    } catch (e) {
      toast("error", e instanceof ApiError && e.status === 403 ? t.ooResForbidden : e instanceof ApiError && e.isNetwork ? t.ooResOffline : t.ooResFailed);
    }
    setBusy(false); setPending(null);
  }

  const dot = (p: QueuePoint) => (p.mine ? COLOR.mine : p.assigned ? COLOR.others : COLOR.nobody);
  const failed = outcome?.results.filter((r) => !r.ok) ?? [];

  return (
    <div className="space-y-4">
      <section aria-labelledby="oo-map-h" className="space-y-3 jk-card p-4">
        <h2 id="oo-map-h" className="jk-h2">{t.ooMapTitle}</h2>
        <p className="text-sm text-muted">{t.ooMapNote}</p>
        <p className="text-xs text-muted">{t.ooCellsHelp}</p>
        {d.without_position > 0 && <p className="text-sm text-muted">{fillNum(t.ooNoPosition, { n: d.without_position }, lang)}</p>}
        {d.truncated && <p className="text-sm text-muted">{t.ooTruncated}</p>}
        {bounds && (
          <div ref={frame} className="relative mx-auto aspect-square w-full max-w-xl select-none rounded-xl border border-line bg-slate-50" role="group" aria-label={t.ooMapAria} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setBox(null); }}>
            <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full" aria-hidden>
              {d.points.map((p) => {
                const xy = project(p, bounds);
                const on = pickedSet.has(p.ref);
                return <circle key={p.ref} cx={12 + xy.x * (SIZE - 24)} cy={12 + xy.y * (SIZE - 24)} r={on ? 8 : 6} fill={dot(p)} stroke={on ? "#111" : "#fff"} strokeWidth={on ? 3 : 1.5} pointerEvents="none" />;
              })}
              {box && <rect x={Math.min(box.a.x, box.z.x) * SIZE} y={Math.min(box.a.y, box.z.y) * SIZE} width={Math.abs(box.z.x - box.a.x) * SIZE} height={Math.abs(box.z.y - box.a.y) * SIZE} fill="rgba(29,95,168,0.12)" stroke="#1d5fa8" strokeDasharray="6 4" pointerEvents="none" />}
            </svg>
            <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${GRID}, 1fr)`, gridTemplateRows: `repeat(${GRID}, 1fr)` }}>
              {Array.from({ length: GRID * GRID }, (_, i) => {
                const row = Math.floor(i / GRID), col = i % GRID, key = `${row}:${col}`, n = counts.get(key) ?? 0, on = cells.includes(key);
                return (
                  <button key={key} type="button" aria-pressed={on} aria-label={fillNum(t.ooCellAria, { row: row + 1, col: col + 1, n }, lang)} onClick={() => toggleCell(key)}
                    className={`pointer-events-auto relative border border-slate-300/60 text-start align-top text-xs ${on ? "bg-civic/15" : "hover:bg-civic/5"} ${focus}`}>
                    <span className="absolute start-0.5 top-0.5 rounded bg-white/80 px-1 text-[11px] text-slate-600" aria-hidden>{n > 0 ? n : ""}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <ul className="flex flex-wrap gap-3 text-xs text-muted">
          {([[t.ooLegendMine, COLOR.mine], [t.ooLegendOthers, COLOR.others], [t.ooLegendNobody, COLOR.nobody]] as const).map(([l, c]) => <li key={l} className="inline-flex items-center gap-1"><span className="inline-block size-3 rounded-full" style={{ background: c }} aria-hidden />{l}</li>)}
          <li className="inline-flex items-center gap-1"><span className="inline-block size-3 rounded-full border-2 border-black bg-white" aria-hidden />{t.ooLegendPicked}</li>
        </ul>
      </section>

      <section aria-labelledby="oo-area-h" className="space-y-2 jk-card p-4">
        <h2 id="oo-area-h" className="font-medium">{t.ooByAreaTitle}</h2>
        {areas.length === 0 ? <p className="text-sm text-muted">{t.ooByAreaNone}</p> : (
          <ul className="flex flex-wrap gap-2">
            {areas.map((a) => <li key={a.area}><Button variant="secondary" onClick={() => pickArea(a.refs)}>{fillNum(t.ooPickArea, { area: a.area, n: a.refs.length }, lang)}</Button></li>)}
          </ul>
        )}
      </section>

      <section aria-labelledby="oo-batch-h" className="space-y-3 jk-card p-4">
        <h2 id="oo-batch-h" className="font-medium">{t.ooBatchTitle}</h2>
        <p className="text-sm text-muted">{t.ooBatchLead}</p>
        <div className="flex flex-wrap items-center gap-3" aria-live="polite">
          {picked.length > 0 ? <Badge tone="info">{fillNum(t.ooSelected, { n: picked.length }, lang)}</Badge> : <span className="text-sm text-muted">{t.ooBatchNeedPick}</span>}
          <Button variant="secondary" disabled={picked.length === 0 || over} onClick={() => setPending("acknowledge")}>{t.ooBatchAck}</Button>
          {canAssign && <Button variant="secondary" disabled={picked.length === 0 || over} onClick={() => setPending("assign_me")}>{t.ooBatchAssign}</Button>}
          <Button variant="ghost" disabled={picked.length === 0 && !outcome} onClick={clear}>{t.ooClear}</Button>
        </div>
        {over && <p role="alert" className="text-sm text-danger">{fillNum(t.ooBatchLimit, { max: BATCH_MAX }, lang)}</p>}
        {picked.length > 0 && (
          <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {picked.map((r) => { const p = byRef.get(r)!; return <li key={r}><Link href={`/office/${r}`} className={`inline-flex min-h-11 items-center text-civic underline ${focus}`}>{r}: {p.title}</Link> <span className="text-xs text-muted">{t.statuses[TO_LEGACY[p.status]]}</span></li>; })}
          </ul>
        )}
        {outcome && (
          <div role="status" className="space-y-1 text-sm">
            <p className="font-medium">{outcome.failed === 0 ? fillNum(t.ooResDone, { ok: outcome.ok }, lang) : outcome.ok === 0 ? t.ooResFailed : fillNum(t.ooResPartial, { ok: outcome.ok, failed: outcome.failed }, lang)}</p>
            {failed.length > 0 && (
              <>
                <p>{t.ooResWhy}</p>
                <ul className="list-disc ps-5">{failed.map((r) => <li key={r.ref}>{r.ref}: {label(t, "ooCode_", r.code ?? "internal_error")}</li>)}</ul>
              </>
            )}
          </div>
        )}
      </section>

      <Dialog open={pending !== null} onClose={() => !busy && setPending(null)} busy={busy}
        title={fillNum(pending === "assign_me" ? t.ooDlgAssignTitle : t.ooDlgAckTitle, { n: picked.length }, lang)}
        description={pending === "assign_me" ? t.ooDlgAssignBody : t.ooDlgAckBody}
        actions={<><Button variant="ghost" disabled={busy} onClick={() => setPending(null)}>{t.ooDlgCancel}</Button><Button loading={busy} disabled={eligible.length === 0} onClick={() => void confirm()}>{pending === "assign_me" ? t.ooDlgConfirmAssign : t.ooDlgConfirmAck}</Button></>}>
        <p className="text-sm">{eligible.length === 0 ? t.ooDlgNothing : eligible.length === picked.length ? t.ooDlgAll : fillNum(t.ooDlgCount, { ok: eligible.length, skip: picked.length - eligible.length }, lang)}</p>
        <p className="mt-2 text-xs text-muted">{t.ooDlgAudit}</p>
      </Dialog>
    </div>
  );
}
