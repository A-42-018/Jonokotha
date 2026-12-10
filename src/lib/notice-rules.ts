/**
 * Notices (NT-N1, migration 0304): the lists and plain checks shared by the browser forms and the server. No imports, so a screen can use it without
 * pulling server code. The database enforces the same rules again (check constraints and the functions notice_apply, notice_missing and notice_publish_core);
 * this file only lets a form say what is wrong before it is sent. The domain suffixes are DATA (the table gov_source_domains): a caller passes them in,
 * and nothing here names a country's domain. tests/unit/notice-rules.test.ts keeps these lists equal to the migration's check constraints.
 */
export const NOTICE_KINDS = [
  "notice", "press_release", "gazette", "circular", "order", "job_circular", "tender", "awareness", "admission_scholarship",
  "auction", "public_hearing", "event", "result", "service_change", "emergency",
] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** Plain, spoken Bangla and English names of the kinds. A native speaker reads the Bangla before launch. */
export const KIND_LABELS: Record<NoticeKind, { bn: string; en: string }> = {
  notice: { bn: "নোটিশ", en: "Notice" },
  press_release: { bn: "সরকারি খবর", en: "Press release" },
  gazette: { bn: "গেজেট", en: "Gazette" },
  circular: { bn: "পরিপত্র", en: "Circular" },
  order: { bn: "আদেশ", en: "Order" },
  job_circular: { bn: "চাকরির খবর", en: "Job circular" },
  tender: { bn: "দরপত্র", en: "Tender" },
  awareness: { bn: "সচেতনতার বার্তা", en: "Awareness message" },
  admission_scholarship: { bn: "ভর্তি ও বৃত্তি", en: "Admission and scholarship" },
  auction: { bn: "নিলাম", en: "Auction" },
  public_hearing: { bn: "গণশুনানি", en: "Public hearing" },
  event: { bn: "অনুষ্ঠান", en: "Event" },
  result: { bn: "ফল", en: "Result" },
  service_change: { bn: "সেবার পরিবর্তন", en: "Service change" },
  emergency: { bn: "জরুরি খবর", en: "Emergency" },
};

/** The controlled list of topics (at most 5 per notice). */
export const NOTICE_TOPICS = [
  "health", "education", "agriculture", "fisheries", "livestock", "environment", "disaster", "transport", "roads", "water", "energy", "local_government",
  "law_order", "finance", "jobs", "land", "housing", "social_welfare", "digital", "culture", "sports", "other",
] as const;
export type NoticeTopic = (typeof NOTICE_TOPICS)[number];
export const MAX_TOPICS = 5;

export const NOTICE_ORIGINS = ["collector", "office", "admin"] as const;
export type NoticeOrigin = (typeof NOTICE_ORIGINS)[number];

export const NOTICE_STATUSES = ["collected", "draft", "submitted", "published", "withdrawn", "rejected", "hidden"] as const;
export type NoticeStatus = (typeof NOTICE_STATUSES)[number];

export const SCOPE_LEVELS = ["national", "division", "district", "upazila", "city", "union", "ward", "constituency"] as const;
export type ScopeLevel = (typeof SCOPE_LEVELS)[number];
/** Scopes whose areas are administrative units (the unit's level must equal the scope). */
export type UnitScope = Exclude<ScopeLevel, "national" | "constituency">;

export const FILE_MIME = ["application/pdf", "image/jpeg", "image/png"] as const;
export const MAX_FILE_BYTES = 10_000_000;
export const MAX_FILES = 10;
export const MAX_AREAS = 50;
export const FIELD_MAX = { title: 200, summary: 1000, body: 5000, memo: 100, closingNote: 120, reason: 500, note: 500, url: 500, fileTitle: 200 } as const;

// ---- text -------------------------------------------------------------------------------------------------------------------------------------------------

/** Bangla (and Arabic-Indic) digits to ASCII digits. */
export function normalizeDigits(s: string): string {
  return s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}
/** A memo number as stored: trimmed, Bangla digits turned into ASCII digits. Empty = none. */
export const normalizeMemoNo = (s: string | null | undefined): string | null => { const v = (s ?? "").trim(); return v ? normalizeDigits(v) : null; };

/** Why a text field is refused (the same rule as notice_txt in the database): control characters and HTML tags are never stored. */
export function plainTextProblem(s: string, max: number): "too_long" | "not_plain" | null {
  const v = s.trim();
  if (v.length > max) return "too_long";
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v) || /<[A-Za-z/!?]/.test(v)) return "not_plain";
  return null;
}

// ---- links --------------------------------------------------------------------------------------------------------------------------------------------------

const HOST_RE = /^https:\/\/([a-z0-9.-]+)(?::[0-9]*)?(?:[/?#]|$)/;
/** The host of an https link, read the strict way (no user info, no backslash); null when the link is not a plain https link. */
export function hostOf(url: string): string | null {
  const m = HOST_RE.exec(url.trim().toLowerCase());
  return m ? m[1] : null;
}
/**
 * True when the https link sits on an allowlisted suffix. A suffix with a leading dot matches subdomains only; one without matches that host and its subdomains.
 * An empty list allows nothing (a missing list is never "allow everything"). Same rule as notice_domain_ok in the database.
 */
export function domainAllowed(url: string, suffixes: readonly string[]): boolean {
  const host = hostOf(url);
  if (!host) return false;
  return suffixes.some((raw) => {
    const s = raw.trim().toLowerCase();
    if (!s) return false;
    return s.startsWith(".") ? host.endsWith(s) : host === s || host.endsWith(`.${s}`);
  });
}
/** A suffix as the allowlist stores it. */
export const SUFFIX_RE = /^\.?[a-z0-9][a-z0-9.-]*[a-z0-9]$/;

const TRACKING = /^(utm_[a-z0-9_]*|fbclid|gclid|mc_cid|mc_eid)(=|$)/i;
/**
 * One official page written one way: lower-case host, no ":443", no fragment, no tracking parameters, no trailing slash, parameters in order.
 * Same result as notice_canonical_url in the database (tests/unit/notice-rules.test.ts lists the cases the database test reuses). Null when not an https link.
 */
export function canonicalUrl(url: string): string | null {
  const u = url.trim();
  const m = /^https:\/\/([^/?#\s]+)([\s\S]*)$/i.exec(u);
  if (!m) return null;
  const host = m[1].toLowerCase().replace(/:443$/, "");
  const rest = m[2].split("#")[0];
  const q = rest.indexOf("?");
  const path = (q >= 0 ? rest.slice(0, q) : rest).replace(/\/+$/, "");
  const query = q >= 0 ? rest.slice(q + 1) : "";
  const kept = query.split("&").filter((x) => x !== "" && !TRACKING.test(x)).sort();
  return `https://${host}${path}${kept.length ? `?${kept.join("&")}` : ""}`;
}

// ---- dates and expiry ---------------------------------------------------------------------------------------------------------------------------------------

/** Starting figures (days a notice stays active when the source states no closing date); the setting `notice_default_expiry_days` overrides them. */
export const DEFAULT_EXPIRY_DAYS: Record<NoticeKind | "default", number> = {
  default: 30, notice: 30, press_release: 14, gazette: 365, circular: 60, order: 60, job_circular: 30, tender: 30, awareness: 60,
  admission_scholarship: 45, auction: 30, public_hearing: 14, event: 7, result: 90, service_change: 14, emergency: 7,
};
export function expiryDays(kind: string, settings: Partial<Record<string, number>> = DEFAULT_EXPIRY_DAYS): number {
  const own = settings[kind], fallback = settings.default;
  return Number.isFinite(own) ? (own as number) : Number.isFinite(fallback) ? (fallback as number) : 30;
}
const DAY_MS = 86_400_000;
/** When a notice leaves the active board: its closing date if the source states one, otherwise the publishing time plus the days for its kind. */
export function defaultExpiry(o: { kind: string; closesAt?: string | Date | null; publishedAt: string | Date; settings?: Partial<Record<string, number>> }): Date {
  if (o.closesAt) return new Date(o.closesAt);
  return new Date(new Date(o.publishedAt).getTime() + expiryDays(o.kind, o.settings) * DAY_MS);
}
/** Computed, never stored: a notice is expired when its expiry time has passed. */
export const isExpired = (expiresAt: string | Date | null | undefined, now: Date): boolean => !!expiresAt && now.getTime() > new Date(expiresAt).getTime();
/** Whole days left until `closesAt` (0 on the closing day, negative after). Null when there is no closing date. */
export function daysLeft(closesAt: string | Date | null | undefined, now: Date): number | null {
  if (!closesAt) return null;
  return Math.ceil((new Date(closesAt).getTime() - now.getTime()) / DAY_MS);
}
/**
 * A closing date given as a plain day (YYYY-MM-DD) means the end of that day in the country's time zone, so the notice does not leave the board on the
 * morning of its last day. A full timestamp is kept as given. Returns an ISO string (UTC), or null when the text is not a date.
 */
export function closingInstant(v: string, timeZone: string): string | null {
  const t = v.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
    const guess = new Date(`${t}T23:59:59Z`);
    if (Number.isNaN(guess.getTime()) || guess.toISOString().slice(0, 10) !== t) return null;
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(guess);
    const g = (k: string) => Number(parts.find((p) => p.type === k)?.value);
    const asLocal = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
    return new Date(guess.getTime() - (asLocal - guess.getTime())).toISOString();
  }
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
/** The closing date must not be before the issue date (the database's check). Dates are YYYY-MM-DD or a full timestamp; only the date part is compared. */
export function closingProblem(issuedOn: string | null | undefined, closesAt: string | null | undefined): "closes_before_issue" | null {
  if (!issuedOn || !closesAt) return null;
  return closesAt.slice(0, 10) < issuedOn.slice(0, 10) ? "closes_before_issue" : null;
}

// ---- scope --------------------------------------------------------------------------------------------------------------------------------------------------

export interface AreaRef { adminUnitId?: string | null; adminUnitLevel?: string | null; constituencyId?: string | null }
/**
 * Does the scope match its areas? A national notice has none; a constituency notice names constituencies only; any other scope names administrative
 * units of exactly that level. At most 50 areas. Returns the first problem, or null. Same rule as notice_set_areas and notice_missing.
 */
export function scopeProblem(scope: ScopeLevel, areas: readonly AreaRef[]): "areas_not_allowed" | "areas_missing" | "area_level" | "too_many_areas" | "area_kind" | null {
  if (areas.length > MAX_AREAS) return "too_many_areas";
  if (scope === "national") return areas.length ? "areas_not_allowed" : null;
  if (!areas.length) return "areas_missing";
  for (const a of areas) {
    const isUnit = !!a.adminUnitId, isCon = !!a.constituencyId;
    if (isUnit === isCon) return "area_kind";
    if (scope === "constituency" ? !isCon : !isUnit) return "area_kind";
    if (isUnit && a.adminUnitLevel !== scope) return "area_level";
  }
  return null;
}

// ---- drafts -------------------------------------------------------------------------------------------------------------------------------------------------

export interface NoticeDraft {
  origin?: NoticeOrigin; kind?: string; topics?: readonly string[]; title_bn?: string | null; title_en?: string | null; summary_bn?: string | null; summary_en?: string | null;
  body_bn?: string | null; body_en?: string | null; memo_no?: string | null; issued_on?: string | null; closes_at?: string | null; closing_note?: string | null;
  scope_level?: string; source_url?: string | null; issuer?: string | null;
}
/** The fields a form should mark as wrong before sending, using the database's rules. Empty = nothing to fix. `suffixes` is the allowlist (see `domainAllowed`). */
export function noticeProblems(d: NoticeDraft, suffixes: readonly string[], areas: readonly AreaRef[] = []): string[] {
  const bad: string[] = [];
  const text = (v: string | null | undefined, max: number) => !!v && plainTextProblem(v, max) !== null;
  if (!d.issuer) bad.push("issuer");
  if (d.kind !== undefined && !(NOTICE_KINDS as readonly string[]).includes(d.kind)) bad.push("kind");
  if (d.topics && (d.topics.length > MAX_TOPICS || d.topics.some((t) => !(NOTICE_TOPICS as readonly string[]).includes(t)))) bad.push("topics");
  const tb = (d.title_bn ?? "").trim(), sb = (d.summary_bn ?? "").trim();
  if (tb.length < 3 || text(tb, FIELD_MAX.title)) bad.push("title_bn");
  if (d.title_en && (d.title_en.trim().length < 3 || text(d.title_en, FIELD_MAX.title))) bad.push("title_en");
  if (sb.length < 10 || text(sb, FIELD_MAX.summary)) bad.push("summary_bn");
  if (d.summary_en && (d.summary_en.trim().length < 10 || text(d.summary_en, FIELD_MAX.summary))) bad.push("summary_en");
  if ((d.body_bn || d.body_en) && d.origin && d.origin !== "office") bad.push("body");
  if (text(d.body_bn, FIELD_MAX.body)) bad.push("body_bn");
  if (text(d.body_en, FIELD_MAX.body)) bad.push("body_en");
  if (text(d.memo_no, FIELD_MAX.memo)) bad.push("memo_no");
  if (text(d.closing_note, FIELD_MAX.closingNote)) bad.push("closing_note");
  if (closingProblem(d.issued_on, d.closes_at)) bad.push("closes_at");
  const scope = (d.scope_level ?? "national") as ScopeLevel;
  if (!(SCOPE_LEVELS as readonly string[]).includes(scope)) bad.push("scope_level");
  else if (scopeProblem(scope, areas)) bad.push("areas");
  const src = (d.source_url ?? "").trim();
  if (src) { if (src.length > FIELD_MAX.url || !domainAllowed(src, suffixes)) bad.push("source_url"); }
  else if (d.origin === "collector" || d.origin === "admin") bad.push("source_url");
  return bad;
}

// ---- the state machine --------------------------------------------------------------------------------------------------------------------------------------

export type NoticeAction = "save" | "submit" | "return" | "publish" | "review" | "withdraw" | "correct" | "hide" | "unhide";
/** Who may start an action, in the database's words (see docs/permission-matrix.md): a body's role, or the staff reviewers. */
export type NoticeActor = "editor" | "approver" | "admin" | "moderator";
export interface Transition { from: NoticeStatus; to: NoticeStatus; origin: NoticeOrigin | "any"; actors: readonly NoticeActor[] }
/** Every legal transition (docs/state-machine.md). A change not listed here is refused by the database with JK001 (or JK003 for the two-person rule). */
export const TRANSITIONS: Record<Exclude<NoticeAction, "save" | "correct" | "review">, readonly Transition[]> = {
  submit: [{ from: "draft", to: "submitted", origin: "office", actors: ["editor", "approver"] }],
  return: [{ from: "submitted", to: "draft", origin: "office", actors: ["approver"] }],
  publish: [
    { from: "submitted", to: "published", origin: "office", actors: ["approver"] },
    { from: "draft", to: "published", origin: "office", actors: ["approver"] },   // only where the body may self-publish
    { from: "draft", to: "published", origin: "admin", actors: ["admin", "moderator"] },   // a different person than the one who typed it
  ],
  withdraw: [{ from: "published", to: "withdrawn", origin: "any", actors: ["approver", "admin", "moderator"] }],
  hide: [{ from: "published", to: "hidden", origin: "any", actors: ["admin", "moderator"] }, { from: "withdrawn", to: "hidden", origin: "any", actors: ["admin", "moderator"] }],
  unhide: [{ from: "hidden", to: "published", origin: "any", actors: ["admin"] }, { from: "hidden", to: "withdrawn", origin: "any", actors: ["admin"] }],
};
/** The collected-item review (approve, reject or duplicate): administrators and moderators, from `collected` only. */
export const REVIEW_FROM: NoticeStatus = "collected";
export const REVIEW_DECISIONS = ["approve", "reject", "duplicate"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

/** Is this move listed? (The database decides; this lets a screen show only buttons that can work.) */
export function canMove(action: keyof typeof TRANSITIONS, from: NoticeStatus, origin: NoticeOrigin): boolean {
  return TRANSITIONS[action].some((t) => t.from === from && (t.origin === "any" || t.origin === origin));
}

/** The two-person rule: the person who publishes is none of the people who wrote, changed or submitted the notice, unless the body may self-publish. */
export function twoPersonOk(approver: string, people: { createdBy?: string | null; lastEditedBy?: string | null; submittedBy?: string | null }, selfPublish: boolean): boolean {
  if (selfPublish) return true;
  return ![people.createdBy, people.lastEditedBy, people.submittedBy].some((p) => !!p && p === approver);
}

// ---- files --------------------------------------------------------------------------------------------------------------------------------------------------

/** %PDF- at the very start (some producers put up to 1024 bytes of junk first; we accept none, because a renamed web page must never pass). */
export function isPdfBytes(b: Uint8Array): boolean {
  return b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d;
}

/**
 * The public-service listings (F6): official notices shown free. A listing is ordered by when it was published or by when it closes, and by nothing else:
 * no table of this platform has a column for a sponsor, a priority or a payment.
 */
export const LISTING_KINDS: readonly NoticeKind[] = ["job_circular", "tender", "awareness", "admission_scholarship", "auction", "public_hearing"];
export const LISTING_SORTS = ["newest", "closing"] as const;
export type ListingSort = (typeof LISTING_SORTS)[number];

const TENDER_ID = /(?:tender\s*id|টেন্ডার\s*আইডি|দরপত্র\s*আইডি)\s*(?:no\.?|নং)?\s*[:：ঃ#.-]*\s*([0-9০-৯]{4,12})(?![0-9০-৯])/i;
/** A tender ID only when the text itself calls a number a tender ID. The number is shown as written; no address of a portal is built from it. */
export function tenderId(...texts: (string | null | undefined)[]): string | null {
  for (const t of texts) {
    const m = TENDER_ID.exec((t ?? "").normalize("NFC"));
    if (m) return normalizeDigits(m[1]);
  }
  return null;
}
