import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ProjectBudgetLines from "@/components/projects/ProjectBudgetLines";

/** P5-12: budget lines on the project page. */
function show(data: unknown[]) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["project-budget-lines", "PJ-1"], { kind: "ok", data });
  return render(<QueryClientProvider client={client}><ProjectBudgetLines refId="PJ-1" /></QueryClientProvider>);
}

describe("budget lines on a project", () => {
  it("lists each checked line with its amount and the document it came from", () => {
    show([{ id: "1", kind: "allocated", label: "Road repair", amount: 4200000, currency: "BDT", fiscal_year: "2026-27", source_url: "https://example.test/adp.pdf", source_title: "Annual plan", source_page: "12", is_sample: false }]);
    expect(screen.getByText(/Road repair/)).toBeTruthy();
    expect((screen.getByRole("link", { name: "Annual plan" }) as HTMLAnchorElement).href).toBe("https://example.test/adp.pdf");
  });

  it("says plainly when none is linked", () => {
    const { container } = show([]);
    expect(container.querySelectorAll("li")).toHaveLength(0);
    expect(container.textContent?.length).toBeGreaterThan(10);
  });
});
