import { existsSync, readdirSync, statSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import TutorialButton from "@/components/help/TutorialButton";
import TutorialGrid from "@/components/help/TutorialGrid";
import { buildCsp } from "@/lib/csp";
import { TUTORIALS, TUTORIAL_TEXT, tutorialCover, tutorialFile, tutorialFor } from "@/lib/tutorials";

const t = TUTORIAL_TEXT.bn;

describe("tutorial list", () => {
  it("has a small video file and a cover for every entry, and no file without an entry", () => {
    for (const v of TUTORIALS) {
      expect(existsSync(`public${tutorialCover(v.id)}`), v.id).toBe(true);
      const mb = statSync(`public${tutorialFile(v.id)}`).size / 1e6;
      expect(mb, v.id).toBeGreaterThan(1);
      expect(mb, v.id).toBeLessThan(8);
      expect(v.seconds, v.id).toBeGreaterThan(30);
    }
    const ids = new Set(TUTORIALS.map((v) => v.id));
    expect(readdirSync("public/illustrations/tutorials").filter((f) => !ids.has(f.replace(/\.\w+$/, "")))).toEqual([]);
  });
  it("finds the video of a page and of the pages under it", () => {
    expect(tutorialFor("/report")?.id).toBe("report");
    expect(tutorialFor("/issue/JK-2026-0001")?.id).toBe("track");
    expect(tutorialFor("/budget")?.id).toBe("projects");
    for (const p of ["/", "/help", "/ideasx", "/budgeting", "/office/ideas", "/admin"]) expect(tutorialFor(p), p).toBeUndefined();
  });
  it("is allowed by the security policy to play from this site", () => {
    expect(buildCsp().split("; ").find((d) => d.startsWith("media-src"))).toContain("'self'");
  });
});

describe("tutorial player", () => {
  beforeAll(() => {
    // jsdom has no <dialog> methods
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  });
  it("downloads no video before a press, and is a plain link without JavaScript", () => {
    const { container } = render(<TutorialGrid ids={TUTORIALS.map((v) => v.id)} />);
    expect(container.querySelector("video")).toBeNull();
    for (const v of TUTORIALS) expect(screen.getByRole("link", { name: `${t.play}: ${v.title.bn}` })).toHaveAttribute("href", tutorialFile(v.id));
  });
  it("plays over the page after a press and stops when closed", async () => {
    render(<TutorialButton id="report" />);
    fireEvent.click(screen.getByRole("link", { name: `${t.watch}: ${TUTORIALS[0].title.bn}` }));
    const video = await screen.findByLabelText(TUTORIALS[0].title.bn, { selector: "video" });
    expect(video).toHaveAttribute("src", tutorialFile("report"));
    fireEvent.error(video);
    expect(screen.getByRole("alert")).toHaveTextContent(t.fail);
    fireEvent.click(screen.getByRole("button"));
    expect(document.querySelector("video")).toBeNull();
  });
});
