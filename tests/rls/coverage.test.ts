import { describe, expect, it } from "vitest";
import { withClient } from "../db/helpers";

/**
 * Every base table in `public` must be listed here AND covered in tests/rls/read.test.ts or write.test.ts
 * (or be reference data covered by "reference data and the permission matrix are public").
 * Adding a table without adding RLS tests fails this test, which is the point (masterplan §14, definition of done).
 */
const COVERED = [
  "agencies", "ai_runs", "ai_suggestions", "app_settings", "audit_logs", "consents", "constituencies", "graph_edges", "idempotency_keys", "issue_feedback", "issue_affected", "follows", "analytics_reports", "office_invitations", "moderation_reports", "ai_eval_runs", "notification_deliveries", "push_subscriptions", "announcements", "projects", "project_milestones", "representative_fields", "ideas", "idea_supports", "questions", "question_messages", "rate_limits",
  "issue_agency_referrals", "issue_assignments", "issue_categories", "issue_embeddings", "issue_events", "issue_media", "issue_transitions", "issues",
  "knowledge_chunks", "knowledge_sources", "notifications", "office_members", "office_permissions", "profiles",
  "representative_constituencies", "representatives", "user_preferences", "sla_policies", "issue_sla", "issue_sla_pauses", "deletion_requests",
];
// Phase 6 (migrations 0060-0062); kept on their own lines so merges with other phases stay trivial.
const PHASE6_TABLES = ["ingestion_sources", "ingestion_runs", "ingestion_records", "helplines", "retention_policies", "legal_holds", "service_notices", "pentest_findings", "pilot_sites", "pilot_budget_lines", "pilot_cost_entries", "eval_candidates", "ai_thresholds", "stt_test_runs", "kpi_baselines"];
const PHASE6_VIEWS = ["public_data_sources", "public_helplines", "public_retention_policies", "public_service_notices", "public_kpi_baselines"];
// Phase 7 (migrations 0070-0074); own lines so merges with other phases stay trivial.
const PHASE7_TABLES = ["consultations", "consultation_statements", "statement_votes", "consultation_reports", "idea_arguments", "idea_argument_votes", "idea_policies", "project_checkins",
  "surveys", "survey_questions", "survey_responses", "commitments", "commitment_events", "priority_rounds", "priority_items", "priority_ranks",
  "channel_links", "channel_conversations", "channel_messages", "channel_budgets", "area_alerts", "insight_briefs", "pending_file_deletions"];
const PHASE7_VIEWS = ["public_consultations", "public_consultation_statements", "public_consultation_reports", "public_idea_arguments", "public_project_checkins", "public_surveys", "public_survey_questions",
  "public_commitments", "public_commitment_events", "public_priority_rounds", "public_priority_items", "public_area_alerts"];
// Phase 8 (migrations 0080-0083); own lines so merges with other phases stay trivial.
const PHASE8_TABLES = ["budget_sources", "budget_entries", "open_datasets", "volunteers", "kiosks", "assisted_reports", "regional_admins", "pb_cycles", "pb_options", "pb_ballots", "rti_drafts", "mp_records", "agency_receipts", "country_gates"];
const PHASE8_VIEWS = ["public_budget_sources", "public_budget_entries", "public_open_datasets", "public_kiosks", "public_pb_cycles", "public_pb_options", "public_mp_records"];
// WP 3 (migrations 0130-0132); own lines so merges with other work stay trivial.
const WP3_TABLES = ["question_answer_checks", "question_supports"];
const WP3_VIEWS = ["public_answer_check_summary", "public_question_supports", "public_question_about"];
// WP 15 (migration 0113); own line so merges with other work stay trivial.
const WP15_TABLES = ["project_evidence"];
// WP 11 (migrations 0106-0108); own lines so merges with other work stay trivial. public_voice_items is for signed-in users only, so it is not an anonymous view.
const WP11_TABLES = ["voice_themes", "voice_theme_sources"];
// BM-4 (0145): no policy and no grant on purpose; every read and write goes through a function.
const BM_TABLES = ["pilot_requests"];
// The live /docs page (0321): no client may read or write them; the access rules are tested in tests/db/docs.test.ts.
const DOCS_TABLES = ["docs_settings", "docs_sections", "docs_section_versions", "docs_team_members"];
// BM-2 (0140 to 0142): the price list is public; subscriptions have no policy and no grant. Rules are tested in tests/db/plans.test.ts.
BM_TABLES.push("plans", "plan_features", "office_subscriptions");
// SEC-1 (0148): no policy and no grant; only the server's service role calls consume_ip_rate_limit.
BM_TABLES.push("ip_rate_limits");
const WP11_VIEWS = ["public_themes", "public_theme_sources"];
// Notices track (migrations 0300-0349); own lines so merges with other work stay trivial. NT-A1 (0301): the coverage view is anonymous-readable.
// NT-G1 (0302): three private tables (admins and moderators read; no direct writes) and two public views (verified bodies, published or ended holders).
// NT-G2 (0303): members (own row and administrators), invitations (administrators), permissions (a public reference table, like office_permissions).
const NT_TABLES: string[] = ["gov_bodies", "gov_office_holders", "category_gov_bodies", "gov_invitations", "gov_members", "gov_permissions"];
const NT_VIEWS = ["public_area_coverage", "public_gov_bodies", "public_gov_office_holders"];
// NT-W1 (0306): area events (office and administrators read; no direct writes) and the public view of published or cancelled-after-publishing events.
NT_TABLES.push("area_events");
NT_TABLES.push("notices", "notice_areas", "notice_files", "notice_sources", "gov_source_domains");   // NT-N1 (0304): no anonymous read; the public views come with 0307
NT_VIEWS.push("public_area_events");
// Finish-planned (0313, 0314): idea links and meeting outcomes. No direct writes; the public sees only the views.
NT_TABLES.push("idea_links", "area_event_outcomes");
NT_VIEWS.push("public_idea_links", "public_event_outcomes");
NT_VIEWS.push("public_notices", "public_notice_files", "public_notice_areas", "public_board_items");   // NT-N2 (0307)
NT_TABLES.push("work_orders");   // engineer office (migration 0320): office staff read; engineers go through work_mine()
NT_VIEWS.push("public_work_progress");
// Case history, office work and sign-in (migrations 0099-0110). Their rules are tested in tests/db: event-chain, triage-shadow, office-operations, mfa-recovery.
const OPS_TABLES = ["chain_meta", "issue_chain_heads", "chain_fingerprints", "issue_opens", "triage_shadow", "issue_steps", "mfa_recovery_codes"];
// AI priority sort (0317): staff of the area read; only audited functions write. Tested in tests/db/ai-priority.test.ts.
OPS_TABLES.push("ai_priority_runs", "ai_priorities");
const PUBLIC_VIEWS = ["public_analytics_reports", "public_announcements", "public_case_events", "public_cases", "public_ideas", "public_project_milestones", "public_projects", "public_question_messages", "public_questions"];
const ANON_READABLE = ["agencies", "constituencies", "issue_categories", "issue_transitions", "knowledge_sources", "office_permissions", "representative_constituencies", "representative_fields", "representatives"];

// Phase 5 (migrations 0030-0036). Each table has RLS tests in tests/rls/phase5.test.ts.
COVERED.push("admin_units", "agency_integrations", "approval_requests", "background_jobs", "constituency_units", "country_adapters", "feature_flags", "idea_comments", "integration_settings", "location_change_requests",
  "office_inbox_counts", "office_tasks", "platform_invitations", "poll_options", "poll_votes", "polls", "product_events", "project_feedback", "security_events");
PUBLIC_VIEWS.push("public_case_referrals", "public_idea_comments", "public_open311_requests", "public_open311_services", "public_poll_options", "public_polls", "public_project_feedback");
ANON_READABLE.push("admin_units", "constituency_units", "country_adapters", "gov_permissions");
ANON_READABLE.push("plans", "plan_features");   // public on purpose: the price list (0140)
ANON_READABLE.push("chain_meta", "chain_fingerprints");   // public on purpose: anyone can check the history chain (0099, 0100)
// P5-7 (0161): the area's office and administrators read the table, nobody writes it directly. The view shows only open warnings. Tested in tests/db/disaster-mode.test.ts.
COVERED.push("disaster_modes");
PUBLIC_VIEWS.push("public_disaster_modes");

describe("RLS coverage guard", () => {
  it("every public table has RLS enabled and RLS tests", () => withClient(async (c) => {
    const { rows } = await c.query("select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'");
    expect(rows.map((r) => r.relname).sort()).toEqual([...COVERED, ...PHASE6_TABLES, ...PHASE7_TABLES, ...PHASE8_TABLES, ...WP3_TABLES, ...WP15_TABLES, ...WP11_TABLES, ...OPS_TABLES, ...NT_TABLES, ...BM_TABLES, ...DOCS_TABLES].sort());
    expect(rows.filter((r) => !r.relrowsecurity).map((r) => r.relname)).toEqual([]);
  }));

  it("anonymous visitors hold no privileges except on reference tables and the two public views", () => withClient(async (c) => {
    const { rows } = await c.query(
      `select table_name from information_schema.role_table_grants where grantee='anon' and table_schema='public' group by table_name order by 1`);
    expect(rows.map((r) => r.table_name)).toEqual([...ANON_READABLE, ...PUBLIC_VIEWS, ...PHASE6_VIEWS, ...PHASE7_VIEWS, ...PHASE8_VIEWS, ...WP3_VIEWS, ...WP11_VIEWS, ...NT_VIEWS].sort());
    const { rows: w } = await c.query("select 1 from information_schema.role_table_grants where grantee='anon' and table_schema='public' and privilege_type <> 'SELECT'");
    expect(w).toEqual([]);
  }));

  it("signed-in users hold no delete or truncate privilege anywhere in public", () => withClient(async (c) => {
    const { rows } = await c.query("select table_name, privilege_type from information_schema.role_table_grants where grantee='authenticated' and table_schema='public' and privilege_type in ('DELETE','TRUNCATE')");
    expect(rows).toEqual([]);
  }));

  it("workflow and bookkeeping functions are not callable by anonymous visitors, but are by signed-in users", () => withClient(async (c) => {
    const fns = ["transition_issue(uuid,issue_status,jsonb,text)", "assign_issue(uuid,uuid,text,text)", "add_issue_note(uuid,text,boolean,text)",
      "idempotency_begin(text,text,text)", "idempotency_finish(text,text,integer,jsonb)", "idempotency_release(text,text)", "consume_rate_limit(text,integer,integer)"];
    for (const f of fns) {
      const { rows } = await c.query("select has_function_privilege('anon', $1, 'execute') as anon, has_function_privilege('authenticated', $1, 'execute') as authed", [`public.${f}`]);
      expect(rows[0], f).toEqual({ anon: false, authed: true });
    }
  }));

  it("no SECURITY DEFINER view or table leaks: public views list only safe columns", () => withClient(async (c) => {
    const { rows } = await c.query("select table_name, column_name from information_schema.columns where table_schema='public' and table_name in ('public_cases','public_case_events')");
    expect(rows.filter((r) => /reporter|actor|internal|assigned|private|email|phone/.test(r.column_name))).toEqual([]);
  }));
});
