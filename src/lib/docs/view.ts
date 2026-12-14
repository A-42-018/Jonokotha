/**
 * Puts the /docs page together for one viewer: the built-in text, what an administrator has published, the order, the team, the live
 * figures and the feature switches. The database decides who may see it (docs_public(), migration 0321); this only shapes the answer.
 * Server only.
 *
 * Two failures are told apart. If the database has no docs tables yet (code deployed before the migration) the page shows the built-in
 * text and is open. Any other failure to ask closes it: an administrator may have switched it off, and we cannot know.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { DADU } from "../flags-dadu";
import { FLAGS } from "../flags-more";
import { FLAGS_NT } from "../flags-nt";
import { R2 } from "../flags-r2";
import { AI_SORT } from "../flags-ai-sort";
import { VOICE_NAV } from "../flags-voice-nav";
import { DEFAULT_SECTIONS } from "./defaults";
import { groupOf, isSectionKey, orderedKeys, type SectionKey } from "./sections";
import type { DocSection, DocsState, DocsStats, DocsView, Team } from "./types";

/** "No such function / table": the migration has not reached this database. */
export const notMigrated = (error: { code?: string } | null | undefined) => !!error && ["PGRST202", "42883", "42P01"].includes(error.code ?? "");

const OPEN: DocsState = { open: true, reason: "open", opens_at: null };
const NO_TEAM: Team = { name: null, members: [] };

/** Build-time page switches, next to the database ones, so a row of the matrix is "current" only when its page exists. */
export function envSwitches(): Record<string, boolean> {
  const on: Record<string, boolean> = {
    consultations: FLAGS.consultations, commitments: FLAGS.commitments, priorities: FLAGS.priorities, notices: FLAGS.notices, surveys: FLAGS.surveys,
    budget: R2.budget, openData: R2.openData, assisted: R2.assisted, budgeting: R2.budgeting, rti: R2.rti, mpRecords: R2.mpRecords,
    dadu: DADU.on, daduVoice: DADU.voice, voiceNav: VOICE_NAV, aiSort: AI_SORT,
    govDirectory: FLAGS_NT.govDirectory, publisher: FLAGS_NT.publisher, mpWorks: FLAGS_NT.mpWorks, areaEvents: FLAGS_NT.areaEvents,
  };
  return Object.fromEntries(Object.entries(on).map(([k, v]) => [`env:${k}`, v]));
}

export async function readSwitches(sb: SupabaseClient): Promise<Record<string, boolean> | null> {
  const { data, error } = await sb.rpc("public_feature_flags");
  if (error || !Array.isArray(data)) return null;
  return { ...Object.fromEntries((data as { key: string; enabled: boolean }[]).map((f) => [f.key, f.enabled])), ...envSwitches() };
}

export interface Edited { title: string; body: string; updatedAt: string | null; draft: boolean }

/** Every section in display order: the edited text where there is one, the built-in text otherwise. Unknown stored keys are ignored. */
export function composeSections(order: readonly string[] | null | undefined, edited: ReadonlyMap<SectionKey, Edited>): DocSection[] {
  return orderedKeys(order).map((key) => ({ key, group: groupOf(key), ...(edited.get(key) ?? { ...DEFAULT_SECTIONS[key], updatedAt: null, draft: false }) }));
}

/** The page as written in the code, for a database without the docs tables. */
export const builtinView = (switches: Record<string, boolean> | null = null): DocsView =>
  ({ state: OPEN, admin: false, sections: composeSections(null, new Map()), team: NO_TEAM, stats: null, switches });

const closedView = (state: DocsState, admin = false): DocsView => ({ state, admin, sections: [], team: NO_TEAM, stats: null, switches: null });

interface PublicRow {
  state: DocsState;
  admin: boolean;
  order?: string[] | null;
  sections?: { key: string; title: string; body: string; published_at: string | null }[];
  team?: Team;
  stats?: DocsStats | null;
}
export interface AdminSectionRow {
  key: string;
  draft_title: string | null; draft_body: string | null; draft_at: string | null;
  published_title: string | null; published_body: string | null; published_version: number; published_at: string | null;
}

/** For one viewer. `drafts` (administrators only) shows saved drafts in place of the published text. */
export async function loadDocs(sb: SupabaseClient | null, { drafts = false }: { drafts?: boolean } = {}): Promise<DocsView> {
  if (!sb) return builtinView();
  const [main, switches] = await Promise.all([sb.rpc("docs_public"), readSwitches(sb).catch(() => null)]);
  if (main.error) {
    return notMigrated(main.error) ? builtinView(switches) : closedView({ open: false, reason: "unavailable", opens_at: null });
  }
  const row = main.data as PublicRow;
  if (!row.state.open && !row.admin) return closedView(row.state);

  const edited = new Map<SectionKey, Edited>();
  for (const s of row.sections ?? []) if (isSectionKey(s.key)) edited.set(s.key, { title: s.title, body: s.body, updatedAt: s.published_at, draft: false });
  if (drafts && row.admin) {
    const { data, error } = await sb.rpc("docs_admin_get");
    if (!error) {
      for (const s of (data as { sections: AdminSectionRow[] }).sections) {
        if (isSectionKey(s.key) && s.draft_body !== null && s.draft_title !== null) edited.set(s.key, { title: s.draft_title, body: s.draft_body, updatedAt: s.draft_at, draft: true });
      }
    }
  }
  return { state: row.state, admin: row.admin, sections: composeSections(row.order, edited), team: row.team ?? NO_TEAM, stats: row.stats ?? null, switches };
}

/** Whether a link to /docs should be shown to an ordinary visitor. Errors other than "not migrated" hide it. */
export async function docsLinkOpen(sb: SupabaseClient): Promise<boolean> {
  const { data, error } = await sb.rpc("docs_state");
  if (error) return notMigrated(error);
  return (data as DocsState).open;
}
