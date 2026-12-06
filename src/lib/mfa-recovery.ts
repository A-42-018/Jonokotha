import { createHash, randomInt } from "node:crypto";

/**
 * Recovery codes for two-step sign-in (WP 16 a). Pure helpers; the database keeps only the SHA-256 of each code.
 * Alphabet leaves out 0, O, 1, I so a code read from paper is not mistaken. 10 characters = about 50 bits; the use route is rate limited.
 */
export const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const RECOVERY_COUNT = 10;
const LEN = 10;

export const hashRecoveryCode = (normalised: string) => createHash("sha256").update(normalised).digest("hex");

/** Uppercase, drop spaces and hyphens. Returns null when the shape is wrong (so no lookup is made). */
export function normaliseRecoveryCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[\s-]/g, "");
  return s.length === LEN && [...s].every((ch) => RECOVERY_ALPHABET.includes(ch)) ? s : null;
}

export const formatRecoveryCode = (n: string) => `${n.slice(0, 5)}-${n.slice(5)}`;

/** A fresh set: plain codes (shown once, never stored) and their hashes (stored). */
export function newRecoverySet(count = RECOVERY_COUNT): { codes: string[]; hashes: string[] } {
  const seen = new Set<string>();
  while (seen.size < count) seen.add(Array.from({ length: LEN }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]).join(""));
  const plain = [...seen];
  return { codes: plain.map(formatRecoveryCode), hashes: plain.map(hashRecoveryCode) };
}
