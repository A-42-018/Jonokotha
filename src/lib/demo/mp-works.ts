import type { MpWorks, Step } from "../mp-works-view";

/** Invented sample works for demo mode only; all of it in the invented area. */
export function demoMpWorks(constituency: string): { works: MpWorks; steps: Step[] } {
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const work = (ref: string, title: string, status: string, end: number, lat: number | null, lng: number | null) => ({
    ref, constituency_key: constituency, title, status, start_date: day(end - 90), expected_end_date: day(end), work_kind: "road", location_text: "কল্পনগর", lat, lng,
    implementing_body_name_bn: null, implementing_body_name_en: null, source_url: null, source_checked_at: null, is_demo: true,
  });
  return {
    works: {
      constituencies: [constituency],
      ongoing: [work("SAMPLE-W1", "রাস্তার কাজ", "in_progress", 60, 23.81, 90.37)],
      upcoming: [work("SAMPLE-W2", "ড্রেনের কাজ", "planned", 150, 23.8, 90.36)],
      recently_completed: [work("SAMPLE-W3", "স্কুল মেরামত", "completed", -30, null, null)],
      upcoming_events: [{ ref: "SAMPLE-E1", title: "গণশুনানি", starts_at: `${day(14)}T05:00:00Z`, venue_text: "কল্পনগর মিলনায়তন", status: "published", cancel_reason: null }],
    },
    steps: [{ project_ref: "SAMPLE-W1", id: "s1", title: "ইট বিছানো", due_date: day(-5), status: "pending", note: null }],
  };
}
