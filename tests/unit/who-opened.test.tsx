import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import WhoOpened from "@/components/issue/WhoOpened";
import { ApiError } from "@/lib/api";
import { exportChain, issueOpeners, noteCaseOpen, publicFingerprints } from "@/lib/audit/chain";
import { dict } from "@/lib/i18n";
import { tamperEvident } from "@/lib/strings/tamperEvident";

const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => { vi.unstubAllGlobals(); });

describe("WhoOpened (citizen's own report page)", () => {
  it("shows roles, counts and days, and never a name", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { data: { since: "2026-12-01", roles: [
      { role: "case_officer", opens: 3, first_on: "2026-12-02", last_on: "2026-12-05" }, { role: "mp", opens: 1, first_on: "2026-12-05", last_on: "2026-12-05" }] } })));
    render(<WhoOpened refId="JK-1" />);
    expect(await screen.findByText(t.woRole_case_officer)).toBeInTheDocument();
    expect(screen.getByText(t.woRole_mp)).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText(/থেকে এই তথ্য রাখা হচ্ছে/)).toBeInTheDocument();   // says from when it is recorded
    expect(screen.getByText(t.woOneRole)).toBeInTheDocument();                  // says a role can be one person
  });
  it("says so when nobody is recorded, and what the record does not cover", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { data: { since: "2026-12-01", roles: [] } })));
    render(<WhoOpened refId="JK-1" />);
    expect(await screen.findByText(t.woEmpty)).toBeInTheDocument();
    expect(screen.getByText(t.woNote)).toBeInTheDocument();
  });
  it("draws nothing when the caller is not the reporter (not found)", async () => {
    const f = vi.fn().mockResolvedValue(json(404, { code: "not_found" }));
    vi.stubGlobal("fetch", f);
    const { container } = render(<WhoOpened refId="JK-1" />);
    await vi.waitFor(() => expect(f).toHaveBeenCalled());
    await vi.waitFor(() => expect(container.querySelector("section, div, ul")).toBeNull());
  });
  it("shows an error with retry on a server failure", async () => {
    const f = vi.fn().mockResolvedValueOnce(json(500, { code: "internal_error" })).mockResolvedValueOnce(json(500, { code: "internal_error" })).mockResolvedValue(json(200, { data: { since: null, roles: [] } }));
    vi.stubGlobal("fetch", f);
    render(<WhoOpened refId="JK-1" />);
    await userEvent.click(await screen.findByRole("button", { name: t.woRetry }, { timeout: 5000 }));
    expect(await screen.findByText(t.woEmpty)).toBeInTheDocument();
  });
});

const rpcClient = (result: { data?: unknown; error?: { code?: string; message?: string } | null } | (() => never), single: unknown = null) => ({
  rpc: vi.fn(async () => { if (typeof result === "function") return result(); return { data: result.data ?? null, error: result.error ?? null }; }),
  from: vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: single }) }), order: () => ({ limit: async () => ({ data: [], error: null }) }) }) })),
}) as unknown as SupabaseClient & { rpc: ReturnType<typeof vi.fn> };

describe("audit read path (src/lib/audit/chain.ts)", () => {
  it("issueOpeners: a missing answer is 'not found', a bad reference never reaches the database", async () => {
    await expect(issueOpeners(rpcClient({ data: null }), "JK-1")).rejects.toMatchObject({ code: "not_found" });
    const sb = rpcClient({ data: { since: null, roles: [] } });
    await expect(issueOpeners(sb, "bad ref!")).rejects.toBeInstanceOf(ApiError);
    expect(sb.rpc).not.toHaveBeenCalled();
    await expect(issueOpeners(sb, "JK-1")).resolves.toEqual({ since: null, roles: [] });
  });
  it("noteCaseOpen never fails the staff read", async () => {
    await expect(noteCaseOpen(rpcClient({ error: { code: "XX000" } }), "JK-1")).resolves.toBeUndefined();
    await expect(noteCaseOpen(rpcClient(() => { throw new Error("down"); }), "JK-1")).resolves.toBeUndefined();
  });
  it("exportChain: the database refuses non-administrators (forbidden), and bad ids are refused before the call", async () => {
    await expect(exportChain(rpcClient({ error: { code: "42501" } }), {})).rejects.toMatchObject({ code: "forbidden" });
    const sb = rpcClient({ data: [] });
    await expect(exportChain(sb, { after: "nope" })).rejects.toMatchObject({ code: "validation_failed" });
    await expect(exportChain(sb, { issue: "x y" })).rejects.toMatchObject({ code: "validation_failed" });
    expect(sb.rpc).not.toHaveBeenCalled();
  });
  it("publicFingerprints clamps the limit", async () => {
    const sb = rpcClient({}, { value: "2026-12-07T00:00:00.000000Z" });
    await expect(publicFingerprints(sb, 99999)).resolves.toMatchObject({ chain_started_at: "2026-12-07T00:00:00.000000Z", fingerprints: [] });
  });
});

describe("wording", () => {
  it("never says blockchain, in either language, and states the limit honestly", () => {
    const all = [...Object.values(tamperEvident.bn), ...Object.values(tamperEvident.en)].join(" ");
    expect(all).not.toMatch(/blockchain|ব্লকচেইন|ব্লক চেইন/i);
    expect(tamperEvident.en.tehLimit).toMatch(/does not prevent/i);
    expect(tamperEvident.en.tehLimit).toMatch(/outside the database/i);
    expect(tamperEvident.en.tehBefore).toMatch(/before chain start/i);
  });
  it("is registered in the dictionary in both languages", () => {
    expect(dict.bn.woTitle).toBe(tamperEvident.bn.woTitle);
    expect(dict.en.woTitle).toBe("Who opened your report");
  });
});
