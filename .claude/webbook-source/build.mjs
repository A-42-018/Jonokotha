import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import a from "./data/a.mjs"; import b from "./data/b.mjs"; import c from "./data/c.mjs"; import d from "./data/d.mjs";
import e from "./data/e.mjs"; import f from "./data/f.mjs"; import g from "./data/g.mjs";
import "./data/update-2026-12-13.mjs";
import { chapters } from "./chapters.mjs";
import { guideProblems, testingSection } from "./testing.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.resolve(here, "../../docs/webbook/jonokotha-webbook.html");

/* ---------- helpers ---------- */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const BND = "০১২৩৪৫৬৭৮৯";
export const bn = (n) => String(n).replace(/\d/g, (x) => BND[x]);
const bnWp = (s) => String(s).replace(/(?<![A-Za-z])\d/g, (x) => BND[x]); // keeps U6, U10 as they are
export const bi = (en, b) => `<span class="en" lang="en">${en}</span><span class="sep" aria-hidden="true"> · </span><span class="bn" lang="bn">${b}</span>`;
export const P = (en, b, cls = "") => `<p class="en${cls ? " " + cls : ""}" lang="en">${en}</p><p class="bn${cls ? " " + cls : ""}" lang="bn">${b}</p>`;
const num = (n) => `<span class="num"><span class="en">${n}</span><span class="bn" lang="bn">${bn(n)}</span></span>`;
const T = (en, b, tag = "h4") => `<${tag} class="t"><span class="en" lang="en">${en}</span><span class="bn" lang="bn">${b}</span></${tag}>`;

const ST = { built: ["Built", "তৈরি আছে"], partial: ["Partial", "আংশিক"], planned: ["Planned", "পরিকল্পিত"] };
const chip = (st, mini = false) => `<span class="chip ${st}${mini ? " mini" : ""}">${bi(ST[st][0], ST[st][1])}</span>`;

const WHO = { c: ["Citizens", "নাগরিক"], o: ["Office staff and MP", "অফিসের কর্মী ও এমপি"], a: ["Administrators and moderators", "অ্যাডমিন ও মডারেটর"], j: ["Judges and partners", "বিচারক ও সহযোগী"] };
const JP = {
  inn: { n: ["Innovation and AI-native design", "উদ্ভাবন ও এআই-কেন্দ্রিক নকশা"], s: ["AI drafts, summarises and checks; people decide. Voice and Banglish input.", "এআই খসড়া করে, সারাংশ দেয় ও যাচাই করে; মানুষ সিদ্ধান্ত নেয়। কণ্ঠ ও বাংলিশে লেখা বোঝে।"] },
  tech: { n: ["Technical excellence and architecture", "প্রযুক্তিগত উৎকর্ষ ও স্থাপত্য"], s: ["Rules enforced inside the database, a logged AI wrapper with fallbacks, tests and an evaluation gate.", "ডাটাবেসের ভেতরেই নিয়ম, নথিভুক্ত ও বিকল্পসহ এআই-মোড়ক, পরীক্ষা এবং মূল্যায়নের শর্ত।"] },
  biz: { n: ["Business value and commercial viability", "ব্যবসায়িক মূল্য ও বাণিজ্যিক সম্ভাব্যতা"], s: ["A triaged queue and tools that save office effort, and a path to a pilot. No pilot has run, and no saving or cost has been measured yet.", "অফিসের শ্রম বাঁচানোর সারি ও সরঞ্জাম, আর পাইলটের পথ। এখনো কোনো পাইলট চলেনি, সাশ্রয় বা খরচও মাপা হয়নি।"] },
  glob: { n: ["Global scalability and real-world impact", "বৈশ্বিক স্কেলযোগ্যতা ও বাস্তব প্রভাব"], s: ["Bangla and English, built for weak phones and networks, country settings kept as data, open interfaces. Only one country is set up.", "বাংলা ও ইংরেজি, দুর্বল ফোন ও নেটওয়ার্কের জন্য বানানো, দেশের সেটিং ডাটা হিসেবে রাখা, খোলা সংযোগ। এখন একটি দেশই ঠিক করা আছে।"] },
  resp: { n: ["Responsible AI, data sovereignty and presentation", "দায়িত্বশীল এআই, তথ্যের সার্বভৌমত্ব ও উপস্থাপনা"], s: ["Human approval, personal data removal, an audit trail, honest labels and hidden small groups. Several legal and privacy documents are still drafts.", "মানুষের অনুমোদন, ব্যক্তিগত তথ্য সরানো, অডিট-নথি, সৎ লেবেল ও ছোট দল লুকানো। গোপনীয়তা ও আইনি কিছু নথি এখনো খসড়া।"] },
};
const JP_ORDER = ["inn", "tech", "biz", "glob", "resp"];

const SW = {
  r11: ["The database switch is on. The page appears only where the matching page setting is also on; it is not yet set on the live host, and the live site is off.", "ডাটাবেসের সুইচ চালু। পাতাটি দেখা যায় কেবল যেখানে পাতার সেটিংও চালু; চালু হোস্টে তা এখনো বসানো হয়নি, আর সাইটটি এখন বন্ধ।"],
  r2: ["The database switch is on. The page appears only where the matching page setting is also on; it is not yet set on the live host, and the live site is off.", "ডাটাবেসের সুইচ চালু। পাতাটি দেখা যায় কেবল যেখানে পাতার সেটিংও চালু; চালু হোস্টে তা এখনো বসানো হয়নি, আর সাইটটি এখন বন্ধ।"],
  dadu: ["The database switch is on. The page appears only where the matching page setting is also on; it is not yet set on the live host, and the live site is off.", "ডাটাবেসের সুইচ চালু। পাতাটি দেখা যায় কেবল যেখানে পাতার সেটিংও চালু; চালু হোস্টে তা এখনো বসানো হয়নি, আর সাইটটি এখন বন্ধ।"],
};

const TIER = {};
for (const id of ["e-outlabel", "e-replycheck", "e-realrun", "e-abuse", "e-fresh", "g-replay", "g-kit", "f-explainer", "f-dateline", "f-faq", "e-trustband"]) TIER[id] = 1;
for (const id of ["a-receipt", "a-letter", "c-noticeboard", "c-journey", "c-decisions", "c-realanswer", "c-iask", "c-askproject", "d-gauges", "d-map", "d-gap", "d-recurring", "d-nudge", "d-checklist", "d-photoflag"]) TIER[id] = 2;
for (const id of ["d-shadow", "e-chain", "e-trustchip", "b-whoopened", "c-themes", "c-meetings", "f-reader"]) TIER[id] = 3;
const TIERTXT = {
  1: ["First priority in the plan (Tier 1).", "পরিকল্পনায় প্রথম অগ্রাধিকার (ধাপ ১)।"],
  2: ["Second priority: started only if the first tier is done (Tier 2).", "দ্বিতীয় অগ্রাধিকার: প্রথম ধাপ শেষ হলেই শুরু (ধাপ ২)।"],
  3: ["Last priority: after the cut line, and probably dropped (Tier 3).", "সবার শেষে: সীমারেখার পরে, সম্ভবত বাদ পড়বে (ধাপ ৩)।"],
};

export const GROUPS = [
  { k: "A", id: "grp-a", name: ["Report a problem", "সমস্যা জানানো"], items: a,
    intro: ["Everything a citizen does from the first sentence to the reference number.", "প্রথম বাক্য লেখা থেকে রেফারেন্স নম্বর পাওয়া পর্যন্ত নাগরিক যা যা করেন।"] },
  { k: "B", id: "grp-b", name: ["Track and follow", "অনুসরণ ও খোঁজখবর"], items: b,
    intro: ["What happens after sending: the public page, the progress timeline and the ways to follow it.", "পাঠানোর পর কী হয়: প্রকাশ্য পাতা, অগ্রগতির সময়রেখা এবং তা অনুসরণের উপায়।"] },
  { k: "C", id: "grp-c", name: ["Civic participation", "নাগরিক অংশগ্রহণ"], items: c,
    intro: ["Ways to talk with the MP beyond a single problem: questions, ideas, polls, budgets, projects and public records.", "একটি সমস্যার বাইরেও এমপির সঙ্গে কথা বলার উপায়: প্রশ্ন, প্রস্তাব, জরিপ, বাজেট, প্রকল্প ও প্রকাশ্য নথি।"] },
  { k: "D", id: "grp-d", name: ["The MP office", "এমপির অফিস"], items: d,
    intro: ["What the MP’s office sees and does with each report.", "প্রতিটি অভিযোগ নিয়ে এমপির অফিস কী দেখে ও কী করে।"] },
  { k: "E", id: "grp-e", name: ["Trust, safety and responsible AI", "আস্থা, নিরাপত্তা ও দায়িত্বশীল এআই"], items: e,
    intro: ["How the product keeps people in control and keeps its promises checkable.", "পণ্যটি কীভাবে মানুষকে নিয়ন্ত্রণে রাখে এবং নিজের প্রতিশ্রুতি যাচাইযোগ্য রাখে।"] },
  { k: "F", id: "grp-f", name: ["Language and access", "ভাষা ও সহজ ব্যবহার"], items: f,
    intro: ["Who can use it and how: languages, voice, simple language, accessibility and phones.", "কে কীভাবে ব্যবহার করতে পারবেন: ভাষা, কণ্ঠ, সহজ ভাষা, সহজ-ব্যবহার ও ফোন।"] },
  { k: "G", id: "grp-g", name: ["For judges and partners", "বিচারক ও সহযোগীদের জন্য"], items: g,
    intro: ["What judges and partners can see, try and check.", "বিচারক ও সহযোগীরা কী দেখতে, চেষ্টা করতে ও যাচাই করতে পারবেন।"] },
];
const ALL = GROUPS.flatMap((x) => x.items.map((it) => ({ ...it, grp: x.k })));
const BYID = Object.fromEntries(ALL.map((x) => [x.id, x]));

/* ---------- checks on the data ---------- */
const problems = [];
const seen = new Set();
for (const x of ALL) {
  if (seen.has(x.id)) problems.push("duplicate id " + x.id); seen.add(x.id);
  if (!["built", "partial", "planned"].includes(x.st)) problems.push("bad status " + x.id);
  if (x.st === "built" && !x.ev) problems.push("built without evidence " + x.id);
  if (x.st === "partial" && (!x.ev || !x.miss)) problems.push("partial without evidence or missing text " + x.id);
  if (x.st === "planned" && !x.wp) problems.push("planned without WP " + x.id);
  if (x.st !== "planned" && x.wp) problems.push("WP on a non-planned entry " + x.id);
  for (const k of ["name", "what", "help"]) if (!Array.isArray(x[k]) || x[k].length !== 2 || !x[k][0] || !x[k][1]) problems.push(k + " missing " + x.id);
  if (!x.who.length || !x.jp.length) problems.push("who/jp missing " + x.id);
}
for (const id of Object.keys(TIER)) { if (!BYID[id]) problems.push("tier id not found " + id); else if (BYID[id].st !== "planned") delete TIER[id]; }
problems.push(...guideProblems(ALL));
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

/* ---------- counts (computed, never typed) ---------- */
const count = (items) => ({ built: items.filter((x) => x.st === "built").length, partial: items.filter((x) => x.st === "partial").length, planned: items.filter((x) => x.st === "planned").length, total: items.length });
const TOTAL = count(ALL);
const GC = Object.fromEntries(GROUPS.map((x) => [x.k, count(x.items)]));
const JC = Object.fromEntries(JP_ORDER.map((k) => [k, count(ALL.filter((x) => x.jp.includes(k)))]));

/* ---------- entry rendering ---------- */
function codeList(ev) { return ev.split(" · ").map((p) => `<code>${esc(p.trim())}</code>`).join(" "); }
function entry(x) {
  const who = x.who.map((k) => `<li>${bi(esc(WHO[k][0]), esc(WHO[k][1]))}</li>`).join("");
  const jp = x.jp.map((k) => `<li>${bi(esc(JP[k].n[0]), esc(JP[k].n[1]))}</li>`).join("");
  let h = `<article class="entry f" id="${x.id}" data-st="${x.st}" data-grp="${x.grp}">`;
  h += `<header>${T(esc(x.name[0]), esc(x.name[1]))}${chip(x.st)}</header>`;
  h += `<div class="what">${P(esc(x.what[0]), esc(x.what[1]))}</div>`;
  h += `<div class="help"><span class="lbl">${bi("How it helps", "কীভাবে সাহায্য করে")}:</span> ${bi(esc(x.help[0]), esc(x.help[1]))}`;
  h += `<ul class="tags" aria-label="For"><li class="lbl" style="border:0;background:none;padding-left:0">${bi("For", "যাঁদের জন্য")}:</li>${who}</ul>`;
  h += `<ul class="tags jp" aria-label="Judging parts"><li class="lbl" style="border:0;background:none;padding-left:0">${bi("Judging parts", "বিচারের অংশ")}:</li>${jp}</ul></div>`;
  if (x.miss) h += `<div class="miss"><span class="lbl">${bi("What is missing", "যা এখনো নেই")}:</span>${P(esc(x.miss[0]), esc(x.miss[1]))}</div>`;
  if (x.note) h += `<div class="note"><span class="lbl">${bi("Good to know", "জেনে রাখুন")}:</span>${P(esc(x.note[0]), esc(x.note[1]))}</div>`;
  if (x.sw) h += `<p class="sw">${bi(esc(SW[x.sw][0]), esc(SW[x.sw][1]))}</p>`;
  h += `<dl class="meta">`;
  if (x.ev) h += `<dt>${bi("Evidence (files in the project)", "প্রমাণ (প্রকল্পের ফাইল)")}</dt><dd>${codeList(x.ev)}</dd>`;
  if (x.wp) h += `<dt>${bi("Work package", "কাজের প্যাকেজ")}</dt><dd>${bi(esc(x.wp), esc(bnWp(x.wp)))}</dd>`;
  if (x.wp && TIER[x.id]) h += `<dt>${bi("Priority", "অগ্রাধিকার")}</dt><dd class="pri">${bi(esc(TIERTXT[TIER[x.id]][0]), esc(TIERTXT[TIER[x.id]][1]))}</dd>`;
  if (x.where) h += `<dt>${bi("Where to find it", "কোথায় পাবেন")}</dt><dd>${x.where.split(", ").map((r) => `<code>${esc(r)}</code>`).join(" ")}</dd>`;
  h += `</dl><p class="testref"><a href="#t-${x.id}">${bi("How to test this", "কীভাবে পরীক্ষা করবেন")}</a></p></article>`;
  return h;
}
function gcountLine(cn) {
  return `<p class="gcounts">${bi(`${num(cn.total)} functions: ${num(cn.built)} built, ${num(cn.partial)} partial, ${num(cn.planned)} planned`, `${num(cn.total)}টি সুবিধা: ${num(cn.built)}টি তৈরি আছে, ${num(cn.partial)}টি আংশিক, ${num(cn.planned)}টি পরিকল্পিত`)}</p>`;
}
function groupSection(x) {
  return `<section class="group" id="${x.id}" aria-labelledby="${x.id}-h">
  <h3 id="${x.id}-h" class="t"><span class="en" lang="en"><span class="k">${x.k}</span>${esc(x.name[0])}</span><span class="bn" lang="bn">${esc(x.name[1])}</span></h3>
  ${P(esc(x.intro[0]), esc(x.intro[1]))}${gcountLine(GC[x.k])}
  ${x.items.map((it) => entry({ ...it, grp: x.k })).join("\n")}
  </section>`;
}

/* ---------- judging table ---------- */
function jpCell(k) {
  const items = ALL.filter((x) => x.jp.includes(k));
  const cn = JC[k];
  return `<td><span class="cellhead">${bi(esc(JP[k].n[0]), esc(JP[k].n[1]))}</span>
  <p class="jpsum">${bi(esc(JP[k].s[0]), esc(JP[k].s[1]))}</p>
  <p class="jpsum"><strong>${bi(`${num(cn.total)} functions`, `${num(cn.total)}টি সুবিধা`)}</strong>: ${bi(`${num(cn.built)} built, ${num(cn.partial)} partial, ${num(cn.planned)} planned`, `${num(cn.built)}টি তৈরি, ${num(cn.partial)}টি আংশিক, ${num(cn.planned)}টি পরিকল্পিত`)}</p>
  <ul>${items.map((x) => `<li class="f" data-st="${x.st}"><a href="#${x.id}">${bi(esc(x.name[0]), esc(x.name[1]))}</a> ${chip(x.st, true)}</li>`).join("")}</ul></td>`;
}
const judgingTable = `<p class="jt-note" id="jt-cap">${bi("Each function appears under every judging part it supports. A function can appear more than once.", "প্রতিটি সুবিধা যে যে বিচার-অংশে সাহায্য করে, সেখানে সেখানে আছে। একটি সুবিধা একাধিক জায়গায় থাকতে পারে।")}</p><div class="tablewrap"><table class="jt" aria-labelledby="jt-cap">
<thead><tr>${JP_ORDER.map((k) => `<th scope="col">${bi(esc(JP[k].n[0]), esc(JP[k].n[1]))}</th>`).join("")}</tr></thead>
<tbody><tr>${JP_ORDER.map(jpCell).join("")}</tr></tbody></table></div>`;

/* ---------- counts table ---------- */
const countsTable = `<div class="tablewrap"><table class="counts">
<caption class="jt-note">${bi("Counted from the entries in chapter 4, one status per entry.", "চতুর্থ অধ্যায়ের এন্ট্রি থেকে গোনা, প্রতিটি এন্ট্রির একটি অবস্থা।")}</caption>
<thead><tr><th scope="col">${bi("Group", "গ্রুপ")}</th><th scope="col" class="n sth built"><span class="colh">${bi("Built", "তৈরি আছে")}</span></th><th scope="col" class="n sth partial"><span class="colh">${bi("Partial", "আংশিক")}</span></th><th scope="col" class="n sth planned"><span class="colh">${bi("Planned", "পরিকল্পিত")}</span></th><th scope="col" class="n"><span class="colh">${bi("Total", "মোট")}</span></th></tr></thead>
<tbody>${GROUPS.map((x) => `<tr><th scope="row"><a href="#${x.id}"><strong>${x.k}</strong> ${bi(esc(x.name[0]), esc(x.name[1]))}</a></th><td class="n">${num(GC[x.k].built)}</td><td class="n">${num(GC[x.k].partial)}</td><td class="n">${num(GC[x.k].planned)}</td><td class="n">${num(GC[x.k].total)}</td></tr>`).join("")}</tbody>
<tfoot><tr><th scope="row">${bi("All groups", "সব গ্রুপ")}</th><td class="n">${num(TOTAL.built)}</td><td class="n">${num(TOTAL.partial)}</td><td class="n">${num(TOTAL.planned)}</td><td class="n">${num(TOTAL.total)}</td></tr></tfoot></table></div>`;

/* ---------- journeys (chips come from the entries, so they cannot disagree) ---------- */
function journey(steps) {
  return `<ol class="journey">${steps.map(([en, b, refs]) => {
    const list = refs.map((id) => BYID[id]);
    const worst = list.some((x) => x.st === "planned") ? "planned" : list.some((x) => x.st === "partial") ? "partial" : "built";
    const links = list.map((x) => `<a href="#${x.id}">${bi(esc(x.name[0]), esc(x.name[1]))}</a> ${chip(x.st, true)}`).join("; ");
    return `<li data-st="${worst}">${P(en, b)}<p class="refs">${bi("Functions used", "যেসব সুবিধা কাজে লাগে")}: ${links}</p></li>`;
  }).join("")}</ol>`;
}

/* ---------- chapters ---------- */
const ctx = { P, bi, T, esc, chip, num, bn, TOTAL, GC, JC, GROUPS, ALL, BYID, journey, judgingTable, countsTable, groupSection, JP, JP_ORDER, TIER };
const C = chapters(ctx);

/* ---------- navigation ---------- */
const navItems = [{ id: "testing", en: "Testing: your results", bn: "পরীক্ষা: আপনার ফল" }, ...C.nav]; // [{id, en, bn, sub?:[{id,en,bn}]}]
const navHtml = `<nav aria-label="Chapters · অধ্যায়"><ol>${navItems.map((n) => `<li><a href="#${n.id}">${bi(esc(n.en), esc(n.bn))}</a>${n.sub ? `<ol>${n.sub.map((s) => `<li><a href="#${s.id}">${bi(esc(s.en), esc(s.bn))}</a></li>`).join("")}</ol>` : ""}</li>`).join("")}</ol></nav>`;

const langBtns = (cls = "") => `<div class="ctl ${cls}" role="group" aria-label="Language · ভাষা"><button type="button" data-set-lang="both" aria-pressed="true">Both</button><button type="button" data-set-lang="en" aria-pressed="false" lang="en">English</button><button type="button" data-set-lang="bn" aria-pressed="false" lang="bn">বাংলা</button></div>`;
const filterBtns = (cls = "") => `<div class="ctl filter ${cls}" role="group" aria-label="Status filter · অবস্থা অনুযায়ী দেখুন">
<button type="button" data-set-filter="all" aria-pressed="true"><span class="l">${bi("All", "সব")}</span><span class="num"><span class="en">${TOTAL.total}</span><span class="bn">${bn(TOTAL.total)}</span></span></button>
<button type="button" data-set-filter="built" aria-pressed="false"><span class="l">${bi("Built", "তৈরি আছে")}</span><span class="num"><span class="en">${TOTAL.built}</span><span class="bn">${bn(TOTAL.built)}</span></span></button>
<button type="button" data-set-filter="partial" aria-pressed="false"><span class="l">${bi("Partial", "আংশিক")}</span><span class="num"><span class="en">${TOTAL.partial}</span><span class="bn">${bn(TOTAL.partial)}</span></span></button>
<button type="button" data-set-filter="planned" aria-pressed="false"><span class="l">${bi("Planned", "পরিকল্পিত")}</span><span class="num"><span class="en">${TOTAL.planned}</span><span class="bn">${bn(TOTAL.planned)}</span></span></button></div>`;

const css = fs.readFileSync(path.join(here, "style.css"), "utf8");
const js = fs.readFileSync(path.join(here, "app.js"), "utf8");
const testsJs = fs.readFileSync(path.join(here, "tests.js"), "utf8");
const testing = testingSection({ P, bi, esc, bn, chip, GROUPS, ALL });
const testLink = (cls) => `<a class="${cls}" href="#testing">${bi("Testing", "পরীক্ষা")}</a>`;

const html = `<!DOCTYPE html>
<html lang="en" data-lang="both">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="description" content="Jonokotha webbook: every function of the final website, how it helps, and whether it is built, partial or planned. English and Bangla.">
<title>Jonokotha Webbook · জনকথা ওয়েববুক</title>
<style>
${css}
</style>
<noscript><style>.panel{display:block;position:static;max-height:none;box-shadow:none}.menu-btn,.ctl,.live{display:none}</style></noscript>
</head>
<body data-filter="all">
<a class="skip" href="#main">Skip to the content · মূল অংশে যান</a>
<div id="sr-live" class="sr" role="status" aria-live="polite"></div>
<header class="top">
  <a class="brand" href="#top">জনকথা</a>
  <span class="grow"></span>
  ${testLink("tlink")}
  ${langBtns("hdr")}
  <button type="button" class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="panel">${bi("Menu", "সূচি")}</button>
</header>
<div class="wrap">
<aside id="panel" class="panel" aria-label="Contents and controls · সূচি ও নিয়ন্ত্রণ">
  <p class="pbrand">জনকথা · Webbook</p>
  <div class="lang-set"><p class="ctl-label">${bi("Language", "ভাষা")}</p>${langBtns()}</div>
  <p class="ctl-label">${bi("Show only", "শুধু দেখুন")}</p>
  ${filterBtns()}
  <p class="live"></p>
  <p class="ctl-label">${bi("Chapters", "অধ্যায়")}</p>
  ${navHtml}
  <p class="pnote">${bi("Only items marked Built exist today.", "শুধু “তৈরি আছে” চিহ্নিত অংশই আজ আছে।")}</p>
</aside>
<main id="main" tabindex="-1">
<span id="top"></span>
${C.cover}
<p class="teststart">${testLink("tbig")}</p>
${C.ch1}
${C.ch2}
${C.ch3}
<section class="chapter" id="ch4" aria-labelledby="ch4-h">
  <h2 id="ch4-h" class="t"><span class="en" lang="en"><span class="no">4.</span>Functionality catalogue</span><span class="bn" lang="bn"><span class="no">৪.</span>সুবিধার তালিকা</span></h2>
  ${C.ch4intro}
  ${langBtns("inline")}
  ${filterBtns("inline")}
  <p class="live"></p>
  ${GROUPS.map(groupSection).join("\n")}
</section>
${C.ch5}
${C.ch6(judgingTable)}
${C.ch7}
${C.ch8(countsTable)}
${C.ch9}
${testing}
<p class="foot">${C.footer}</p>
</main>
</div>
<script>
${js}
</script>
<script>
${testsJs}
</script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html, "utf8");
console.log("wrote", OUT, (html.length / 1024).toFixed(0) + " KB");
console.log("counts", JSON.stringify(TOTAL), JSON.stringify(GC));
console.log("judging", JSON.stringify(JC));
