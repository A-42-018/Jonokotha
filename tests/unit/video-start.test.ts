import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Ctx } from "@/lib/api";
import { ApiError } from "@/lib/api";

const flag = vi.fn();
vi.mock("@/lib/capabilities", () => ({ flagState: (...a: unknown[]) => flag(...a) }));
const signed = vi.fn(async () => ({ data: { token: "tk", signedUrl: "https://store.test/signed?token=tk" }, error: null }));
vi.mock("@/lib/supabase/service", () => ({ serviceClient: () => ({ storage: { from: () => ({ createSignedUploadUrl: signed }) }, from: () => ({ update: () => ({ eq: async () => ({}) }) }) }) }));

import { MAX_VIDEO_BYTES, RESUMABLE_CHUNK, startVideo, VIDEO_TYPES } from "@/lib/video";

const ISSUE = "11111111-1111-4111-8111-111111111111";
/** A fake database client: the issue lookup, the insert, and `video_start_allowed` (what it answers, or its error). */
function sb(allowed: { data?: boolean; error?: { code: string; message: string } }) {
  const inserted: Record<string, unknown>[] = [];
  const chain = (result: unknown) => { const q: Record<string, unknown> = {}; for (const m of ["select", "eq"]) q[m] = () => q; q.maybeSingle = async () => ({ data: result }); q.single = async () => ({ data: result, error: null }); return q; };
  return {
    inserted,
    client: {
      from: (table: string) => (table === "issues" ? chain({ id: ISSUE }) : { insert: (row: Record<string, unknown>) => { inserted.push(row); return chain({ id: "m1" }); } }),
      rpc: async () => (allowed.error ? { data: null, error: allowed.error } : { data: allowed.data ?? true, error: null }),
    },
  };
}
const ctx = (client: unknown, body: Record<string, unknown> = { mime_type: "video/mp4", bytes: 5_000_000, duration_seconds: 30 }): Ctx => ({
  req: new Request("http://x"), url: new URL("http://x"), rid: "r", ip: "1.1.1.1", sb: client as Ctx["sb"], user: { id: "u1" } as Ctx["user"], actor: null, params: { ref: "JK-1" }, body,
});

beforeEach(() => { process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.test/"; flag.mockResolvedValue({ enabled: false, data_status: "planned" }); signed.mockClear(); });
afterEach(() => { delete process.env.NEXT_PUBLIC_SUPABASE_URL; });

describe("starting a video upload (NT-V2)", () => {
  it("takes up to 50 MB and 3GP; 3GP is stored with the .3gp name", async () => {
    expect(MAX_VIDEO_BYTES).toBe(50_000_000);
    expect(VIDEO_TYPES).toContain("video/3gpp");
    const f = sb({}); 
    const r = await startVideo(ctx(f.client, { mime_type: "video/3gpp", bytes: MAX_VIDEO_BYTES, duration_seconds: 60 }));
    expect(r.status).toBe(201);
    expect((f.inserted[0].storage_path as string).endsWith(".3gp")).toBe(true);
    await expect(startVideo(ctx(f.client, { mime_type: "video/mp4", bytes: MAX_VIDEO_BYTES + 1, duration_seconds: 60 }))).rejects.toMatchObject({ code: "validation_failed" });
  });
  it("answers with the plain signed upload only while the resumable flag is off", async () => {
    const r = await startVideo(ctx(sb({}).client));
    const up = (r.data as { upload: Record<string, unknown> }).upload;
    expect(up).toMatchObject({ signed_url: "https://store.test/signed?token=tk", method: "PUT", max_bytes: MAX_VIDEO_BYTES });
    expect("resumable" in up).toBe(false);
  });
  it("adds the resumable address, the object name and the 6 MB chunk size when the flag is on", async () => {
    flag.mockResolvedValue({ enabled: true, data_status: "live" });
    const up = ((await startVideo(ctx(sb({}).client))).data as { upload: { path: string; signed_url: string; resumable: Record<string, unknown> } }).upload;
    expect(up.resumable).toEqual({ endpoint: "https://proj.supabase.test/storage/v1/upload/resumable", bucket: "issue-video", object_name: up.path, chunk_bytes: RESUMABLE_CHUNK });
    expect(RESUMABLE_CHUNK).toBe(6 * 1024 * 1024);
    expect(up.signed_url).toBeTruthy();                                       // the plain path stays available as the fallback
  });
  it("a missing flag row or a failing flag lookup means no resumable address", async () => {
    flag.mockResolvedValue(null);
    expect("resumable" in (await startVideo(ctx(sb({}).client)) as { data: { upload: object } }).data.upload).toBe(false);
    flag.mockRejectedValue(new Error("down"));
    expect("resumable" in (await startVideo(ctx(sb({}).client)) as { data: { upload: object } }).data.upload).toBe(false);
  });
  it("the daily limit refuses with 429, says so in the field, and creates no row and no slot", async () => {
    const f = sb({ data: false });
    const e = await startVideo(ctx(f.client)).catch((x) => x as ApiError);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ code: "rate_limited", fieldErrors: { video: "daily_limit" } });
    expect(f.inserted).toHaveLength(0);
    expect(signed).not.toHaveBeenCalled();
  });
  it("before migration 0309 is applied the limit function does not exist, and the upload goes on without it", async () => {
    for (const code of ["42883", "PGRST202"]) expect((await startVideo(ctx(sb({ error: { code, message: "no function" } }).client))).status).toBe(201);
  });
  it("any other database error while checking the limit is not swallowed", async () => {
    await expect(startVideo(ctx(sb({ error: { code: "XX000", message: "boom" } }).client))).rejects.toBeInstanceOf(ApiError);
  });
});
