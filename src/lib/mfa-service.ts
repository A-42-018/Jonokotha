import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { hashRecoveryCode, newRecoverySet, normaliseRecoveryCode } from "./mfa-recovery";
import { serviceClient } from "./supabase/service";

// WP 16 (a): recovery codes and the enforcement switch. The database decides (migration 0110); these handlers shape input and output.
const needUser = (c: Ctx) => { if (!c.user) throw new ApiError("unauthenticated", "Sign in first."); return c.user; };

/** GET: how many unused recovery codes the caller has (never the codes). */
export async function recoveryStatus(c: Ctx): Promise<Result> {
  needUser(c);
  return { data: { remaining: (await rpc<number | null>(c.sb, "mfa_recovery_remaining")) ?? 0 } };
}

/** POST: replace the caller's codes. Needs a two-step (aal2) session. The plain codes are returned once and never stored. */
export async function createRecoveryCodes(c: Ctx): Promise<Result> {
  needUser(c);
  if (c.actor?.aal !== "aal2") throw new ApiError("forbidden", "Finish the two-step check first.", { _: "mfa_required" });
  const set = newRecoverySet();
  await rpc(c.sb, "store_mfa_recovery_codes", { p_hashes: set.hashes });
  return { status: 201, data: { codes: set.codes, note: "Shown once. Keep them somewhere safe; each works one time." }, headers: { "Cache-Control": "no-store" } };
}

/**
 * POST {code}: a person who lost the phone burns one code; the old authenticator is removed so a new one can be linked.
 * A code never opens a two-step session by itself: the person still links a new authenticator and enters a code from it.
 */
export async function redeemRecoveryCode(c: Ctx): Promise<Result> {
  const user = needUser(c);
  const b = parse(z.strictObject({ code: z.string().min(8).max(24) }), c.body);
  const norm = normaliseRecoveryCode(b.code);
  if (!norm) throw new ApiError("validation_failed", "That code does not look right.", { code: "invalid" });
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "Recovery is not available on this server.");
  const { data, error } = await c.sb.rpc("use_mfa_recovery_code", { p_hash: hashRecoveryCode(norm) });
  if (error) throw fromDbError(error);
  if (data !== true) throw new ApiError("validation_failed", "That code did not work.", { code: "wrong" });
  const list = await svc.auth.admin.mfa.listFactors({ userId: user.id });
  if (list.error) throw new ApiError("unavailable", "The code was accepted but the old authenticator could not be removed. Ask an administrator.");
  for (const f of list.data?.factors ?? []) {
    const del = await svc.auth.admin.mfa.deleteFactor({ id: f.id, userId: user.id });
    if (del.error) throw new ApiError("unavailable", "The code was accepted but the old authenticator could not be removed. Ask an administrator.");
  }
  return { data: { factor_reset: true } };
}

/** GET (admin): is enforcement on, and would turning it on strand anyone. Counts only. */
export async function enforcementStatus(c: Ctx): Promise<Result> {
  if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only.");
  return { data: await rpc(c.sb, "mfa_enforcement_status") };
}

/** POST {enabled, reason} (admin): the switch. The database refuses to turn it on without recovery codes, a two-step session and a usable admin. */
export async function setEnforcement(c: Ctx): Promise<Result> {
  if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only.");
  const b = parse(z.strictObject({ enabled: z.boolean(), reason: z.string().trim().min(5).max(300) }), c.body);
  const { error } = await c.sb.rpc("set_mfa_enforcement", { p_enabled: b.enabled, p_reason: b.reason });
  if (error) {
    if (error.details === "mfa_required") throw new ApiError("forbidden", "Finish the two-step check first.", { _: "mfa_required" });
    throw fromDbError(error);
  }
  return { data: { enforced: b.enabled } };
}
