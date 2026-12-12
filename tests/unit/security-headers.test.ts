import { describe, expect, it } from "vitest";
import { securityHeaders } from "@/lib/security-headers";

describe("securityHeaders", () => {
  it("enforces only the baseline by default, reports the full policy, and enforces it on request", () => {
    expect(securityHeaders({})["Content-Security-Policy-Report-Only"]).toContain("script-src");
    expect(securityHeaders({})["Content-Security-Policy"]).toBe("object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
    const e = securityHeaders({ CSP_MODE: "enforce" });
    expect(e["Content-Security-Policy"]).toContain("object-src 'none'");
    expect(e["Content-Security-Policy-Report-Only"]).toBeUndefined();
  });
  it("always sets the basic headers; HSTS only in production", () => {
    const h = securityHeaders({});
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Permissions-Policy"]).toContain("camera=(self)");   // the in-page video recorder needs it; "camera=()" would deny it everywhere
    expect(h["Permissions-Policy"]).not.toContain("camera=()");
    expect(h["Strict-Transport-Security"]).toBeUndefined();
    expect(securityHeaders({ NODE_ENV: "production" })["Strict-Transport-Security"]).toContain("max-age");
  });
  it("allows the Supabase origin for connect-src", () => {
    expect(securityHeaders({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co/rest" })["Content-Security-Policy-Report-Only"]).toContain("https://x.supabase.co");
  });
});
