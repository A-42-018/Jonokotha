import { api, ApiError } from "./api-client";
import { can, type Actor, type OfficeAction as Permission } from "./auth";
import type { Status } from "./types";

/** Staff actions on a report. `request_info` does not change the public status. */
export const OFFICE_ACTIONS = ["acknowledge", "request_info", "refer", "resolve"] as const;
export type OfficeAction = (typeof OFFICE_ACTIONS)[number];

const PERMISSION: Record<OfficeAction, Permission> = { acknowledge: "acknowledge", request_info: "request_information", refer: "forward", resolve: "resolve" };

/** What this person may do on this case (the same rule as the database's office_can; a UI hint only). */
export function caseRights(actor: Actor | null, issue: { constituencyId: string | null; assignedTo?: string | null }) {
  const may = (p: Permission) => can(actor, p, issue);
  return { actions: OFFICE_ACTIONS.filter((a) => may(PERMISSION[a])), assign: may("assign"), update: may("update") };
}

export const NOTE_MIN = 10;
export const NOTE_MAX = 500;

/** Which actions make sense at each status (UI only; the backend must enforce the same rules). */
export function canDo(action: OfficeAction, status: Status): boolean {
  switch (action) {
    case "acknowledge": return status === "received";
    case "request_info":
    case "refer": return status === "received" || status === "acknowledged";
    case "resolve": return status !== "resolved";
  }
}

export type NoteError = "empty" | "short" | "long" | null;

export function validateNote(raw: string): NoteError {
  const n = raw.trim().length;
  if (n === 0) return "empty";
  if (n < NOTE_MIN) return "short";
  if (n > NOTE_MAX) return "long";
  return null;
}

/** One line of the staff-only audit trail. Staff only: never render this on public pages or in My Reports. */
export interface AuditEntry {
  id: string;
  /** Display name of the staff member. null when the backend does not record the actor yet. */
  actor: string | null;
  action: OfficeAction | "received";
  at: string;
  note?: string;
}

export type SubmitResult = "ok" | "forbidden" | "fail";
export type SubmitAction = (action: OfficeAction, note: string) => Promise<SubmitResult>;

const STATUS_ACTION: Record<Status, AuditEntry["action"]> = {
  received: "received", acknowledged: "acknowledge", referred: "refer", resolved: "resolve",
};

/**
 * Builds audit entries from what the store returns today (status events with an optional note).
 * There is no actor and no "request_info" event yet, so actor is null.
 */
export function auditFromTimeline(timeline: { status: Status; at: string; note?: string }[]): AuditEntry[] {
  return timeline.map((e, i) => ({ id: `${i}-${e.at}`, actor: null, action: STATUS_ACTION[e.status], at: e.at, note: e.note }));
}

/**
 * Submitter on /api/v1: acknowledge (the note is kept as an internal note), request more information (the note is the message the citizen sees),
 * resolve (the note is the resolution note) and refer (forward to the suggested agency, which the server picks; the note is kept as an internal note).
 */
export const submitToApi = (cref: string): SubmitAction => async (action, note) => {
  const [path, body] = {
    acknowledge: ["acknowledge", { internal_note: note.trim() }],
    refer: ["forward", { use_suggested_agency: true, internal_note: note.trim() }],
    request_info: ["request-information", { message: note.trim() }],
    resolve: ["resolve", { resolution_note: note.trim() }],
  }[action] as [string, Record<string, string>];
  // Through api(), so demo mode answers from code and a real case is never touched.
  try {
    await api(`/office/issues/${encodeURIComponent(cref)}/${path}`, { body, signal: AbortSignal.timeout(15000) });
    return "ok";
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return "forbidden";
    return "fail";
  }
};
