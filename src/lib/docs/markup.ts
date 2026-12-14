/**
 * The small text format of the /docs sections: a safe subset of Markdown plus a few fenced blocks (diagrams, the feature matrix, live
 * figures, the team). Parsing gives plain data; the renderer draws it as React text, so nothing an editor types is ever read as HTML.
 * No dependency, pure, safe to import anywhere.
 */
export type Inline =
  | { t: "text"; v: string }
  | { t: "bold"; v: string }
  | { t: "code"; v: string }
  | { t: "link"; v: string; href: string };

export type FeatureState = "current" | "upcoming" | "planned";
export interface DocFeature { name: string; status: FeatureState; switches: string[]; note: string }
export interface DiagramNode { title: string; note: string }
export interface Layer { name: string; nodes: DiagramNode[] }
export interface FlowStep { name: string; text: string }

export type Block =
  | { t: "heading"; text: string }
  | { t: "p"; text: string }
  | { t: "list"; ordered: boolean; items: string[] }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "note"; tone: "info" | "warning"; text: string }
  | { t: "layers"; layers: Layer[] }
  | { t: "flow"; steps: FlowStep[]; loop: string }
  | { t: "features"; items: DocFeature[] }
  | { t: "live"; part: "figures" | "usage" }
  | { t: "team"; compact: boolean }
  | { t: "code"; text: string };

/** Only web pages, mail addresses, pages of this site and anchors may be linked. Anything else (javascript:, data:, //host) is shown as text. */
export function safeDocHref(href: string): string | null {
  const h = href.trim();
  if (/^https?:\/\/[^\s]+$/i.test(h) || /^mailto:[^\s]+@[^\s]+$/i.test(h)) return h;
  if (/^#[\w-]*$/.test(h)) return h;
  return /^\/(?![/\\])[^\s\\]*$/.test(h) ? h : null;
}

const INLINE = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^()\s]+)\)/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const href = m[4] === undefined ? null : safeDocHref(m[4]);
    if (m[4] !== undefined && !href) continue;   // unsafe target: the whole thing stays plain text
    if (m.index > last) out.push({ t: "text", v: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: "bold", v: m[1] });
    else if (m[2] !== undefined) out.push({ t: "code", v: m[2] });
    else out.push({ t: "link", v: m[3], href: href! });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out;
}

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const isRow = (line: string) => line.trim().startsWith("|");
const isRule = (line: string) => /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes("-");

const FEATURE_STATES: readonly string[] = ["current", "upcoming", "planned"];

function fence(info: string, lines: string[]): Block {
  const [name, arg] = info.trim().toLowerCase().split(/\s+/);
  const body = lines.map((l) => l.trim()).filter(Boolean);
  if (name === "diagram" && arg === "layers") {
    return {
      t: "layers",
      layers: body.flatMap((l) => {
        const at = l.indexOf(":");
        if (at < 1) return [];
        const nodes = l.slice(at + 1).split(";").map((n) => n.trim()).filter(Boolean).map((n) => {
          const m = n.match(/^(.*?)\s*\((.*)\)$/);
          return m ? { title: m[1], note: m[2] } : { title: n, note: "" };
        });
        return [{ name: l.slice(0, at).trim(), nodes }];
      }),
    };
  }
  if (name === "diagram" && arg === "flow") {
    let loop = "";
    const steps = body.flatMap((l) => {
      const at = l.indexOf(":");
      if (at < 1) return [];
      const stepName = l.slice(0, at).trim(), text = l.slice(at + 1).trim();
      if (stepName.toLowerCase() === "loop") { loop = text; return []; }
      return [{ name: stepName, text }];
    });
    return { t: "flow", steps, loop };
  }
  if (name === "features") {
    return {
      t: "features",
      items: body.flatMap((l) => {
        const [feature, status = "", switches = "", ...note] = l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (!feature) return [];
        const state = status.toLowerCase();
        return [{
          name: feature, status: (FEATURE_STATES.includes(state) ? state : "planned") as FeatureState,
          switches: switches.split(",").map((s) => s.trim()).filter((s) => /^(env:)?[A-Za-z0-9_]+$/.test(s)), note: note.join(" | "),
        }];
      }),
    };
  }
  if (name === "live") return { t: "live", part: arg === "usage" ? "usage" : "figures" };
  if (name === "team") return { t: "team", compact: arg === "compact" };
  return { t: "code", text: lines.join("\n") };
}

export function parseDoc(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trimEnd();
    if (!line.trim()) { i++; continue; }
    if (line.startsWith("```")) {
      const info = line.slice(3), inner: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) inner.push(lines[i]);
      i++;   // the closing fence (or the end of the text)
      out.push(fence(info, inner));
    } else if (/^#{2,4}\s/.test(line)) {
      out.push({ t: "heading", text: line.replace(/^#+\s+/, "") });
      i++;
    } else if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line), mark = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/, items: string[] = [];
      for (; i < lines.length && mark.test(lines[i]); i++) items.push(lines[i].replace(mark, "").trim());
      out.push({ t: "list", ordered, items });
    } else if (isRow(line) && i + 1 < lines.length && isRule(lines[i + 1])) {
      const head = cells(line), rows: string[][] = [];
      for (i += 2; i < lines.length && isRow(lines[i]); i++) {
        const row = cells(lines[i]);
        rows.push(head.map((_, k) => row[k] ?? ""));
      }
      out.push({ t: "table", head, rows });
    } else if (line.startsWith(">")) {
      const text: string[] = [];
      for (; i < lines.length && lines[i].startsWith(">"); i++) text.push(lines[i].slice(1).trim());
      const joined = text.join(" "), warning = joined.startsWith("!");
      out.push({ t: "note", tone: warning ? "warning" : "info", text: warning ? joined.slice(1).trim() : joined });
    } else {
      const text: string[] = [line.trim()];
      for (i++; i < lines.length && lines[i].trim() && !/^(```|#{2,4}\s|>|\s*[-*]\s+|\s*\d+\.\s+|\|)/.test(lines[i]); i++) text.push(lines[i].trim());
      out.push({ t: "p", text: text.join(" ") });
    }
  }
  return out;
}

/** The words of a section without the markup, for search. */
export function plainText(source: string): string {
  return source.replace(/^```.*$/gm, " ").replace(/\[([^\]]+)\]\(([^()\s]+)\)/g, "$1").replace(/[*`#>|]+/g, " ").replace(/\s+/g, " ").trim();
}
