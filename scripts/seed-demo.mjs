// npm run seed:demo — repeatable: removes previous demo cases, inserts the labelled sample cases of the app's demo mode.
// Needs SUPABASE_SERVICE_ROLE_KEY (server only). Touches only rows with is_demo = true.
// `node scripts/seed-demo.mjs --dry-run` prints what would be written and connects to nothing.
// The cases come from supabase/seed/data/sample-issues.json, made from src/lib/demo (tests/unit/sample-issues.test.ts keeps them equal).
// Their reference numbers (JK-2026-01xx) sit below the number sequence for real reports, which starts at 1001, and each one
// has its stand-in photo in src/lib/demoSamplePhotos.ts under the same number.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const samples = JSON.parse(readFileSync(new URL("../supabase/seed/data/sample-issues.json", import.meta.url), "utf8"));

if (process.argv.includes("--dry-run")) {
  for (const s of samples) console.log(`${s.ref}  ${s.category.padEnd(11)} ${s.status.padEnd(21)} ${s.title}`);
  console.log(`${samples.length} sample cases. Dry run: nothing was written.`);
  process.exit(0);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example)."); process.exit(1); }
const sb = createClient(url, key, { auth: { persistSession: false } });

const L = "[নমুনা] ";
const AGENCY = { roads: "ag-lged", facilities: "ag-lged", drainage: "ag-wasa", water: "ag-wasa", flooding: "ag-wasa", electricity: "ag-power", waste: "ag-city", environment: "ag-city", health: "ag-city", education: "ag-edu", safety: "ag-police", other: "ag-office" };
// The steps that lead to each status through the state machine.
const PATH = {
  submitted: [],
  under_review: ["under_review"],
  acknowledged: ["acknowledged"],
  referred_to_authority: ["acknowledged", "referred_to_authority"],
  in_progress: ["acknowledged", "referred_to_authority", "in_progress"],
  resolved: ["acknowledged", "referred_to_authority", "resolved"],
};

const { error: delErr } = await sb.from("issues").delete().eq("is_demo", true);
if (delErr) { console.error("Cleanup failed:", delErr.message); process.exit(1); }

for (const s of samples) {
  const { data, error } = await sb.from("issues").insert({
    ref: s.ref, constituency_key: "demo-1", is_demo: true, title: L + s.title, category: s.category, area: s.area, description: s.description,
    lat: s.lat, lng: s.lng, location_source: "map",
    ai_agency: AGENCY[s.category], ai_similar: s.similar, ai_confidence: s.similar.length ? 0.85 : 0.7, ai_summary: "নমুনা তথ্য — বাস্তব অভিযোগ নয়।",
  }).select("id,ref,agency_id").single();
  if (error) { console.error(`Insert ${s.ref} failed:`, error.message); process.exit(1); }
  // Walk the status forward through the state machine so the public timeline shows real events.
  // The service role is the trusted server, so no staff account is needed; required fields are still enforced.
  const { data: ag } = await sb.from("agencies").select("id,name_bn,url,source").eq("id", data.agency_id).maybeSingle();
  const fields = {
    referred_to_authority: { agency_id: ag?.id, agency_name: ag?.name_bn, contact_channel: ag?.url ?? ag?.source ?? "—" },
    resolved: { resolution_note: "[নমুনা] নমুনা তথ্য: সমাধানের বিবরণ।" },
  };
  for (const to of PATH[s.status]) {
    const { error: e2 } = await sb.rpc("transition_issue", { p_issue: data.id, p_to: to, p_fields: fields[to] ?? {} });
    if (e2) { console.error(`Status ${to} for ${s.ref} failed:`, e2.message); process.exit(1); }
  }
}
console.log(`Seeded ${samples.length} sample cases.`);
