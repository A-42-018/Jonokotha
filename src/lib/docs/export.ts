/**
 * The /docs page as one Markdown file. Diagrams become lists, the feature matrix and the live figures become tables. What an editor
 * typed is escaped so that it cannot turn into HTML or a hidden link in whatever opens the file. Pure.
 */
import { parseDoc, parseInline, type Block } from "./markup";
import { EVENT_LABEL, FIGURES_NOTE, STATE_LABEL, count, featureState, figureRows, stamp } from "./present";
import { GROUP_LABEL } from "./sections";
import type { DocsView } from "./types";

const esc = (v: string) => v.replace(/</g, "&lt;").replace(/\]\(/g, "]\\(");

function inline(text: string, base: string): string {
  return parseInline(text).map((p) => {
    if (p.t === "text") return esc(p.v);
    if (p.t === "bold") return `**${esc(p.v)}**`;
    if (p.t === "code") return `\`${p.v}\``;
    const href = p.href.startsWith("#") ? `${base}/docs${p.href}` : p.href.startsWith("/") ? `${base}${p.href}` : p.href;
    return `[${esc(p.v)}](${href})`;
  }).join("");
}

function table(head: string[], rows: string[][]): string {
  const row = (c: string[]) => `| ${c.map((v) => v.replace(/\|/g, "\\|")).join(" | ")} |`;
  return [row(head), row(head.map(() => "---")), ...rows.map(row)].join("\n");
}

function block(b: Block, view: DocsView, base: string): string {
  const t = (v: string) => inline(v, base);
  switch (b.t) {
    case "heading": return `#### ${t(b.text)}`;
    case "p": return t(b.text);
    case "list": return b.items.map((v, i) => `${b.ordered ? `${i + 1}.` : "-"} ${t(v)}`).join("\n");
    case "table": return table(b.head.map(t), b.rows.map((r) => r.map(t)));
    case "note": return `> ${b.tone === "warning" ? "**Note:** " : ""}${t(b.text)}`;
    case "layers": return b.layers.map((l) => `- **${esc(l.name)}:** ${l.nodes.map((n) => esc(n.note ? `${n.title} (${n.note})` : n.title)).join("; ")}`).join("\n");
    case "flow": return [...b.steps.map((s, i) => `${i + 1}. **${esc(s.name)}:** ${t(s.text)}`), ...(b.loop ? [`\nLoop: ${t(b.loop)}`] : [])].join("\n");
    case "features": return table(["Feature", "Status"], b.items.map((f) => [esc(f.note ? `${f.name} (${f.note})` : f.name), STATE_LABEL[featureState(f, view.switches).status]]));
    case "live": {
      const s = view.stats;
      if (!s) return "Live figures are not available.";
      if (b.part === "usage") {
        const rows = [...s.events_by_name.map((e) => [EVENT_LABEL(e.name), count(e.count, s.min_group_size)]), ["All actions, last 30 days", count(s.events_30d, s.min_group_size)], ["All actions so far", count(s.events_total, s.min_group_size)]];
        return `${table(["Action, last 30 days", "Count"], rows)}\n\n${FIGURES_NOTE(s)}`;
      }
      return `${table(["Figure", "Value"], figureRows(s))}\n\n${FIGURES_NOTE(s)}`;
    }
    case "team": {
      const { name, members } = view.team;
      const head = name ? `**${esc(name)}**\n\n` : "";
      if (!members.length) return `${head}The team has not been added yet.`;
      return head + members.map((m) => `- ${esc(m.name)}, ${esc(m.role)}${m.email ? `, ${esc(m.email)}` : ""}`).join("\n");
    }
    case "code": return `\`\`\`\n${b.text}\n\`\`\``;
  }
}

/** `base` is the site's own address (no trailing slash), used to make page links work from a file. */
export function toMarkdown(view: DocsView, base: string, now: Date = new Date()): string {
  const out = ["# Jonokotha (জনকথা): live docs", `${base}/docs`, `Exported ${stamp(now.toISOString())}.`];
  let group = "";
  for (const s of view.sections) {
    if (s.group !== group) { group = s.group; out.push(`## ${GROUP_LABEL[s.group]}`); }
    out.push(`### ${esc(s.title)}`, ...parseDoc(s.body).map((b) => block(b, view, base)));
  }
  return `${out.join("\n\n")}\n`;
}
