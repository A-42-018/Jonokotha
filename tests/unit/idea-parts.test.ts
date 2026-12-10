import { describe, expect, it } from "vitest";
import { ideaBody } from "@/lib/ideas-api";
import { ideaParts } from "@/lib/idea-parts";
import { ideas } from "@/lib/strings/ideas";

const draft = { title: "ক", problem: "রাতে পথ অন্ধকার", solution: "বাতি বসানো হোক", benefit: "চলাচল নিরাপদ হবে", area: "বাজার", category: "roads", cost: "" };
const labels = (d: typeof ideas.bn | typeof ideas.en) => ({ problem: d.idFProblem, solution: d.idFSolution, benefit: d.idFBenefit, area: d.idFArea, cost: d.idCostBody });

describe("ideaParts", () => {
  it("reads back what the form wrote, in either language", () => {
    for (const d of [ideas.bn, ideas.en]) {
      expect(ideaParts(ideaBody(draft, labels(d), ""))).toEqual({ problem: draft.problem, solution: draft.solution, benefit: draft.benefit, area: draft.area });
    }
  });
  it("keeps a blank line the person typed inside one part", () => {
    const body = ideaBody({ ...draft, problem: "প্রথম\n\nদ্বিতীয়", benefit: "", area: "" }, labels(ideas.bn), "");
    expect(ideaParts(body)).toEqual({ problem: "প্রথম\n\nদ্বিতীয়", solution: draft.solution });
  });
  it("reads the demo ideas' shorter headings", () => {
    expect(ideaParts("সমস্যা: ক\n\nসমাধান: খ\n\nউপকার: গ")).toEqual({ problem: "ক", solution: "খ", benefit: "গ" });
  });
  it("leaves any other text alone", () => {
    expect(ideaParts("বাজারে বাতি বসানো হোক।")).toBeNull();
    expect(ideaParts(`${ideas.bn.idFProblem}: শুধু সমস্যা`)).toBeNull();
  });
});
