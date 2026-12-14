import { detectEmergency } from "../emergency";
import { normalizeDigits } from "../digits";
import { redactPii } from "../pii";
import { INTENTS, matchIntent } from "./intents";
import { search } from "./kb";
import { asksWhichOffice, officeAnswer } from "./offices";
import { guideFor, isPageQuestion, renderGuide } from "./pagehelp";
import { askedQuestion, liveFlags, navigateTo, pageBySlug, toTarget, type Flags, type Slug } from "./navigate";
import { clean, normalize, replyLang } from "./normalize";
import { starters } from "./starters";
import type { Block, ChatRequest, ChatResponse, Lang, Mood } from "./types";

/**
 * Dadu's scripted brain. Order matters and is part of the safety design:
 *   1. emergency words get fixed, reviewed guidance and nothing else (masterplan §17.8)
 *   2. "how do I use this page?" gets the page's own guide
 *   3. voice only: a page name plus a go-cue or a wish opens the page (after a countdown on the client)
 *   4. keyword intents, then BM25 search over what the site already says
 *   5. otherwise "I am not sure", with chips and a way to a person
 * No model is involved here. The optional model layer (src/lib/ai/helper.ts) only sees what is left over, and only for signed-in people.
 */
export interface Ctx { signedIn: boolean; flags?: Flags; loginUrl: (path: string) => string }

const text = (t: string): Block => ({ type: "text", text: t });
export { starters };
export const unknownText = (lang: Lang) => (lang === "bn"
  ? "এ বিষয়ে আমি নিশ্চিত নই। আমি জনকথা ব্যবহারে সাহায্য করি: সমস্যা জানানো, এমপি খোঁজা, রিপোর্টের অবস্থা, গোপনীয়তা বা লগইন। নিচের কিছু বেছে নিন, বা সাহায্যের পাতা দেখুন।"
  : "I am not sure about that. I can help with using Jonokotha: reporting a problem, finding your MP, the status of a report, privacy or signing in. Pick one of these, or see the help page.");

/** Intents that are settled by what the person said or did, not by a keyword guess: the model layer never overrides them. */
const SETTLED = new Set(["greet", "thanks", "who", "emergency", "page_help"]);
/**
 * Should the optional model layer (src/lib/ai/helper.ts) try this question? Yes unless the scripted brain was sure: a spoken page change, an emergency, a greeting,
 * a page guide, or a keyword match with a score of 3 or more (confidence 0.95). Before 2026-12-14 a score of 2 (0.8) counted as sure, and a single common word such as "report"
 * reached 0.8, so the model never saw the questions the keywords got wrong.
 */
export const needsModel = (out: Pick<ChatResponse, "source" | "intent" | "confidence">): boolean =>
  out.source === "kb" || out.intent === "out_of_scope" || (out.source === "rules" && out.confidence < 0.9 && !out.intent.startsWith("nav_") && !SETTLED.has(out.intent));

function links(slugs: Slug[] | undefined, lang: Lang, flags: Flags): Block[] {
  return (slugs ?? []).flatMap((s) => { const p = pageBySlug(s, flags); return p ? [{ type: "link", href: p.href, label: p.label[lang] } as Block] : []; });
}

// A local problem said plainly ("পানি নেই", "rasta vanga"): a thing citizens report together with what is wrong with it.
const THING = /(রাস্তা|সেতু|কালভার্ট|পানি|বিদ্যুৎ|বাতি|ড্রেন|নালা|নর্দমা|জলাবদ্ধতা|ময়লা|আবর্জনা|গ্যাস|মশা)/;
const TROUBLE = /(নেই|নাই|ভাঙা|ভাঙ্গা|ভেঙে|বন্ধ|খারাপ|গর্ত|জমে|দুর্গন্ধ|সমস্যা|আসে না|হয় না|\b(ase|ashe|hoy|hoi) na\b)/;

export function reply(req: ChatRequest, ctx: Ctx): ChatResponse {
  const flags = ctx.flags ?? liveFlags();
  const last = [...req.messages].reverse().find((m) => m.role === "user")?.text ?? "";
  const lang = replyLang(last, req.lang);
  const done = (blocks: Block[], intent: string, confidence: number, source: ChatResponse["source"], mood: Mood = "talk"): ChatResponse => ({ blocks, intent, confidence, source, lang, mood });

  if (!clean(last)) return done([text(INTENTS[0].reply[lang]), { type: "chips", items: starters(req.page, lang) }], "greet", 1, "rules", "greet");

  const em = detectEmergency(last);
  if (em) return done([{ type: "emergency", text: em.guidance[lang], numbers: em.numbers }], "emergency", 1, "emergency", "sorry");

  const norm = normalize(normalizeDigits(last));
  if (isPageQuestion(norm)) {
    const g = guideFor(req.page);
    return done([text(renderGuide(g, lang))], "page_help", 1, "rules");
  }

  if (req.voice) {
    const p = navigateTo(last, flags);
    if (p) {
      const t = toTarget(p, lang, ctx.signedIn, ctx.loginUrl);
      return done([{ type: "navigate", href: t.href, label: t.label, say: t.say }], `nav_${p.slug}`, 1, "rules", "happy");
    }
  }

  const m = matchIntent(last);
  if (m) {
    const i = m.intent;
    // "I want to …" without a question word goes straight to the page, but only by voice (typed chat never moves the page).
    // An answer about a page behind a switch that is off says so, instead of describing a page nobody can open.
    if (i.flag && !flags[i.flag]) return done([text(lang === "bn" ? "এই সুবিধা এখনো চালু হয়নি। সাহায্যের পাতায় জনকথায় এখন কী কী আছে, তা দেখতে পারেন।" : "This feature is not switched on yet. The help page shows what Jonokotha has now."), ...links(["help"], lang, flags)], i.id, m.confidence, "rules");
    const blocks: Block[] = [text(i.reply[lang]), ...links(i.links, lang, flags)];
    if (i.chips?.length) blocks.push({ type: "chips", items: i.chips.map((c) => ({ label: c[lang], send: c[lang] })) });
    return done(blocks, i.id, m.confidence, "rules", i.mood ?? (i.id === "thanks" ? "happy" : "talk"));
  }

  // "Who deals with a blocked drain?": answer from the offices list, or at least point to the page that shows it (B3).
  if (asksWhichOffice(last) || asksWhichOffice(norm)) {
    const a = officeAnswer(last, lang) ?? officeAnswer(norm, lang);
    const go: Block = { type: "link", href: "/transparency/network", label: lang === "bn" ? "কোন সমস্যা কোন অফিস দেখে" : "Who handles what" };
    return done([text(a ?? (lang === "bn" ? "কোন অফিস দেখে, তা এই লেখা থেকে ঠিক বুঝতে পারছি না। নিচের পাতায় সব ধরনের সমস্যার তালিকা আছে।" : "I cannot tell from this which office it is. The page below lists the offices for each kind of problem.")), go], "office_lookup", a ? 0.8 : 0.5, "rules");
  }

  if (THING.test(norm) && TROUBLE.test(norm)) {
    const report = INTENTS.find((i) => i.id === "report")!;
    return done([text(report.reply[lang]), ...links(report.links, lang, flags)], "report", 0.6, "rules");
  }

  const hits = search(askedQuestion(last) ? norm : norm, 2);
  if (hits.length > 0) {
    const e = hits[0].entry;
    const link: Block[] = e.page ? links([slugForRoute(e.page)].filter(Boolean) as Slug[], lang, flags) : [];
    return done([text(e.text[lang]), ...link], e.id, Math.min(0.7, 0.4 + hits[0].score / 20), "kb");
  }

  return done([text(unknownText(lang)), { type: "chips", items: starters(req.page, lang) }, { type: "handoff", links: [{ href: "/help", label: lang === "bn" ? "সাহায্যের পাতা" : "Help page" }, { href: "/help/contact", label: lang === "bn" ? "যোগাযোগ" : "Contact" }] }], "out_of_scope", 0, "rules", "sorry");
}

const ROUTE_SLUG: Record<string, Slug> = { "/": "home", "/report": "report", "/me": "me", "/area": "area", "/projects": "projects", "/ideas": "ideas", "/ideas/new": "ideaNew", "/ask": "ask", "/ask/inbox": "askInbox", "/notices": "notices", "/trust": "trust", "/login": "login", "/mp": "mp", "/polls": "polls", "/notifications": "notifications", "/settings": "settings", "/help": "help", "/help/contact": "contact", "/about": "about", "/privacy": "privacy", "/terms": "terms", "/accessibility": "accessibility", "/consultations": "consultations", "/commitments": "commitments", "/priorities": "priorities", "/budget": "budget", "/budgeting": "budgeting", "/open-data": "openData", "/mp-records": "mpRecords", "/rti": "rti", "/volunteer": "volunteer", "/transparency": "transparency" };
const slugForRoute = (r: string): Slug | undefined => ROUTE_SLUG[r];
