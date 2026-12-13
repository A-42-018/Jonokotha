// Simulated work orders for demo mode: a "Sample Engineer Office" with one example order at each stage. Nothing reaches a server.
// The orders are kept in the browser tab (sessionStorage) so the office, engineer and citizen screens show the same story
// while someone clicks through them; closing the tab starts again.
import { ApiError } from "@/lib/api-client";
import type { EngineerOrder, ProgressStep, WaitingOrder, WorkOrder, WorkPhoto, WorkStage } from "@/lib/work-orders-api";
import { DEMO_SOLVED_COOKIE, DEMO_CASES, findCase } from "./cases";
import { ago, bi, dayOf, tx, type Bi, type Lang } from "./util";

type Text = Bi | string;
export interface DemoOrder {
  id: string; ref: string; stage: WorkStage; instructions: Text | null; due: string | null; scheduled: string | null; completion: Text | null; reason: Text | null; public: boolean; share: boolean;
  events: { stage: WorkStage; at: string; note: Text | null }[];
  photos: { id: string; phase: "progress" | "completion"; url: string; published: boolean }[];
}

export const SAMPLE_OFFICE = { id: "demo-engineer-office", name_bn: "নমুনা প্রকৌশল অফিস", name_en: "Sample Engineer Office", categories: [...new Set(DEMO_CASES.map((c) => c.category))] as string[] };
const OPEN: readonly WorkStage[] = ["sent", "accepted", "inspected", "scheduled", "in_progress", "done", "returned"];
const AFTER: Record<string, string> = { drainage: "drain-after", electricity: "light-after", roads: "pothole-after", waste: "waste-after", water: "project-water", education: "project-school" };
const sampleAfter = (ref: string) => `/demo/${AFTER[findCase(ref)?.category ?? ""] ?? "project-road"}.svg`;

const e = (stage: WorkStage, daysAgo: number, note: Bi | null = null) => ({ stage, at: ago(daysAgo), note });
const order = (id: string, ref: string, stage: WorkStage, rest: Partial<DemoOrder> & Pick<DemoOrder, "events">): DemoOrder =>
  ({ id, ref, stage, instructions: null, due: null, scheduled: null, completion: null, reason: null, public: true, share: true, photos: [], ...rest });

function seed(): DemoOrder[] {
  return [
    order("demo-wo-1", "JKD-2026-0109", "sent", { due: dayOf(10), instructions: bi("পানি নামার পথ বন্ধ আছে কি না দেখুন।", "Check whether the outlet for the water is blocked."), events: [e("sent", 1)] }),
    order("demo-wo-2", "JKD-2026-0111", "scheduled", { due: dayOf(12), scheduled: dayOf(3), events: [e("sent", 8), e("accepted", 7), e("inspected", 5, bi("রেলিংয়ের মাপ নেওয়া হয়েছে।", "The railing has been measured.")), e("scheduled", 4)] }),
    order("demo-wo-3", "JKD-2026-0103", "in_progress", { due: dayOf(-1), events: [e("sent", 6), e("accepted", 5), e("in_progress", 2, bi("দুটি বাতি বদলানো হয়েছে, একটি বাকি।", "Two lamps replaced, one still to do."))] }),
    order("demo-wo-4", "JKD-2026-0102", "done", {
      due: dayOf(2), instructions: bi("ড্রেন পরিষ্কার করে ময়লা সরিয়ে নিন।", "Clear the drain and take the rubbish away."), completion: bi("ড্রেন পরিষ্কার করা হয়েছে, পানি এখন নামছে।", "The drain was cleared and water now runs off."),
      events: [e("sent", 9), e("accepted", 8), e("inspected", 6), e("in_progress", 3), e("done", 0)], photos: [{ id: "demo-wp-4", phase: "completion", url: "/demo/drain-after.svg", published: false }],
    }),
    order("demo-wo-5", "JKD-2026-0105", "returned", {
      due: dayOf(4), completion: bi("পাইপ বদলানো হয়েছে।", "The pipe was replaced."), reason: bi("পাশের বাড়িতে পানি এখনও ঘোলা। আবার পরীক্ষা করুন।", "The neighbouring house still gets cloudy water. Please test again."),
      events: [e("sent", 2), e("accepted", 2), e("in_progress", 1), e("done", 1), e("returned", 0)], photos: [{ id: "demo-wp-5", phase: "completion", url: "/demo/project-water.svg", published: false }],
    }),
    order("demo-wo-6", "JKD-2026-0101", "verified", {
      completion: bi("গর্ত ভরাট করে রাস্তা সমান করা হয়েছে।", "The hole was filled and the road levelled."),
      events: [e("sent", 17), e("accepted", 16), e("inspected", 14), e("in_progress", 9), e("done", 7), e("verified", 6, bi("গর্ত ভরাট করে রাস্তা সমান করা হয়েছে।", "The hole was filled and the road levelled."))],
      photos: [{ id: "demo-wp-6", phase: "completion", url: "/demo/pothole-after.svg", published: true }],
    }),
  ];
}

const KEY = "jk_demo_work";
let cache: DemoOrder[] | null = null;
function orders(): DemoOrder[] {
  if (cache) return cache;
  try { const saved = sessionStorage.getItem(KEY); if (saved) return (cache = JSON.parse(saved) as DemoOrder[]); } catch { /* private window */ }
  return (cache = seed());
}
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* private window */ } };
/** Tests start from the examples again. */
export function resetDemoWork() { cache = null; solvedCookie(""); try { sessionStorage.removeItem(KEY); } catch { /* none */ } }
function solvedCookie(refs: string) {
  if (typeof document !== "undefined") document.cookie = `${DEMO_SOLVED_COOKIE}=${refs}; path=/; SameSite=Lax${refs ? "" : "; max-age=0"}`;
}
const solvedRefs = () => orders().filter((o) => o.stage === "verified").map((o) => o.ref).join(".");

const say = (t: Text | null, l: Lang) => (t === null ? null : typeof t === "string" ? t : tx(t, l));
const name = (l: Lang) => (l === "en" ? SAMPLE_OFFICE.name_en : SAMPLE_OFFICE.name_bn);
const at = (o: DemoOrder, stage: WorkStage) => [...o.events].reverse().find((x) => x.stage === stage)?.at ?? null;
const refuse = (rule: string) => new ApiError("rule_not_met", 409, { _: rule });
const find = (id: string) => { const o = orders().find((x) => x.id === id); if (!o) throw new ApiError("not_found", 404); return o; };
const move = (o: DemoOrder, stage: WorkStage, note: Text | null = null) => { o.stage = stage; o.events.push({ stage, at: new Date().toISOString(), note }); save(); };
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
let seq = 0;
const next = (p: string) => `${p}-${Date.now().toString(36)}-${seq++}`;

// MP office ---------------------------------------------------------------------------------------------------------------------
export function demoOfficeWork(ref: string, l: Lang) {
  const rows: WorkOrder[] = orders().filter((o) => o.ref === ref).reverse().map((o) => ({
    referral_id: o.id, stage: o.stage, instructions: say(o.instructions, l), due_date: o.due, scheduled_date: o.scheduled, completion_note: say(o.completion, l),
    completed_at: at(o, "done"), verified_at: at(o, "verified"), return_reason: say(o.reason, l), updated_at: o.events[o.events.length - 1].at,
    issue_agency_referrals: { agency_name: name(l), forwarded_at: o.events[0].at, visibility: o.public ? "public" : "office" },
  }));
  return { orders: rows, offices: [SAMPLE_OFFICE], category: findCase(ref)?.category ?? "other" };
}
export function demoSendWork(ref: string, b: Record<string, unknown>) {
  if (orders().some((o) => o.ref === ref && OPEN.includes(o.stage))) throw refuse("work_open");
  const o = order(next("demo-wo"), ref, "sent", { instructions: text(b.instructions), due: text(b.due_date), public: b.public !== false, share: b.share_photos !== false, events: [{ stage: "sent", at: new Date().toISOString(), note: null }] });
  orders().push(o);
  save();
  return { referral: o.id, ref, stage: o.stage };
}
export function demoCheckWork(id: string, action: string, b: Record<string, unknown>) {
  const o = find(id);
  if (o.stage !== "done") throw refuse("not_done");
  if (action === "verify") {
    const chosen = new Set(Array.isArray(b.photo_ids) ? b.photo_ids.map(String) : []);
    for (const p of o.photos) if (chosen.has(p.id)) p.published = true;
    move(o, "verified", o.completion);
    solvedCookie(solvedRefs());
  } else {
    o.reason = text(b.reason);
    move(o, "returned");
  }
  return { referral: o.id, stage: o.stage };
}
export const demoWaitingWork = (l: Lang): WaitingOrder[] => orders().filter((o) => o.stage === "done").map((o) => ({
  referral_id: o.id, stage: o.stage, due_date: o.due, completed_at: at(o, "done"), issues: { ref: o.ref, title: findCase(o.ref) ? tx(findCase(o.ref)!.title, l) : o.ref }, issue_agency_referrals: { agency_name: name(l) },
}));

// Engineer ----------------------------------------------------------------------------------------------------------------------
export const demoEngineerOrders = (l: Lang): EngineerOrder[] => orders().flatMap((o) => {
  const c = findCase(o.ref);
  if (!c) return [];
  const open = OPEN.includes(o.stage);
  return [{
    referral_id: o.id, ref: o.ref, title: tx(c.title, l), category: c.category, description: tx(c.description, l), area: tx(c.area, l), agency_name: name(l), stage: o.stage,
    instructions: say(o.instructions, l), due_date: o.due, scheduled_date: o.scheduled, sent_at: o.events[0].at, completed_at: at(o, "done"), return_reason: say(o.reason, l), completion_note: say(o.completion, l),
    lat: open ? c.lat : null, lng: open ? c.lng : null, exact: open,
  }];
});

/** The reporter's photos of the case: everything that is not already shown as an engineer photo. */
function reportPhotos(ref: string, l: Lang) {
  const used = new Set(orders().filter((o) => o.ref === ref).flatMap((o) => o.photos.map((p) => p.url)));
  return (findCase(ref)?.photos ?? []).filter((p) => !used.has(p.file)).map((p, i) => ({ id: `${ref}-p${i + 1}`, phase: "report" as const, url: p.file, caption: tx(p.caption, l), width: 640, height: 400 }));
}
export function demoEngineerPhotos(id: string, l: Lang): WorkPhoto[] {
  const o = find(id);
  return [...(o.share && OPEN.includes(o.stage) ? reportPhotos(o.ref, l) : []), ...o.photos.map((p) => ({ id: p.id, phase: p.phase, url: p.url, caption: null, width: 640, height: 400 }))];
}
export function demoAddPhoto(id: string, phase: unknown) {
  const o = find(id);
  if (o.photos.length >= 8) throw refuse("media_limit");
  // No file leaves the phone in the demo: a drawn sample stands in for the picture that was chosen.
  const p = { id: next("demo-wp"), phase: phase === "progress" ? ("progress" as const) : ("completion" as const), url: sampleAfter(o.ref), published: false };
  o.photos.push(p);
  save();
  return { id: p.id, phase: p.phase };
}
export function demoRemovePhoto(id: string, photo: string) {
  const o = find(id);
  o.photos = o.photos.filter((p) => p.id !== photo);
  save();
  return { removed: true };
}
const RANK: Partial<Record<WorkStage, number>> = { sent: 1, accepted: 2, inspected: 3, scheduled: 4, in_progress: 5, returned: 4 };
export function demoEngineerAction(id: string, action: string, b: Record<string, unknown>) {
  const o = find(id);
  const from = RANK[o.stage];
  if (!from) throw refuse("work_closed");
  if (action === "decline") {
    o.reason = text(b.reason);
    move(o, "declined");
  } else if (action === "submit") {
    if (!o.photos.some((p) => p.phase === "completion")) throw refuse("photo_needed");
    o.completion = text(b.note);
    o.reason = null;
    move(o, "done");
  } else {
    const to = String(b.stage) as WorkStage;
    if (!RANK[to] || RANK[to]! < from || (o.stage === "sent" && to !== "accepted")) throw refuse("work_closed");
    if (to === "scheduled") o.scheduled = text(b.scheduled_date);
    o.reason = null;
    move(o, to, text(b.note));
  }
  return { referral: o.id, stage: o.stage };
}

// Citizen -----------------------------------------------------------------------------------------------------------------------
export const demoWorkProgress = (ref: string, l: Lang): ProgressStep[] => orders().filter((o) => o.ref === ref && o.public).flatMap((o) => o.events.map((x) => ({
  agency_name: name(l), stage: x.stage, note: say(x.note, l), created_at: x.at, scheduled_date: x.stage === "scheduled" ? o.scheduled : null, due_date: o.due, current_stage: o.stage,
})));

/** The media list of a case. `office` also gets engineer photos that are not published yet, as the real route does for the office. */
export function demoCaseMedia(ref: string, l: Lang, office: boolean) {
  const work = orders().filter((o) => o.ref === ref).flatMap((o) => o.photos.filter((p) => office || p.published).map((p) => ({
    id: p.id, type: "image" as const, url: p.url, caption: null, width: 640, height: 400, phase: p.phase,
    ...(office ? { visibility: p.published ? "public" : "private", moderation_status: p.published ? "approved" : "pending" } : {}),
  })));
  return [...reportPhotos(ref, l).map((p) => ({ ...p, type: "image" as const })), ...work];
}
