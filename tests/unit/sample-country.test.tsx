import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import SampleCountry from "@/components/admin/console/SampleCountry";
import { adapterFor, knownCountries } from "@/lib/country";
import { SAMPLE_COUNTRY } from "@/lib/country/sample";
import { dict } from "@/lib/i18n";

describe("sample second country (WP 16 d)", () => {
  it("is labelled a sample, cannot be activated, and is not in the adapter registry", () => {
    render(<SampleCountry />);
    expect(screen.getByText(dict.bn.capSample)).toBeInTheDocument();
    expect(screen.getByText(dict.bn.scNoActivate)).toBeInTheDocument();
    expect(document.querySelectorAll("button, input, select, textarea, a")).toHaveLength(0);
    expect(knownCountries()).not.toContain("XX");
    expect(() => adapterFor("XX")).toThrow();
  });
  it("holds no invented facts: no emergency numbers, only the universal phone rule", () => {
    expect(SAMPLE_COUNTRY.emergencyNumbers).toEqual({});
    expect(SAMPLE_COUNTRY.normalizePhone("+4412345678")).toBe("+4412345678");
    expect(SAMPLE_COUNTRY.normalizePhone("01712345678")).toBeNull();
  });
});
