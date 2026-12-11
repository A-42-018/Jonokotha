// WP D: a static report page drawn with Vega-Lite. The charts become SVG here, so the page needs no script and opens offline.
import * as vega from "vega";
import * as vegaLite from "vega-lite";

const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function chart(rows) {
  const values = rows.flatMap((r) => [{ month: r.month, series: "Reported", count: r.reported }, { month: r.month, series: "Solved", count: r.solved }]).filter((v) => v.count !== null);
  const spec = {
    width: 560, height: 240, data: { values },
    mark: { type: "bar", cornerRadiusEnd: 4 },
    encoding: {
      x: { field: "month", type: "ordinal", title: "Month", axis: { labelAngle: 0 } },
      xOffset: { field: "series", sort: ["Reported", "Solved"] },
      y: { field: "count", type: "quantitative", title: "Reports", axis: { tickMinStep: 1 } },
      color: { field: "series", type: "nominal", title: null, scale: { domain: ["Reported", "Solved"], range: ["#2a78d6", "#008300"] }, legend: { orient: "top" } },
    },
  };
  const view = new vega.View(vega.parse(vegaLite.compile(spec).spec), { renderer: "none" });
  return view.toSVG();
}

// A hidden "reported" is always under 5. A hidden "solved" may be large (the unsolved rest is small).
const cell = (n, hidden) => (n === null ? hidden : String(n));
const table = (head, key, rows) => `<table><thead><tr><th>${head}</th><th>Reported</th><th>Solved</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${escape(r[key])}</td><td>${cell(r.reported, "fewer than 5")}</td><td>${cell(r.solved, "not shown")}</td></tr>`).join("")}</tbody></table>`;

/** `sets` is [{title, monthly, categories}]. */
export async function reportHtml(sets, meta) {
  const parts = [];
  for (const s of sets) {
    parts.push(`<h2>${escape(s.title)}</h2>`);
    if (!s.monthly.length) { parts.push("<p>No reports.</p>"); continue; }
    const visible = s.monthly.some((r) => r.reported !== null);
    parts.push(visible ? await chart(s.monthly) : "<p>Every month has fewer than 5 reports, so there is no chart.</p>");
    parts.push(table("Month", "month", s.monthly), table("Category", "category", s.categories));
  }
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Jonokotha: public figures</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:2rem auto;padding:0 1rem;color:#1b2a22}table{border-collapse:collapse;width:100%;margin:1rem 0}th,td{border-bottom:1px solid #d5ddd8;padding:.35rem .5rem;text-align:left}td+td,th+th{text-align:right}svg{max-width:100%;height:auto}</style>
<h1>Jonokotha: public figures</h1>
<p>Built ${escape(meta.built_at)} from ${meta.source_rows} public reports. Counts under 5 are hidden, and so is a solved count that would give one away.</p>
${parts.join("\n")}</html>`;
}
