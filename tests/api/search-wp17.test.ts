// WP 17 (b): the server-side Banglish search covers every public record, respects what the public views show, and follows edits.
// Needs Docker and a local Supabase (like the other tests/api suites). NOT run when this file was written (no Docker there).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as search } from "../../src/app/api/v1/search/route";
import { admin, as, call, cleanup, env, makeConstituency, makeUser, type TestUser } from "./harness";

let A: { id: string; key: string }, B: { id: string; key: string };
let citizen: TestUser;

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  A = await makeConstituency(); B = await makeConstituency();
  citizen = await makeUser("citizen");
});
afterAll(async () => {
  as(null); vi.restoreAllMocks();
  await admin.from("questions").delete().in("constituency_id", [A.id, B.id]);
  await admin.from("announcements").delete().in("constituency_id", [A.id, B.id]);
  await admin.from("projects").delete().in("constituency_id", [A.id, B.id]);
  await admin.from("ideas").delete().in("constituency_id", [A.id, B.id]);
  await cleanup([A.id, B.id]);
});

type Hit = { kind: string; ref: string; title: string; constituency_key: string; created_at: string };
const q = async (s: string, extra = "") => (await call(search, "GET", `/x?q=${encodeURIComponent(s)}${extra}`)).json.data as Hit[];

describe("search over every public record (WP 17 b)", () => {
  it("finds public questions, published announcements and projects by Banglish and Bangla words; never private, draft or unreviewed ones", async () => {
    const pubQ = (await admin.from("questions").insert({ asker_id: citizen.id, constituency_id: A.id, visibility: "public", status: "open", title: "রাস্তা ভাঙা নিয়ে প্রশ্ন", body: "রাস্তা কবে মেরামত হবে জানতে চাই" }).select("ref").single().throwOnError()).data!.ref;
    const privQ = (await admin.from("questions").insert({ asker_id: citizen.id, constituency_id: A.id, visibility: "private", status: "open", title: "রাস্তা ভাঙা ব্যক্তিগত", body: "রাস্তা ভাঙা নিয়ে ব্যক্তিগত প্রশ্ন" }).select("ref").single().throwOnError()).data!.ref;
    const pendingQ = (await admin.from("questions").insert({ asker_id: citizen.id, constituency_id: A.id, visibility: "public", status: "pending_review", title: "রাস্তা ভাঙা যাচাই বাকি", body: "রাস্তা ভাঙা নিয়ে যাচাই বাকি প্রশ্ন" }).select("ref").single().throwOnError()).data!.ref;
    const pubA = (await admin.from("announcements").insert({ constituency_id: A.id, title: "রাস্তা ভাঙা মেরামতের ঘোষণা", body: "আগামী সপ্তাহে রাস্তা মেরামত শুরু", status: "published", published_at: new Date().toISOString() }).select("ref").single().throwOnError()).data!.ref;
    const draftA = (await admin.from("announcements").insert({ constituency_id: A.id, title: "রাস্তা ভাঙা খসড়া ঘোষণা", body: "খসড়া, এখনো প্রকাশ হয়নি", status: "draft" }).select("ref").single().throwOnError()).data!.ref;
    const proj = (await admin.from("projects").insert({ constituency_id: A.id, title: "রাস্তা ভাঙা অংশের মেরামত প্রকল্প", description: "বাজার থেকে স্কুল পর্যন্ত" }).select("ref").single().throwOnError()).data!.ref;
    as(null);
    const refs = (await q("rasta bhanga")).map((r) => r.ref);
    expect(refs).toEqual(expect.arrayContaining([pubQ, pubA, proj]));
    expect(refs).not.toContain(privQ); expect(refs).not.toContain(pendingQ); expect(refs).not.toContain(draftA);
    expect((await q("রাস্তা ভাঙা")).map((r) => r.ref)).toEqual(expect.arrayContaining([pubQ, pubA, proj]));
    const kinds = (await q("rasta bhanga")).map((r) => r.kind);
    expect(kinds).toEqual(expect.arrayContaining(["question", "announcement", "project"]));
    expect((await q("rasta bhanga", `&constituency=${B.key}`))).toEqual([]);
    // nothing but the five public columns is returned
    for (const h of await q("rasta bhanga")) expect(Object.keys(h).sort()).toEqual(["constituency_key", "created_at", "kind", "ref", "title"]);
  });
  it("an edited title is found by its new words and no longer by its old ones; a record hidden from the public leaves the results", async () => {
    const made = (await admin.from("issues").insert({ reporter_id: citizen.id, category: "roads", constituency_id: A.id, constituency_key: A.key, title: "Streetlight broken near mosque", description: "The streetlight bondho for days" }).select("ref").single().throwOnError()).data!.ref;
    as(null);
    expect((await q("streetlight bondho")).map((r) => r.ref)).toContain(made);
    await admin.from("issues").update({ title: "Culvert collapsed near mosque", description: "The culvert collapsed after rain" }).eq("ref", made).throwOnError();
    expect((await q("culvert collapsed")).map((r) => r.ref)).toContain(made);
    expect((await q("streetlight bondho")).map((r) => r.ref)).not.toContain(made);
    await admin.from("issues").update({ public_visibility: false }).eq("ref", made).throwOnError();
    expect((await q("culvert collapsed")).map((r) => r.ref)).not.toContain(made);
  });
  it("a single stray letter or a too-short query is refused or empty", async () => {
    as(null);
    expect((await call(search, "GET", "/x?q=a")).status).toBe(422);
    expect(await q("a b")).toEqual([]);
  });
});
