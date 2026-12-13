/** Ask Your MP (§7.8): a private message or a public question (public only after moderation). */
export type AskKind = "private" | "public";

export const TOPICS = ["roads", "water", "health", "education", "safety", "jobs", "other"] as const;
export type Topic = (typeof TOPICS)[number];

export function validateAsk(v: { kind: string; topic: string; subject: string; message: string }) {
  const e: { kind?: true; topic?: true; subject?: true; message?: true } = {};
  if (v.kind !== "private" && v.kind !== "public") e.kind = true;
  if (!(TOPICS as readonly string[]).includes(v.topic)) e.topic = true;
  if (v.subject.trim().length < 5) e.subject = true;
  if (v.message.trim().length < 10) e.message = true;
  return e;
}

/** SAMPLE FAQ, labelled on the page: in production only verified office answers appear here. */
export const SAMPLE_FAQ = [
  { id: "f1", qBn: "অফিসে সমস্যা জানানোর পর কত দিনে উত্তর পাওয়া যায়?", qEn: "How long until I get a reply after reporting to the office?", aBn: "সাধারণত কয়েক দিনের মধ্যে প্রথম সাড়া দেওয়ার চেষ্টা করা হয়। ঠিক কত দিন লাগবে, সে কথা দেওয়া যায় না।", aEn: "The office usually tries to respond within a few days. This is not a fixed promise." },
  { id: "f2", qBn: "জরুরি বিপদে কী করব?", qEn: "What do I do in an emergency?", aBn: "জরুরি বিপদে ৯৯৯-এ ফোন করুন। এই প্ল্যাটফর্ম জরুরি সেবা নয়।", aEn: "In an emergency call 999. This platform is not an emergency service." },
];
