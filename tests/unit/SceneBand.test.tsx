import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import SceneBand from "@/components/ui/SceneBand";

describe("SceneBand", () => {
  it("is decorative: hidden from assistive tech, empty alt, lazy, sized", () => {
    const { container, getByTestId } = render(<SceneBand />);
    expect(getByTestId("scene-band").getAttribute("aria-hidden")).toBe("true");
    const img = container.querySelector("img")!;
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("width")).toBe("1344");
    expect(img.getAttribute("height")).toBe("768");
    expect(container.querySelectorAll("source")).toHaveLength(2);
    expect(container.textContent).toBe("");
  });
});
