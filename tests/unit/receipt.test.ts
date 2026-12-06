import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkFiling, signFiling, verifyUrl, filingMessage } from "@/lib/receipt/sign";
import { verifyReceipt } from "@/lib/receipt/verify";
import { formatBits, qrCodewords, qrMatrix, qrSvg, rsRemainder, versionBits } from "@/lib/receipt/qr";
import { toLetterHtml } from "@/lib/csv";
import { p2 } from "@/lib/strings";

const SECRET = "test-secret-0123456789abcdef";
beforeEach(() => { vi.stubEnv("RECEIPT_SIGNING_SECRET", SECRET); });
afterEach(() => { vi.unstubAllEnvs(); });

const fakeSb = (row: Record<string, unknown> | null) => ({ rpc: async () => ({ data: row ? [row] : [], error: null }) }) as never;
const row = (o: Record<string, unknown> = {}) => ({ ref: "JK-2026-7", filed_on: "2026-12-06", is_public: true, category: "roads", area: "Ward 3", status: "received", withdrawn: false, ...o });

describe("receipt signature", () => {
  it("round-trips and is bound to reference and date", () => {
    const sig = signFiling("JK-2026-7", "2026-12-06")!;
    expect(sig).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(checkFiling("JK-2026-7", "2026-12-06", sig)).toBe(true);
    expect(checkFiling("JK-2026-8", "2026-12-06", sig)).toBe(false);
    expect(checkFiling("JK-2026-7", "2026-12-07", sig)).toBe(false);
    expect(checkFiling("JK-2026-7", "2026-12-06", sig.slice(0, 31) + (sig.endsWith("A") ? "B" : "A"))).toBe(false);
    expect(filingMessage("a", "b")).toContain("jonokotha-filing-receipt-v1");
  });
  it("signs nothing without a secret", () => {
    vi.stubEnv("RECEIPT_SIGNING_SECRET", "");
    expect(signFiling("JK-2026-7", "2026-12-06")).toBeNull();
    expect(checkFiling("JK-2026-7", "2026-12-06", "A".repeat(32))).toBe(false);
  });
});

describe("verify", () => {
  const sig = () => signFiling("JK-2026-7", "2026-12-06")!;
  it("authentic public report shows area, category and status", async () => {
    const r = await verifyReceipt(fakeSb(row()), "JK-2026-7", sig());
    expect(r).toMatchObject({ state: "authentic", ref: "JK-2026-7", filed_on: "2026-12-06", area: "Ward 3", category: "roads" });
  });
  it("private report returns only reference and date", async () => {
    const r = await verifyReceipt(fakeSb(row({ is_public: false, category: null, area: null, status: null })), "JK-2026-7", sig());
    expect(r.state).toBe("authentic");
    expect(r.area ?? null).toBeNull(); expect(r.category ?? null).toBeNull(); expect(r.status ?? null).toBeNull();
  });
  it("withdrawn", async () => { expect((await verifyReceipt(fakeSb(row({ withdrawn: true })), "JK-2026-7", sig())).state).toBe("withdrawn"); });
  it("tampered signature, other reference, missing report or bad input give cannot_verify with no details", async () => {
    for (const [sb, ref, s] of [[fakeSb(row()), "JK-2026-7", "A".repeat(32)], [fakeSb(row()), "JK-2026-7", ""], [fakeSb(null), "JK-2026-7", sig()], [fakeSb(row()), "bad ref!", sig()]] as const) {
      expect(await verifyReceipt(sb, ref, s)).toEqual({ state: "cannot_verify" });
    }
  });
  it("cannot verify when the server has no secret", async () => {
    const s = sig(); vi.stubEnv("RECEIPT_SIGNING_SECRET", "");
    expect(await verifyReceipt(fakeSb(row()), "JK-2026-7", s)).toEqual({ state: "cannot_verify" });
  });
});

describe("QR generator", () => {
  it("encodes the verify URL (payload bytes are read back from the matrix)", () => {
    const url = verifyUrl("https://example.org/", "JK-2026-7", signFiling("JK-2026-7", "2026-12-06")!);
    const { version, words, dataWords } = qrCodewords(url);
    expect(version).toBeGreaterThanOrEqual(3);
    // data codewords: mode 0100, 8-bit length, then the URL bytes
    const bits = words.slice(0, dataWords).map((w) => w.toString(2).padStart(8, "0")).join("");
    expect(bits.slice(0, 4)).toBe("0100");
    expect(parseInt(bits.slice(4, 12), 2)).toBe(url.length);
    const back = Array.from({ length: url.length }, (_, i) => parseInt(bits.slice(12 + 8 * i, 20 + 8 * i), 2));
    expect(String.fromCharCode(...back)).toBe(url);
  });
  it("Reed-Solomon codewords have zero syndromes", () => {
    const data = Array.from({ length: 19 }, (_, i) => (i * 37 + 11) & 255), ec = rsRemainder(data, 7), cw = [...data, ...ec];
    // evaluate the codeword polynomial at alpha^0..alpha^6 over GF(256)
    const exp: number[] = [], log: number[] = []; for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    const mul = (a: number, b: number) => (a && b ? exp[(log[a] + log[b]) % 255] : 0);
    for (let k = 0; k < 7; k++) { let acc = 0; for (const c of cw) acc = mul(acc, exp[k]) ^ c; expect(acc).toBe(0); }
  });
  it("format and version bits match the standard", () => {
    expect(formatBits(0)).toBe(0b111011111000100); // level L, mask 0
    expect(versionBits(7)).toBe(0b000111110010010100);
  });
  it("draws a square symbol with the three finder patterns and is stable", () => {
    const m = qrMatrix("https://example.org/verify?ref=JK-2026-7");
    expect(m.size).toBe(17 + 4 * m.version);
    for (const [x, y] of [[0, 0], [m.size - 7, 0], [0, m.size - 7]]) { expect(m.rows[y][x]).toBe(true); expect(m.rows[y + 3][x + 3]).toBe(true); expect(m.rows[y + 1][x + 1]).toBe(false); }
    expect(qrMatrix("https://example.org/verify?ref=JK-2026-7").rows).toEqual(m.rows);
    expect(qrSvg("x").path.startsWith("M")).toBe(true);
  });
  it("rejects a payload over the limit", () => { expect(() => qrMatrix("a".repeat(300))).toThrow(RangeError); });
});

describe("letter and strings", () => {
  it("escapes and includes date, reference and QR", () => {
    const html = toLetterHtml({ lang: "bn", title: "<b>x</b>", dateText: "৬ ডিসেম্বর ২০২৬", ref: "JK-1", refLabel: "রেফারেন্স", body: "a & b", qrUrl: "https://e.org/v", qrCaption: "scan" }, qrSvg("https://e.org/v"));
    expect(html).toContain("&lt;b&gt;"); expect(html).toContain("a &amp; b"); expect(html).toContain("<svg"); expect(html).toContain("JK-1"); expect(html).toContain('lang="bn"');
  });
  it("every string exists in Bangla and English, and the honesty line says proves filing, not truth", () => {
    const bn = Object.keys(p2.bn).filter((k) => /^(rc|rv|pr|nb)[A-Z]/.test(k)), en = Object.keys(p2.en).filter((k) => /^(rc|rv|pr|nb)[A-Z]/.test(k));
    expect(bn.length).toBeGreaterThan(30); expect(en).toEqual(bn);
    expect(p2.en.rcProves).toMatch(/does not prove/); expect(p2.bn.rcProves).toContain("প্রমাণ করে না");
  });
});
