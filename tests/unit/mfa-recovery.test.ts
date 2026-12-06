import { describe, expect, it } from "vitest";
import { checkSla } from "@/lib/admin-panels-api";
import { enforceBlock } from "@/lib/mfa-api";
import { formatRecoveryCode, hashRecoveryCode, newRecoverySet, normaliseRecoveryCode, RECOVERY_ALPHABET, RECOVERY_COUNT } from "@/lib/mfa-recovery";

describe("recovery codes (WP 16 a)", () => {
  it("makes ten different codes, each 10 characters from the unambiguous alphabet, and 64-character hashes that match the codes", () => {
    const { codes, hashes } = newRecoverySet();
    expect(codes).toHaveLength(RECOVERY_COUNT);
    expect(new Set(codes).size).toBe(RECOVERY_COUNT);
    for (const [i, c] of codes.entries()) {
      expect(c).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
      expect([...c.replace("-", "")].every((ch) => RECOVERY_ALPHABET.includes(ch))).toBe(true);
      expect(hashes[i]).toMatch(/^[0-9a-f]{64}$/);
      expect(hashRecoveryCode(normaliseRecoveryCode(c)!)).toBe(hashes[i]);
    }
    expect(RECOVERY_ALPHABET).not.toMatch(/[01OI]/);
  });
  it("accepts a code however it was typed, and refuses the wrong shape without a lookup", () => {
    expect(normaliseRecoveryCode("abcde-fghjk")).toBe("ABCDEFGHJK");
    expect(normaliseRecoveryCode(" ABCDE FGHJK ")).toBe("ABCDEFGHJK");
    expect(normaliseRecoveryCode("ABCDE-FGHJ")).toBeNull();
    expect(normaliseRecoveryCode("ABCDE-FGHJ0")).toBeNull(); // 0 is not in the alphabet
    expect(formatRecoveryCode("ABCDEFGHJK")).toBe("ABCDE-FGHJK");
  });
});

describe("the enforcement switch is blocked until it is safe (mirrors migration 0110)", () => {
  const ok = { enforced: false, active_admins: 2, admins_with_authenticator: 1, my_recovery_codes: 10, my_session_two_step: true };
  it("allows it with a two-step session, recovery codes and one usable admin", () => expect(enforceBlock(ok)).toBeNull());
  it("asks for the two-step session first, then recovery codes, then a usable admin", () => {
    expect(enforceBlock({ ...ok, my_session_two_step: false })).toBe("twoStep");
    expect(enforceBlock({ ...ok, my_recovery_codes: 0 })).toBe("codes");
    expect(enforceBlock({ ...ok, admins_with_authenticator: 0 })).toBe("noAdmin");
  });
});

describe("reply-time target form", () => {
  const base = { constituency: "", category: "", ack: 24, update: 72, note: "" };
  it("accepts whole hours inside the database limits", () => expect(checkSla(base)).toEqual([]));
  it("refuses zero, fractions and values over the limits", () => {
    expect(checkSla({ ...base, ack: 0 })).toEqual(["ack"]);
    expect(checkSla({ ...base, ack: 721 })).toEqual(["ack"]);
    expect(checkSla({ ...base, update: 2161 })).toEqual(["update"]);
    expect(checkSla({ ...base, ack: 1.5 })).toEqual(["ack"]);
    expect(checkSla({ ...base, constituency: "Dhaka 1" })).toEqual(["area"]);
    expect(checkSla({ ...base, constituency: "dhaka-1" })).toEqual([]);
  });
});
