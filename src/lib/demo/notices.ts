// Sample government notices for demo mode (NT-N2). Everything is invented and says so: the issuer is a "Sample Ministry", links go to a reserved test
// domain, and every row carries is_demo. Built in code; nothing is read from or written to a database.
import { ago, ahead, AREA_KEY, bi, dayOf, type Bi } from "./util";

const ISSUER = { issuer_slug: "sample-ministry", issuer_name_bn: "নমুনা মন্ত্রণালয়", issuer_name_en: "Sample Ministry" };

function notice(n: number, kind: string, title: Bi, summary: Bi, o: { days: number; closesIn?: number; scope?: "national" | "constituency" }) {
  return {
    ref: `NT-2026-${9000 + n}`, origin: "office", kind, topics: [] as string[], title_bn: title.bn, title_en: title.en, summary_bn: summary.bn, summary_en: summary.en,
    summary_source: "human", memo_no: null, issued_on: dayOf(-o.days), closes_at: o.closesIn === undefined ? null : ahead(o.closesIn), closing_note: null,
    expires_at: ahead(o.closesIn ?? 30), published_at: ago(o.days), is_urgent: false, scope_level: o.scope ?? "national", source_url: "https://example.test/sample-notice",
    ...ISSUER, state_label: "active", verified_publisher: true, corrected_by: null, withdraw_reason: null, has_files: false, is_demo: true,
  };
}

export const DEMO_GOV_NOTICES = [
  notice(1, "awareness", bi("নমুনা: বর্ষায় পানি ফুটিয়ে পান করুন", "Sample: boil drinking water in the rains"),
    bi("এটি উদাহরণের জন্য লেখা নোটিশ। কোনো সরকারি দপ্তর এটি দেয়নি।", "An example notice. No government office issued it."), { days: 1 }),
  notice(2, "job_circular", bi("নমুনা: স্বেচ্ছাসেবক নেওয়া হবে", "Sample: volunteers wanted"),
    bi("উদাহরণের নোটিশ। আবেদন করার মতো কোনো পদ আসলে নেই।", "An example notice. There is no real post to apply for."), { days: 3, closesIn: 12 }),
  notice(3, "service_change", bi("নমুনা: সেবা কেন্দ্রের সময় বদল", "Sample: service centre hours change"),
    bi("উদাহরণের নোটিশ। একটি কল্পিত এলাকার কল্পিত সেবা কেন্দ্র।", "An example notice about an invented centre in an invented area."), { days: 5, scope: "constituency" }),
];

export const findDemoNotice = (ref: string) => DEMO_GOV_NOTICES.find((n) => n.ref === ref);

export const demoNoticeDetail = (n: (typeof DEMO_GOV_NOTICES)[number]) => ({
  notice: { ...n, country_code: "BD", body_bn: null, body_en: null, source_checked_at: dayOf(0), correction_of: null, correction_note: null, withdrawn_at: null, updated_at: n.published_at },
  areas: n.scope_level === "constituency" ? [{ unit_code: null, unit_level: null, unit_name_bn: null, unit_name_en: null, constituency_key: AREA_KEY, constituency_name_bn: "নমুনা আসন", constituency_name_en: "Sample Constituency" }] : [],
  files: [] as unknown[],
});

/** The sample board of the sample constituency: the sample notices plus an invented office message, alert and meeting. */
export const demoAreaBoard = () => {
  const office = (item_type: "announcement" | "alert" | "event", n: number, title: Bi, summary: Bi, o: { days: number; startsIn?: number }) => ({
    item_type, ref: `SAMPLE-${n}`, kind: item_type === "event" ? "meeting" : item_type, title_bn: title.bn, title_en: title.en, summary_bn: summary.bn, summary_en: summary.en,
    issuer_type: "mp_office", issuer_ref: AREA_KEY, issuer_name_bn: "নমুনা আসন", issuer_name_en: "Sample Constituency", origin: "office", verified_publisher: true,
    scope_level: "constituency", constituency_key: AREA_KEY, published_at: ago(o.days), issued_on: null, closes_at: o.startsIn === undefined ? null : ahead(o.startsIn),
    starts_at: o.startsIn === undefined ? null : ahead(o.startsIn), source_url: null, has_files: false, state_label: "active", is_demo: true,
  });
  return [
    office("alert", 1, bi("নমুনা: আজ রাতে বিদ্যুৎ থাকবে না", "Sample: no electricity tonight"), bi("উদাহরণের সতর্কবার্তা।", "An example alert."), { days: 0 }),
    office("announcement", 2, bi("নমুনা: অফিসে দেখা করার দিন", "Sample: office visiting day"), bi("উদাহরণের বার্তা। আসলে কোনো দিন ঠিক নেই।", "An example message. No real day is fixed."), { days: 2 }),
    office("event", 3, bi("নমুনা: মতবিনিময় সভা", "Sample: open meeting"), bi("উদাহরণের সভা।", "An example meeting."), { days: 1, startsIn: 5 }),
    ...demoBoard(),
  ];
};

export const demoBoard = () => DEMO_GOV_NOTICES.map((n) => ({
  item_type: "notice", ref: n.ref, kind: n.kind, title_bn: n.title_bn, title_en: n.title_en, summary_bn: n.summary_bn, summary_en: n.summary_en, issuer_type: "gov_body",
  issuer_ref: n.issuer_slug, issuer_name_bn: n.issuer_name_bn, issuer_name_en: n.issuer_name_en, origin: n.origin, verified_publisher: true, scope_level: n.scope_level,
  constituency_key: null, published_at: n.published_at, issued_on: n.issued_on, closes_at: n.closes_at, starts_at: null, source_url: n.source_url, has_files: false,
  state_label: n.state_label, is_demo: true,
}));
