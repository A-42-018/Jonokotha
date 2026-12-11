import { describe, expect, test } from "vitest";
import type { Ctx } from "@/lib/api";
import { areaConstituencies, importConstituencyUnits, listAreas } from "@/lib/hierarchy";

/** A fake client: rpc answers from a table of results, `from` answers the representatives query. Records every call. */
function ctx(opts: { rpc?: Record<string, unknown>; reps?: unknown[]; query?: string; params?: Record<string, string>; role?: string; body?: unknown }) {
  const calls: { fn: string; args: unknown }[] = [];
  const q: Record<string, unknown> = {};
  for (const m of ["select", "in", "eq"]) q[m] = () => q;
  q.then = (ok: (v: unknown) => void) => ok({ data: opts.reps ?? [], error: null });
  const sb = { rpc: async (fn: string, args: unknown) => { calls.push({ fn, args }); return { data: opts.rpc?.[fn] ?? null, error: null }; }, from: () => q };
  const c = { sb, url: new URL(`http://x.test/api/v1/areas${opts.query ?? ""}`), params: opts.params ?? {}, actor: { role: opts.role ?? "citizen" }, body: opts.body } as unknown as Ctx;
  return { c, calls };
}

describe("GET /areas (NT-A1)", () => {
  test("no parent asks for the top level and is cached for a day", async () => {
    const level = { level: "district", label_bn: "জেলা", label_en: "District", areas: [{ id: "S1", name_bn: "ক", name_en: "A" }] };
    const { c, calls } = ctx({ rpc: { area_children: level } });
    const r = await listAreas(c);
    expect(r.data).toEqual(level);
    expect(calls[0]).toEqual({ fn: "area_children", args: { p_parent_code: null, p_country: "BD" } });
    expect(r.headers?.["Cache-Control"]).toContain("s-maxage=86400");
  });
  test("a parent code is passed on; a bad one is refused", async () => {
    const { c, calls } = ctx({ query: "?parent=S1", rpc: { area_children: {} } });
    await listAreas(c);
    expect(calls[0].args).toMatchObject({ p_parent_code: "S1" });
    await expect(listAreas(ctx({ query: "?parent=bad%20code!" }).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
});

describe("GET /areas/{id}/constituencies (NT-A1)", () => {
  const row = (key: string, relation: string, certain: boolean) => ({ key, name_bn: key, name_en: key, district: "Testpur", is_demo: false, relation, certain });
  test("one covering match is certain and carries its verified representatives", async () => {
    const rep = { id: "r1", full_name: "Sample Member", full_name_bn: null, party_name_bn: null, photo_path: null, role_note: null, office_title: "MP", party_name: null, official_contact: null, source_url: "https://x.test", verified_at: "2026-01-01", is_demo: true,
      representative_constituencies: [{ valid_from: "2026-01-01", valid_to: null, constituencies: { key: "bd-001" } }] };
    const { c } = ctx({ params: { id: "U1" }, rpc: { area_constituencies: [row("bd-001", "covering", true)] }, reps: [rep] });
    const r = await areaConstituencies(c);
    const d = r.data as { matches: { constituency: { key: string }; certain: boolean; representatives: { id: string; is_sample: boolean }[] }[]; needs_manual_choice: boolean };
    expect(d.needs_manual_choice).toBe(false);
    expect(d.matches[0]).toMatchObject({ constituency: { key: "bd-001" }, certain: true });
    expect(d.matches[0].representatives).toEqual([expect.objectContaining({ id: "r1", is_sample: true })]);
  });
  test("several matches, or a fallback match, ask the citizen to choose", async () => {
    const two = await areaConstituencies(ctx({ params: { id: "S1" }, rpc: { area_constituencies: [row("bd-001", "covering", false), row("bd-002", "partial", false)] } }).c);
    expect((two.data as { needs_manual_choice: boolean }).needs_manual_choice).toBe(true);
    const fb = await areaConstituencies(ctx({ params: { id: "S1" }, rpc: { area_constituencies: [row("bd-001", "district_fallback", false)] } }).c);
    expect((fb.data as { needs_manual_choice: boolean }).needs_manual_choice).toBe(true);
  });
  test("an unknown area gives an empty list and a manual choice, not an error", async () => {
    const r = await areaConstituencies(ctx({ params: { id: "NOPE" }, rpc: { area_constituencies: [] } }).c);
    expect(r.data).toEqual({ matches: [], needs_manual_choice: true });
  });
  test("an invalid id is a 404", async () => {
    await expect(areaConstituencies(ctx({ params: { id: "bad id!" } }).c)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("POST /admin/constituency-units/import", () => {
  const body = { source: { name: "Delimitation gazette", url: "https://x.test/g", license: "public record", fetched_at: "2026-12-09", reviewed_by: "Second Person" }, items: [{ constituency_key: "bd-001", unit_codes: ["U1"] }] };
  test("administrators only", async () => {
    await expect(importConstituencyUnits(ctx({ role: "citizen", body }).c)).rejects.toMatchObject({ code: "forbidden" });
  });
  test("the second reviewer is required", async () => {
    const { reviewed_by: _r, ...src } = body.source; void _r;
    await expect(importConstituencyUnits(ctx({ role: "admin", body: { ...body, source: src } }).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
  test("a valid import goes to the database function", async () => {
    const { c, calls } = ctx({ role: "admin", body, rpc: { import_constituency_units: { links_added: 1 } } });
    const r = await importConstituencyUnits(c);
    expect(r.status).toBe(201);
    expect(calls[0].fn).toBe("import_constituency_units");
  });
});
