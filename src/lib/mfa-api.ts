import { api } from "@/lib/api-client";

// Browser calls for recovery codes and the enforcement switch (WP 16 a). Codes are shown once and never kept in the browser beyond the screen.
export const recoveryRemaining = () => api<{ remaining: number }>("/mfa/recovery-codes").then((r) => r.data.remaining);
export const makeRecoveryCodes = () => api<{ codes: string[] }>("/mfa/recovery-codes", { method: "POST", body: {} }).then((r) => r.data.codes);
export const redeemRecoveryCodeApi = (code: string) => api<{ factor_reset: boolean }>("/mfa/recovery", { body: { code } });

export interface EnforcementStatus { enforced: boolean; active_admins: number; admins_with_authenticator: number; my_recovery_codes: number; my_session_two_step: boolean }
export const fetchEnforcement = () => api<EnforcementStatus>("/admin/mfa").then((r) => r.data);
export const setEnforcement = (enabled: boolean, reason: string) => api<{ enforced: boolean }>("/admin/mfa", { body: { enabled, reason: reason.trim() } });

/** What stops the switch from being turned on, from the status counts. Mirrors the database rules; the database stays the judge. */
export type EnforceBlock = "twoStep" | "codes" | "noAdmin" | null;
export function enforceBlock(s: EnforcementStatus): EnforceBlock {
  if (!s.my_session_two_step) return "twoStep";
  if (s.my_recovery_codes < 1) return "codes";
  if (s.admins_with_authenticator < 1) return "noAdmin";
  return null;
}
