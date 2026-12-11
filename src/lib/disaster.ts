import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { parse, rpc, type Ctx, type Result } from "./api";
import { redactPii } from "./pii";

/** P5-7: flood and cyclone mode for an area (migration 0161). The database decides who may switch it. */
export interface DisasterMode { kind: "flood" | "cyclone"; note: string | null; ends_at: string }

const KEY = z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/, "invalid");

/** The mode that is on for this area, or null. Never throws: a page must not fail because of this. */
export async function loadDisasterMode(sb: SupabaseClient, key: string): Promise<DisasterMode | null> {
  try {
    const { data, error } = await sb.from("public_disaster_modes").select("kind,note,ends_at").eq("constituency_key", key).maybeSingle();
    return error ? null : (data as DisasterMode | null);
  } catch { return null; }
}

export async function getDisasterMode(c: Ctx): Promise<Result> {
  const key = parse(KEY, c.url.searchParams.get("constituency"));
  const { data, error } = await c.sb.from("public_disaster_modes").select("kind,note,ends_at").eq("constituency_key", key).maybeSingle();
  // Missing table: migration 0161 is not applied here, so the office is not shown the switch.
  return { data: error ? { available: false, mode: null } : { available: true, mode: data ?? null } };
}

export async function setDisasterMode(c: Ctx): Promise<Result> {
  const b = parse(z.strictObject({ constituency: KEY, kind: z.enum(["flood", "cyclone"]), note: z.string().trim().max(300).optional(), days: z.number().int().min(1).max(14) }), c.body);
  return { status: 201, data: await rpc(c.sb, "set_disaster_mode", { p_constituency: b.constituency, p_kind: b.kind, p_note: b.note ? redactPii(b.note).text : null, p_days: b.days }) };
}

export async function endDisasterMode(c: Ctx): Promise<Result> {
  return { data: await rpc(c.sb, "end_disaster_mode", { p_constituency: parse(KEY, c.url.searchParams.get("constituency")) }) };
}
