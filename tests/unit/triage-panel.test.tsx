import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import QueryProvider from "@/components/QueryProvider";
import I18nProvider from "@/components/ui/I18nProvider";
import { dict } from "@/lib/i18n";
import { triage, type TriageInput } from "@/lib/ai/triage";

let current: ReturnType<typeof triage>;
vi.mock("@/lib/triage-api", async (orig) => ({ ...(await orig<typeof import("@/lib/triage-api")>()), fetchTriage: vi.fn(async () => current) }));
import TriagePanel from "@/components/office/TriagePanel";

const base: TriageInput = { title: "Water pipe broken", description: "The main water pipe on our lane is broken and water is lost all day. It affects the whole lane.", category: "water", area: "Lane 2", hasLocation: true, photos: 1, affectedCount: 0, durationText: "2 weeks", affectedWho: "40 families" };
const view = (lang: "bn" | "en") => { document.documentElement.lang = lang; return render(<I18nProvider lang={lang} dicts={{ [lang]: dict[lang] } as never}><QueryProvider><TriagePanel refNo="JK-1" /></QueryProvider></I18nProvider>); };

describe("TriagePanel", () => {
  it("shows both gauges with numbers as text, the level, and every part", async () => {
    current = triage(base);
    view("en");
    await waitFor(() => expect(screen.getAllByRole("meter")).toHaveLength(2));
    const [serious, sure] = screen.getAllByRole("meter");
    expect(serious).toHaveAttribute("aria-valuenow", String(current.serious));
    expect(sure).toHaveAttribute("aria-valuenow", String(current.sure));
    expect(screen.getByText(/Suggestion:/)).toBeInTheDocument();
    expect(screen.getByText("Danger signal")).toBeInTheDocument();
    expect(screen.getByText(/does not change any case/i)).toBeInTheDocument();
  });
  it("withheld: no number and no level on the seriousness gauge, a clear message instead", async () => {
    current = triage({ ...base, title: "Road bad", description: "Road is bad please fix.", category: "roads", area: null, hasLocation: false, photos: 0, durationText: null, affectedWho: null });
    expect(current.withheld).toBe(true);
    view("en");
    await waitFor(() => expect(screen.getByText("No verdict for now")).toBeInTheDocument());
    const [serious] = screen.getAllByRole("meter");
    expect(serious).not.toHaveAttribute("aria-valuenow");
    expect(screen.queryByText(/Suggestion:/)).toBeNull();
  });
  it("an emergency is announced as an alert in Bangla", async () => {
    current = triage({ ...base, title: "Help", description: "আমাকে মেরে ফেলার হুমকি দিয়েছে", category: "safety" });
    view("bn");
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  });
});
