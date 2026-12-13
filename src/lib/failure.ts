/** The few kinds of failure a person needs to tell apart (f-failstates). Each has its own plain message in `components/ui/FailureNote.tsx`. */
export type FailureKind = "offline" | "limit" | "server" | "signin" | "other";

/**
 * Sorts a thrown value into one kind. It reads only a numeric `status` (an `ApiError`, or any error that carries one) and the browser's online flag,
 * so it pulls no API code into a page. `fetch` throws a `TypeError` with a network message when it gets no answer; any other `TypeError` is a bug in the page, not the network.
 */
const NETWORK = /failed to fetch|networkerror|load failed|fetch failed|network request failed/i;

export function failureKind(e: unknown, online: boolean = typeof navigator === "undefined" ? true : navigator.onLine): FailureKind {
  if (!online) return "offline";
  const status = typeof e === "object" && e !== null && "status" in e ? Number((e as { status: unknown }).status) : NaN;
  if (status === 0 || (status !== status && e instanceof TypeError && NETWORK.test(e.message))) return "offline";
  if (status === 429) return "limit";
  if (status === 401) return "signin";
  if (status >= 500) return "server";
  return "other";
}
