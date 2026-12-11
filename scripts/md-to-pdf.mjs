// Turns one of our simple Markdown documents (headings, paragraphs, lists, tables, bold, code) into a PDF with the Playwright
// browser the tests already use. Usage: node scripts/md-to-pdf.mjs docs/business/business-plan-v2.md docs/business/out.pdf
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error("usage: node scripts/md-to-pdf.mjs <in.md> <out.pdf>"); process.exit(1); }

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>");
const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

const lines = readFileSync(src, "utf8").split(/\r?\n/);
let html = "";
for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  const h = /^(#{1,4}) (.*)/.exec(l);
  if (h) html += `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
  else if (l.startsWith("|")) {
    const rows = [];
    while (lines[i]?.startsWith("|")) rows.push(cells(lines[i++]));
    i--;
    const [head, , ...body] = rows;
    html += `<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  } else if (/^(-|\d+\.) /.test(l)) {
    const tag = l.startsWith("-") ? "ul" : "ol";
    const items = [];
    while (/^(-|\d+\.) /.test(lines[i] ?? "")) items.push(lines[i++].replace(/^(-|\d+\.) /, ""));
    i--;
    html += `<${tag}>${items.map((x) => `<li>${inline(x)}</li>`).join("")}</${tag}>`;
  } else if (l.trim()) html += `<p>${inline(l)}</p>`;
}

const css = `body{font-family:"Segoe UI",Arial,"Nirmala UI","Noto Sans Bengali",sans-serif;font-size:10.5pt;line-height:1.45;color:#14241d}
h1{font-size:19pt;color:#0f4d3a;border-bottom:3px solid #0f4d3a;padding-bottom:6px}
h2{font-size:13pt;color:#0f4d3a;margin-top:18px;break-after:avoid}
table{border-collapse:collapse;width:100%;margin:8px 0;break-inside:avoid}
th{background:#0f4d3a;color:#fff;text-align:left}th,td{border:1px solid #c9d6cf;padding:4px 7px;vertical-align:top}
li{margin:2px 0}code{font-family:Consolas,monospace;font-size:9.5pt}`;

// Uses Playwright's own browser, or an installed Chrome or Edge when that one has not been downloaded.
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" })).catch(() => chromium.launch({ channel: "msedge" }));
const page = await browser.newPage();
await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style>${html}`);
await page.pdf({ path: out, format: "A4", printBackground: true, margin: { top: "16mm", bottom: "16mm", left: "15mm", right: "15mm" },
  displayHeaderFooter: true, headerTemplate: "<span></span>",
  footerTemplate: `<div style="width:100%;text-align:center;font-size:8px;color:#666"><span class="pageNumber"></span> / <span class="totalPages"></span></div>` });
await browser.close();
console.log(`wrote ${out}`);
