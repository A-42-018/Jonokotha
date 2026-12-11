import { createHash } from "node:crypto";
import { isPdfBytes } from "../notice-rules";
import { parseRobots, robotsAllows, robotsCrawlDelayMs, type RobotsRules } from "./robots";

/**
 * The only way the ingestion framework touches the network (masterplan §17.6). Rules it enforces on every call:
 * https only, and only a public host name (never an address in numbers, `localhost` or an internal name); robots.txt of the host is read first and obeyed (an unreachable or erroring robots.txt means no fetch);
 * at least `minIntervalMs` (or the site's Crawl-delay, if longer) between requests to one host; a response size cap;
 * a timeout; no cookies or credentials; an honest User-Agent with a contact. Fetching is injectable so tests never use the network.
 */
export const USER_AGENT = process.env.INGEST_USER_AGENT ?? "JonokothaBot/0.1 (+https://jonokotha.vercel.app/about-data; civic data refresh, respects robots.txt)";

export type FetchLike = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string>; redirect?: "manual" | "follow" }) => Promise<{ status: number; headers: { get(n: string): string | null }; text(): Promise<string>; arrayBuffer?(): Promise<ArrayBuffer> }>;
export interface FetchDeps { fetch?: FetchLike; now?: () => number; sleep?: (ms: number) => Promise<void>; userAgent?: string }
export interface PoliteResult { outcome: "ok" | "blocked_robots" | "http_error" | "too_large" | "error"; httpStatus?: number; bytes?: number; checksum?: string; body?: string; robotsAllowed: boolean | null; contentType?: string; error?: string }

const lastHit = new Map<string, number>();
const robotsCache = new Map<string, { at: number; rules: RobotsRules | null }>();
export const resetFetcherState = () => { lastHit.clear(); robotsCache.clear(); };

export const sha256 = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex");

/**
 * Is this the name of a host on the public internet? An address written as numbers, `localhost`, a name without a dot and the reserved internal endings are
 * refused, so a wrong or hostile link cannot make the server call its own network. It does not resolve names: an allowlisted domain whose DNS points inside
 * is not caught here (docs/aibc/security-review-notices.md).
 */
export function publicHostName(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  if (!h.includes(".") || h.startsWith("[") || /^[\d.]+$/.test(h)) return false;
  return !/\.(localhost|local|internal|home\.arpa)$/.test(h);
}

type PoliteOptions = { minIntervalMs: number; maxBytes: number; timeoutMs?: number };
type Response_ = Awaited<ReturnType<FetchLike>>;
type Opened = { res: Response_; done: () => void } | { refused: PoliteResult };

/** The rules every fetch passes before a byte of the page is read: https, robots.txt of the host, the gap between requests, no redirects followed. */
async function open(url: string, o: PoliteOptions, deps: FetchDeps): Promise<Opened> {
  const doFetch: FetchLike = deps.fetch ?? ((u, init) => fetch(u, { ...init, credentials: "omit" } as RequestInit) as never);
  const now = deps.now ?? Date.now, sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms))), ua = deps.userAgent ?? USER_AGENT;
  let u: URL;
  try { u = new URL(url); } catch { return { refused: { outcome: "error", robotsAllowed: null, error: "invalid url" } }; }
  if (u.protocol !== "https:") return { refused: { outcome: "error", robotsAllowed: null, error: "https only" } };
  if (!publicHostName(u.hostname)) return { refused: { outcome: "error", robotsAllowed: null, error: "not a public host" } };

  // the timer stays on until the caller has read the body (`done`), so a page that stops half way cannot hang a run
  const call = async (target: string) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), o.timeoutMs ?? 15000), done = () => clearTimeout(t);
    try { return { res: await doFetch(target, { signal: ctl.signal, headers: { "user-agent": ua, accept: "*/*" }, redirect: "manual" }), done }; }
    catch (e) { done(); throw e; }
  };
  const wait = async (host: string, delay: number) => {
    const gap = Math.max(o.minIntervalMs, delay), last = lastHit.get(host);
    if (last !== undefined && now() - last < gap) await sleep(gap - (now() - last));
    lastHit.set(host, now());
  };

  // robots.txt first (cached for an hour per host)
  let cached = robotsCache.get(u.host);
  if (!cached || now() - cached.at > 3_600_000) {
    await wait(u.host, 0);
    const { res: r, done } = await call(`${u.origin}/robots.txt`);
    let rules: RobotsRules | null = null;
    try {
      if (r.status === 404 || r.status === 410) rules = { groups: [] };           // no robots.txt: nothing is disallowed
      else if (r.status >= 200 && r.status < 300) rules = parseRobots((await r.text()).slice(0, 500_000));
    } finally { done(); }
    cached = { at: now(), rules };                                              // 401/403/5xx/redirect: rules stay null = do not fetch
    robotsCache.set(u.host, cached);
  }
  if (!cached.rules || !robotsAllows(cached.rules, ua, u.pathname + u.search)) return { refused: { outcome: "blocked_robots", robotsAllowed: false } };

  await wait(u.host, robotsCrawlDelayMs(cached.rules, ua));
  return call(u.toString());
}

const failed = (e: unknown): PoliteResult =>
  ({ outcome: "error", robotsAllowed: null, error: ((e as Error).name === "AbortError" ? "timeout" : (e as Error).message ?? "fetch failed").slice(0, 200) });

/** Status and declared size, checked before the body is read. */
function headProblem(res: Response_, maxBytes: number): PoliteResult | null {
  if (res.status < 200 || res.status >= 300) return { outcome: "http_error", httpStatus: res.status, robotsAllowed: true };
  const declared = Number(res.headers.get("content-length") ?? 0);
  return declared > maxBytes ? { outcome: "too_large", httpStatus: res.status, robotsAllowed: true, bytes: declared } : null;
}

export async function politeFetch(url: string, o: PoliteOptions, deps: FetchDeps = {}): Promise<PoliteResult> {
  try {
    const got = await open(url, o, deps);
    if ("refused" in got) return got.refused;
    const { res, done } = got;
    try {
      const bad = headProblem(res, o.maxBytes);
      if (bad) return bad;
      const body = await res.text();
      const bytes = Buffer.byteLength(body);
      if (bytes > o.maxBytes) return { outcome: "too_large", httpStatus: res.status, robotsAllowed: true, bytes };
      return { outcome: "ok", httpStatus: res.status, bytes, checksum: sha256(body), body, robotsAllowed: true, contentType: res.headers.get("content-type") ?? undefined };
    } finally { done(); }
  } catch (e) { return failed(e); }
}

export type PoliteBinary = Omit<PoliteResult, "outcome" | "body"> & { outcome: PoliteResult["outcome"] | "not_pdf"; data?: Uint8Array };

/**
 * A PDF attachment, under the same rules as a page. Only a file that starts with `%PDF-` is accepted (a web page served as .pdf is `not_pdf`). The caller
 * uses the checksum to recognise the same file on another site; the collector does not store the file.
 */
export async function politeFetchBinary(url: string, o: PoliteOptions, deps: FetchDeps = {}): Promise<PoliteBinary> {
  try {
    const got = await open(url, o, deps);
    if ("refused" in got) return got.refused;
    const { res, done } = got;
    try {
      const bad = headProblem(res, o.maxBytes);
      if (bad) return bad;
      if (!res.arrayBuffer) return { outcome: "error", robotsAllowed: true, error: "binary read not supported" };
      const data = new Uint8Array(await res.arrayBuffer());
      if (data.length > o.maxBytes) return { outcome: "too_large", httpStatus: res.status, robotsAllowed: true, bytes: data.length };
      if (!isPdfBytes(data)) return { outcome: "not_pdf", httpStatus: res.status, robotsAllowed: true, bytes: data.length };
      return { outcome: "ok", httpStatus: res.status, bytes: data.length, checksum: sha256(data), data, robotsAllowed: true, contentType: "application/pdf" };
    } finally { done(); }
  } catch (e) { return failed(e); }
}
