import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * WP 2: a filing receipt. The server signs a fixed text (same idea as release2/receipt.ts: one reference, one filing date, a version tag, so a
 * signature for one report cannot be replayed for another). It proves that a report with this reference was filed on this date. It does not
 * prove the report is true. The secret stays on the server (RECEIPT_SIGNING_SECRET, 16+ characters); without it no receipt is signed and
 * every check answers "cannot verify".
 */
export const filingMessage = (ref: string, filedOn: string) => `jonokotha-filing-receipt-v1\n${ref}\n${filedOn}`;

const secret = () => { const s = process.env.RECEIPT_SIGNING_SECRET; return s && s.length >= 16 ? s : null; };
export const receiptSigningConfigured = () => secret() !== null;

/** URL-safe signature (first 24 bytes of HMAC-SHA256, base64url = 32 characters). Null when no secret is configured. */
export function signFiling(ref: string, filedOn: string): string | null {
  const s = secret();
  return s ? createHmac("sha256", s).update(filingMessage(ref, filedOn)).digest().subarray(0, 24).toString("base64url") : null;
}
export function checkFiling(ref: string, filedOn: string, sig: string): boolean {
  const want = signFiling(ref, filedOn);
  if (!want || !/^[A-Za-z0-9_-]{32}$/.test(sig)) return false;
  return timingSafeEqual(Buffer.from(want), Buffer.from(sig));
}
export const verifyUrl = (base: string, ref: string, sig: string) => `${base.replace(/\/+$/, "")}/verify?ref=${encodeURIComponent(ref)}&sig=${sig}`;
