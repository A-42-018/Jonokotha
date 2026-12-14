/**
 * Draws a parsed section (lib/docs/markup.ts). Every piece of text is a React text node, so nothing an editor typed is read as HTML.
 * No "use client": the public page renders it on the server, the admin preview in the browser.
 */
import Link from "next/link";
import { parseDoc, parseInline, type Block, type Layer, type FlowStep, type DocFeature } from "@/lib/docs/markup";
import { EVENT_LABEL, FIGURES_NOTE, STATE_LABEL, count, featureState, figureRows } from "@/lib/docs/present";
import { teamPhotoUrl, type DocsStats, type Team, type TeamMember } from "@/lib/docs/types";

export interface MarkupData { switches: Record<string, boolean> | null; stats: DocsStats | null; team: Team }

const LINK = "font-medium text-civic underline underline-offset-2 [overflow-wrap:anywhere]";
const CODE = "rounded bg-black/5 px-1 py-0.5 font-mono text-[0.85em] [overflow-wrap:anywhere]";

export function Words({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((p, i) => {
        if (p.t === "bold") return <strong key={i}>{p.v}</strong>;
        if (p.t === "code") return <code key={i} className={CODE}>{p.v}</code>;
        if (p.t !== "link") return <span key={i}>{p.v}</span>;
        if (p.href.startsWith("/") && !p.href.startsWith("/api/")) return <Link key={i} href={p.href} prefetch={false} className={LINK}>{p.v}</Link>;
        const external = /^https?:/i.test(p.href);
        return <a key={i} href={p.href} className={LINK} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}>{p.v}</a>;
      })}
    </>
  );
}

function Grid({ head, rows, label }: { head: React.ReactNode[]; rows: React.ReactNode[][]; label: string }) {
  return (
    // Focusable, so that a table wider than a phone can be scrolled with the keyboard too.
    <div className="max-w-full overflow-x-auto print:overflow-visible" role="region" aria-label={label} tabIndex={0}>
      <table className="w-full border-collapse text-sm">
        <thead><tr className="border-b-2 border-line">{head.map((h, i) => <th key={i} scope="col" className="p-2 text-start align-bottom font-semibold">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="break-inside-avoid border-b border-line align-top">
              {r.map((v, k) => (k === 0 ? <th key={k} scope="row" className="p-2 text-start font-medium">{v}</th> : <td key={k} className="p-2">{v}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Down = () => <div aria-hidden className="py-1 text-center text-lg leading-none text-muted">↓</div>;

function Layers({ layers }: { layers: Layer[] }) {
  return (
    <ol aria-label="Architecture, from the users down to outside services" className="m-0 list-none p-0">
      {layers.map((l, i) => (
        <li key={i} className="break-inside-avoid">
          {i > 0 && <Down />}
          <div className="jk-sand grid gap-2 rounded-2xl p-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center">
            <p className="text-sm font-bold">{l.name}</p>
            <ul className="flex flex-wrap gap-2">
              {l.nodes.map((n, k) => (
                <li key={k} className="rounded-xl border border-line bg-white px-3 py-1.5 text-sm font-medium text-foreground">
                  {n.title}{n.note && <span className="block text-xs font-normal">{n.note}</span>}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Flow({ steps, loop }: { steps: FlowStep[]; loop: string }) {
  return (
    <div>
      <ol aria-label="Steps in order" className="m-0 list-none p-0">
        {steps.map((s, i) => (
          <li key={i} className="break-inside-avoid">
            {i > 0 && <Down />}
            <div className="jk-mint flex items-start gap-3 rounded-2xl p-3">
              <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-sm font-bold text-civic">{i + 1}</span>
              <p className="text-sm"><strong className="block text-base">{s.name}</strong><Words text={s.text} /></p>
            </div>
          </li>
        ))}
      </ol>
      {loop && <p className="mt-2 rounded-2xl border border-dashed border-line p-3 text-sm"><strong>↻ Loop: </strong><Words text={loop} /></p>}
    </div>
  );
}

const CHIP = { current: "jk-chip-done", upcoming: "jk-chip-progress", planned: "jk-chip-off" } as const;

function Features({ items, switches }: { items: DocFeature[]; switches: MarkupData["switches"] }) {
  return (
    <Grid
      label="Feature matrix"
      head={["Feature", "Status"]}
      rows={items.map((f) => {
        const s = featureState(f, switches);
        return [
          <span key="n"><Words text={f.name} />{f.note && <span className="block text-xs font-normal text-muted"><Words text={f.note} /></span>}</span>,
          <span key="s" className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`jk-chip rounded-full px-2.5 py-0.5 text-xs font-bold ${CHIP[s.status]}`}>{STATE_LABEL[s.status]}</span>
            {s.synced && <span className="whitespace-nowrap text-xs text-muted">follows the switch</span>}
          </span>,
        ];
      })}
    />
  );
}

function Live({ part, stats }: { part: "figures" | "usage"; stats: DocsStats | null }) {
  if (!stats) return <p className="jk-sand rounded-2xl p-3 text-sm">Live figures are not available at the moment.</p>;
  if (part === "usage") {
    const c = (n: number | null) => count(n, stats.min_group_size);
    return (
      <div className="space-y-2">
        <Grid label="Usage in the last 30 days" head={["Action, last 30 days", "Count"]} rows={[
          ...stats.events_by_name.map((e) => [EVENT_LABEL(e.name), c(e.count)]),
          ["All actions, last 30 days", c(stats.events_30d)],
          ["All actions so far", c(stats.events_total)],
        ]} />
        <p className="text-xs text-muted">{FIGURES_NOTE(stats)}</p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {figureRows(stats).map(([label, value]) => (
          <div key={label} className="jk-sand flex break-inside-avoid flex-col-reverse justify-end rounded-2xl p-3">
            <dt className="text-xs">{label}</dt>
            <dd className="text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">{FIGURES_NOTE(stats)}</p>
    </div>
  );
}

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] ?? "").join("").toUpperCase();

/** One square size and a round cut for everyone; initials where there is no photo. */
export function Avatar({ member, size = "h-24 w-24 text-2xl" }: { member: TeamMember; size?: string }) {
  const url = teamPhotoUrl(member);
  return url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={url} alt="" width={96} height={96} loading="lazy" className={`${size} shrink-0 rounded-full object-cover`} />
    : <span aria-hidden className={`${size} jk-mint grid shrink-0 place-items-center rounded-full font-bold`}>{initials(member.name)}</span>;
}

function People({ team, compact }: { team: Team; compact: boolean }) {
  const mail = (m: TeamMember) => m.email && <a href={`mailto:${m.email}`} className={`${LINK} text-sm`}>{m.email}</a>;
  return (
    <div className="space-y-2">
      {team.name && <p className="font-semibold">{team.name}</p>}
      {!team.members.length && <p className="text-muted">The team has not been added yet.</p>}
      {compact ? (
        <ul className="list-disc space-y-1 ps-5">
          {team.members.map((m) => <li key={m.id}><strong>{m.name}</strong>, {m.role}{m.email && <> · {mail(m)}</>}</li>)}
        </ul>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {team.members.map((m) => (
            <li key={m.id} className="jk-sand flex break-inside-avoid flex-col items-center gap-2 rounded-2xl p-4 text-center">
              <Avatar member={m} />
              <p className="font-semibold">{m.name}<span className="block text-sm font-normal">{m.role}</span></p>
              {mail(m)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function One({ block, data }: { block: Block; data: MarkupData }) {
  switch (block.t) {
    case "heading": return <h4 className="pt-1 text-base font-semibold"><Words text={block.text} /></h4>;
    case "p": return <p><Words text={block.text} /></p>;
    case "list": {
      const items = block.items.map((v, i) => <li key={i}><Words text={v} /></li>);
      return block.ordered ? <ol className="list-decimal space-y-1 ps-5">{items}</ol> : <ul className="list-disc space-y-1 ps-5">{items}</ul>;
    }
    case "table": return <Grid label={`Table: ${block.head.join(", ")}`} head={block.head.map((h, i) => <Words key={i} text={h} />)} rows={block.rows.map((r) => r.map((v, i) => <Words key={i} text={v} />))} />;
    case "note": return <p role="note" className={`break-inside-avoid rounded-2xl border-s-4 p-3 text-sm ${block.tone === "warning" ? "border-amber bg-amber/10" : "border-civic bg-civic/5"}`}><Words text={block.text} /></p>;
    case "layers": return <Layers layers={block.layers} />;
    case "flow": return <Flow steps={block.steps} loop={block.loop} />;
    case "features": return <Features items={block.items} switches={data.switches} />;
    case "live": return <Live part={block.part} stats={data.stats} />;
    case "team": return <People team={data.team} compact={block.compact} />;
    case "code": return <pre className="max-w-full overflow-x-auto rounded-2xl bg-black/5 p-3 text-sm"><code>{block.text}</code></pre>;
  }
}

export default function Markup({ source, data }: { source: string; data: MarkupData }) {
  return <div className="space-y-3">{parseDoc(source).map((b, i) => <One key={i} block={b} data={data} />)}</div>;
}
