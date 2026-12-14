import type { SupabaseClient } from "@supabase/supabase-js";
import type { Ctx } from "@/lib/api";

export type Answer = { data?: unknown; error?: { code: string; message?: string; details?: string } };
export type Call = [fn: string, args: Record<string, unknown> | undefined];

/** A database that answers each function from a table and records what was asked. A function not in the table answers null. */
export function fakeDb(rpc: Record<string, Answer> = {}) {
  const calls: Call[] = [];
  const sb = {
    rpc: async (fn: string, args?: Record<string, unknown>) => {
      calls.push([fn, args]);
      return { data: rpc[fn]?.data ?? null, error: rpc[fn]?.error ?? null };
    },
  } as unknown as SupabaseClient;
  return { sb, calls };
}

export function fakeCtx(o: { rpc?: Record<string, Answer>; role?: string; body?: unknown; params?: Record<string, string>; form?: FormData } = {}) {
  const { sb, calls } = fakeDb(o.rpc);
  const c = {
    sb, url: new URL("https://example.test/api/v1/docs"), params: o.params ?? {}, body: o.body ?? {},
    actor: o.role ? { id: "me", role: o.role } : null, req: { formData: async () => o.form ?? new FormData() },
  } as unknown as Ctx;
  return { c, calls };
}
