import type { SupabaseClient } from "@supabase/supabase-js";
import { KEY_RE } from "./constituency";

/**
 * P5-20: the area widget a news site can put in an iframe (docs/widget.md). Free, read-only, and built only from what any visitor
 * can read, as the anonymous role. Plain HTML with no scripts, so it costs the host page almost nothing.
 */
export type WidgetLang = "bn" | "en";
export interface WidgetData {
  key: string; nameBn: string; nameEn: string; sample: boolean;
  reported: number; inProgress: number; resolved: number;
  cases: { ref: string; title: string; status: string; created_at: string }[];
}

const DAYS = 90;
const GROUP: Record<string, "reported" | "inProgress" | "resolved"> = {
  submitted: "reported", under_review: "reported", needs_information: "reported", acknowledged: "reported", assigned: "reported", reopened: "reported",
  referred_to_authority: "inProgress", in_progress: "inProgress", resolved: "resolved", closed: "resolved",
};

const T = {
  bn: { heading: "এলাকার সমস্যা", period: `গত ${DAYS.toLocaleString("bn-BD")} দিনে প্রকাশ্য রিপোর্ট`, reported: "অপেক্ষায়", inProgress: "কাজ চলছে", resolved: "সমাধান হয়েছে", latest: "সাম্প্রতিক রিপোর্ট", none: "এখনও কোনো প্রকাশ্য রিপোর্ট নেই।", report: "সমস্যা জানান", source: "তথ্য: জনকথা", sample: "নমুনা তথ্য, আসল নয়" },
  en: { heading: "Problems in", period: `Public reports from the last ${DAYS} days`, reported: "Waiting", inProgress: "In progress", resolved: "Resolved", latest: "Latest reports", none: "No public reports yet.", report: "Report a problem", source: "Data: Jonokotha", sample: "Sample data, not real" },
} as const;

export async function widgetData(sb: SupabaseClient, key: string): Promise<WidgetData | null> {
  if (!KEY_RE.test(key)) return null;
  const area = await sb.from("constituencies").select("key,name_bn,name_en,is_demo").eq("key", key).eq("is_active", true).maybeSingle();
  if (area.error) throw area.error;
  if (!area.data) return null;
  const from = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
  const [snap, cases] = await Promise.all([
    sb.rpc("constituency_snapshot", { p_key: key, p_from: from }),
    sb.from("public_cases").select("ref,title,status_detail,created_at").eq("constituency_key", key).in("status_detail", Object.keys(GROUP)).order("created_at", { ascending: false }).limit(4),
  ]);
  if (snap.error) throw snap.error;
  if (cases.error) throw cases.error;
  const n = snap.data as { reported: number; in_progress: number; resolved: number };
  return {
    key, nameBn: area.data.name_bn, nameEn: area.data.name_en, sample: !!area.data.is_demo,
    reported: n.reported, inProgress: n.in_progress, resolved: n.resolved,
    cases: (cases.data ?? []).map((c) => ({ ref: c.ref as string, title: c.title as string, status: c.status_detail as string, created_at: c.created_at as string })),
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const CSS = `*{box-sizing:border-box;margin:0}body{font:15px/1.5 "Hind Siliguri","Noto Sans Bengali",system-ui,sans-serif;color:#17211d;background:#fff;padding:14px;border:1px solid #d9e2dd;border-radius:12px}
h1{font-size:18px;line-height:1.35}p.m{color:#52615a;font-size:13px}.s{display:inline-block;background:#fdeed2;color:#6b4300;border-radius:99px;padding:1px 10px;font-size:12px}
ul{list-style:none;padding:0}.n{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0}.n li{background:#f1f6f3;border-radius:8px;padding:8px;text-align:center;font-size:13px}.n b{display:block;font-size:22px;color:#0b6b46}
h2{font-size:14px;margin:12px 0 4px}.c li{border-top:1px solid #e6ece9;padding:7px 0}.c a{color:#17211d;text-decoration:none;display:block}.c a:hover,.c a:focus{text-decoration:underline}.c span{color:#52615a;font-size:12px}
.f{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap}.b{background:#c2410c;color:#fff;text-decoration:none;border-radius:99px;padding:8px 18px;font-weight:600}.f a.l{color:#0b6b46;font-size:13px}`;

export function widgetHtml(d: WidgetData, lang: WidgetLang, site: string): string {
  const t = T[lang];
  const name = esc(lang === "bn" ? d.nameBn : d.nameEn);
  const num = (n: number) => n.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB");
  const day = (iso: string) => new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
  const out = (path: string, label: string, cls = "") => `<a${cls ? ` class="${cls}"` : ""} href="${esc(site + path)}" target="_blank" rel="noopener">${label}</a>`;
  const counts = (["reported", "inProgress", "resolved"] as const).map((k) => `<li><b>${num(d[k])}</b>${t[k]}</li>`).join("");
  const list = d.cases.length
    ? `<ul class="c">${d.cases.map((c) => `<li>${out(`/issue/${encodeURIComponent(c.ref)}`, `${esc(c.title)}<br><span>${t[GROUP[c.status] ?? "reported"]} · ${day(c.created_at)}</span>`)}</li>`).join("")}</ul>`
    : `<p class="m">${t.none}</p>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${t.heading} ${name}</title><style>${CSS}</style></head><body>
<h1>${lang === "bn" ? `${name}: ${t.heading}` : `${t.heading} ${name}`}</h1>${d.sample ? `<p class="s">${t.sample}</p>` : ""}<p class="m">${t.period}</p>
<ul class="n">${counts}</ul><h2>${t.latest}</h2>${list}
<div class="f">${out("/report", t.report, "b")}${out("/transparency", t.source, "l")}</div></body></html>`;
}

/** The widget may be framed anywhere; in exchange it can load nothing, run nothing and submit nothing. */
export const WIDGET_HEADERS: Record<string, string> = {
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors *",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};
