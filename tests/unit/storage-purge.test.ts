import { describe, expect, it, vi } from "vitest";
import { purgeStorage } from "@/lib/storage-purge";

const fake = () => {
  const removed: Record<string, string[]> = {};
  const sb = { storage: { from: (bucket: string) => ({ remove: vi.fn(async (paths: string[]) => { removed[bucket] = paths; return { data: paths.map((name) => ({ name })) }; }) }) } };
  return { sb: sb as never, removed };
};

describe("purgeStorage (G3): both buckets are cleaned", () => {
  it("removes photos and posters from issue-media and videos from issue-video", async () => {
    const { sb, removed } = fake();
    const r = await purgeStorage(sb, { storage_paths: ["i1/a.jpg", "i1/posters/m.jpg"], video_paths: ["i1/v.mp4"] });
    expect(removed).toEqual({ "issue-media": ["i1/a.jpg", "i1/posters/m.jpg"], "issue-video": ["i1/v.mp4"] });
    expect(r).toEqual({ photos_removed: 2, videos_removed: 1 });
  });
  it("does nothing for an empty result, and tolerates null", async () => {
    const { sb, removed } = fake();
    expect(await purgeStorage(sb, { storage_paths: [], video_paths: [] })).toEqual({ photos_removed: 0, videos_removed: 0 });
    expect(await purgeStorage(sb, null)).toEqual({ photos_removed: 0, videos_removed: 0 });
    expect(removed).toEqual({});
  });
  it("an older result without video_paths still works", async () => {
    const { sb, removed } = fake();
    await purgeStorage(sb, { storage_paths: ["x.jpg"] });
    expect(Object.keys(removed)).toEqual(["issue-media"]);
  });
});
