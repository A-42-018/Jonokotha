import { api } from "@/lib/api-client";

/** Office side of the idea links (migration 0313). */
export type LinkKind = "consultation" | "poll" | "budget_option";
export const LINK_KINDS: readonly LinkKind[] = ["consultation", "poll", "budget_option"];
export interface LinkChoice { ref: string; title: string }
export interface LinkState {
  available: boolean;
  choices: Record<LinkKind, LinkChoice[]> | null;
  links: { kind: LinkKind; target_ref: string; option_position: number | null; note: string | null }[];
}
const enc = encodeURIComponent;
export const fetchLinkState = (idea: string) => api<LinkState>(`/office/ideas/${enc(idea)}/links`).then((r) => r.data);
export const changeLink = (idea: string, body: { action: "add" | "remove"; kind: LinkKind; target_ref: string; note?: string }) =>
  api<unknown>(`/office/ideas/${enc(idea)}/links`, { body }).then((r) => r.data);
