"use client";
import type { DataStatus } from "@/lib/capability";
import Badge, { type BadgeTone } from "./Badge";
import { useT } from "./useT";

const TONE = { live: "success", planned: "neutral" } satisfies Record<string, BadgeTone>;
const ICON = { live: "●", planned: "○" };

/**
 * The label for a capability state (lib/capability.ts). Live is silent unless `showLive`; a planned feature is marked.
 * Owner's decision: example records are not announced, so those two states draw nothing.
 */
export default function CapabilityLabel({ status, showLive = false, className }: { status: DataStatus; showLive?: boolean; className?: string }) {
  const t = useT();
  if (status !== "live" && status !== "planned") return null;
  if (status === "live" && !showLive) return null;
  return (
    <Badge tone={TONE[status]} icon={ICON[status]} className={className}>
      <span title={status === "planned" ? t.capPlannedHint : undefined} data-capability={status}>{status === "live" ? t.capLive : t.capPlanned}</span>
    </Badge>
  );
}
