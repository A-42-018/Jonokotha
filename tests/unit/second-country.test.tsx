import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import SecondCountry from "@/components/admin/console/SecondCountry";
import { adapterFor, knownCountries } from "@/lib/country";
import { WEST_BENGAL, WEST_BENGAL_UI } from "@/lib/country/west-bengal";
import { dict } from "@/lib/i18n";

describe("draft second country: West Bengal (J-3)", () => {
  it("is shown as a draft, has no control, and cannot be switched on", () => {
    render(<SecondCountry />);
    expect(screen.getByText(dict.bn.capPlanned)).toBeInTheDocument();
    expect(screen.getByText(dict.bn.scNoActivate)).toBeInTheDocument();
    expect(document.querySelectorAll("button, input, select, textarea, a")).toHaveLength(0);
    expect(knownCountries()).not.toContain("IN");
    expect(() => adapterFor("IN")).toThrow();
  });
  it("holds no unsourced facts: no emergency numbers until someone checks them", () => {
    expect(WEST_BENGAL.emergencyNumbers).toEqual({});
  });
  it("reads Indian mobile numbers, in Latin or Bangla digits, and not Bangladeshi ones", () => {
    for (const ok of ["9830012345", "09830012345", "+91 98300 12345", "919830012345", "৯৮৩০০১২৩৪৫"]) expect(WEST_BENGAL.normalizePhone(ok), ok).toBe("+919830012345");
    for (const bad of ["01712345678", "+8801712345678", "12345"]) expect(WEST_BENGAL.normalizePhone(bad), bad).toBeNull();
  });
  it("the screen formats agree with the adapter", () => {
    expect(WEST_BENGAL_UI.code).toBe(WEST_BENGAL.code);
    expect(WEST_BENGAL_UI.timezone).toBe(WEST_BENGAL.timezone);
    expect(WEST_BENGAL_UI.currency.code).toBe(WEST_BENGAL.currency);
  });
});
