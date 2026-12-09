import { notFound } from "next/navigation";
import VideoSpike from "@/components/dev/VideoSpike";

// Review-only page for the NT-V2 spikes (docs/video.md). It does not exist in production builds unless a preview deployment sets VIDEO_SPIKE=1 on purpose;
// never set that on the live site. The page is plain English: it is a measuring tool for the team, not a screen for the public.
export default function VideoSpikePage() {
  if (process.env.NODE_ENV === "production" && process.env.VIDEO_SPIKE !== "1") notFound();
  return <VideoSpike />;
}
