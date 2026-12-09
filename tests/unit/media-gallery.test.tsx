import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MediaGallery, { videoMb } from "@/components/issue/MediaGallery";
import { fillNum } from "@/lib/format";
import { dict } from "@/lib/i18n";
import type { PublicMedia } from "@/lib/report-api";

vi.mock("@/components/ReportContent", () => ({ default: () => null }));
const t = dict.bn;
const video = (o: Partial<PublicMedia> = {}): PublicMedia => ({ id: "v1", type: "video", url: "https://x.test/v.mp4", poster_url: "https://x.test/p.jpg", duration_seconds: 20, bytes: 12_000_000, mime_type: "video/mp4", has_audio: true, caption: "Road after the rain", width: null, height: null, ...o } as PublicMedia);

describe("MediaGallery (G1): videos are videos, not images", () => {
  it("shows a native player that loads nothing until tapped, with the poster, caption and data estimate", () => {
    const { container } = render(<MediaGallery items={[video()]} refId="JK-1" signedIn={false} />);
    const v = container.querySelector("video")!;
    expect(v).toBeTruthy();
    expect(v.getAttribute("preload")).toBe("metadata");
    expect(v.hasAttribute("controls")).toBe(true);
    expect(v.getAttribute("poster")).toBe("https://x.test/p.jpg");
    expect(v.hasAttribute("playsinline")).toBe(true);
    expect(screen.getByText("Road after the rain")).toBeInTheDocument();
    expect(container.textContent).toContain(fillNum(t.mgPlay, { mb: 12 }, "bn"));      // about 12 MB
    expect(container.querySelector("a[download]")?.getAttribute("href")).toBe("https://x.test/v.mp4");
  });
  it("says when there is no sound", () => {
    render(<MediaGallery items={[video({ has_audio: false } as Partial<PublicMedia>)]} refId="JK-1" signedIn={false} />);
    expect(screen.getByText(new RegExp(t.mgNoSound))).toBeInTheDocument();
  });
  it("still shows photos as images", () => {
    render(<MediaGallery items={[{ id: "p1", url: "https://x.test/a.jpg", caption: "Repaired", width: 1, height: 1 }]} refId="JK-1" signedIn={false} />);
    expect(screen.getByAltText("Repaired")).toBeInTheDocument();
  });
  it("a sample video with no file (demo mode) is labelled, never a broken player", () => {
    const { container } = render(<MediaGallery items={[video({ url: null } as Partial<PublicMedia>)]} refId="JK-1" signedIn={false} />);
    expect(container.querySelector("video")).toBeNull();
    expect(screen.getByText(t.mgSample)).toBeInTheDocument();
  });
  it("estimates data in whole tenths of a megabyte, never below 0.1", () => {
    expect(videoMb(12_000_000)).toBe(12);
    expect(videoMb(0)).toBe(0.1);
  });
});
