import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ConstituencyPicker from "@/components/ConstituencyPicker";
import type { Area } from "@/lib/constituency";
import { AREA_ASKED_KEY } from "@/lib/constituency";

vi.mock("next/navigation", () => ({ usePathname: () => "/me" }));
vi.mock("@/components/ConstituencyDialog", () => ({ default: () => <div data-testid="area-dialog" /> }));

const sample: Area = { id: "demo-1", nameBn: "নমুনা", nameEn: "Sample", sample: true, vacant: false };
const labels = { open: "Area", sample: "Sample" } as never;

describe("area picker opens by itself only once (B12)", () => {
  beforeEach(() => localStorage.clear());
  it("first visit of a signed-in citizen on the Sample area opens it; a reload does not", async () => {
    const a = render(<ConstituencyPicker selected={sample} signedIn lang="en" labels={labels} />);
    await waitFor(() => expect(screen.getByTestId("area-dialog")).toBeTruthy());
    expect(localStorage.getItem(AREA_ASKED_KEY)).toBe("1");
    a.unmount();
    render(<ConstituencyPicker selected={sample} signedIn lang="en" labels={labels} />);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId("area-dialog")).toBeNull();
  });
  it("signed-out visitors are never asked", async () => {
    render(<ConstituencyPicker selected={sample} signedIn={false} lang="en" labels={labels} />);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId("area-dialog")).toBeNull();
  });
});
