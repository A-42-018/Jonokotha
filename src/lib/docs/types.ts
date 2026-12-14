import type { DocGroup, SectionKey } from "./sections";

/** What `docs_public()` and `docs_admin_get()` (migration 0321) return, and what the page draws. Plain types, safe to import anywhere. */
/** "unavailable": the database could not be asked, so nothing is shown. */
export type ClosedReason = "off" | "not_yet" | "ended" | "unavailable";
export interface DocsState { open: boolean; reason: ClosedReason | "open"; opens_at: string | null }

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  /** Present only when the member's "show email" switch is on. */
  email: string | null;
  /** When the photo was last set (seconds), or null when there is none. Used in the photo address so a new photo is fetched. */
  photo: number | null;
}
export interface Team { name: string | null; members: TeamMember[] }

/** Counts only. null means fewer than `min_group_size`. Example records are not counted. */
export interface DocsStats {
  generated_at: string;
  min_group_size: number;
  reports: number | null;
  reports_30d: number | null;
  answered: number | null;
  resolved: number | null;
  areas_with_reports: number | null;
  accounts: number | null;
  areas_with_offices: number | null;
  events_total: number | null;
  events_30d: number | null;
  events_by_name: { name: string; count: number }[];
  features_on: number;
  features_total: number;
}

export interface DocSection { key: SectionKey; group: DocGroup; title: string; body: string; updatedAt: string | null; draft: boolean }

export interface DocsView {
  state: DocsState;
  /** The viewer is an administrator (may see a closed page and preview drafts). */
  admin: boolean;
  /** Empty when the page is closed to this viewer. */
  sections: DocSection[];
  team: Team;
  /** null when the figures cannot be read (the tables are not there yet). */
  stats: DocsStats | null;
  /** Feature switches by name, for the matrix. null when they cannot be read. */
  switches: Record<string, boolean> | null;
}

export const teamPhotoUrl = (m: Pick<TeamMember, "id" | "photo">) => (m.photo ? `/api/v1/docs/team/${m.id}/photo?v=${m.photo}` : null);
