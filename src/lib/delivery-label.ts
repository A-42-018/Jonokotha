/**
 * One honest state for every outgoing message (WP 1b). Demo and sample data can never look like delivery, and a missing provider
 * can never look like a send:
 *   live       the provider accepted the message (status "sent")
 *   test       no provider is configured: nothing left the system
 *   simulated  the issue is sample data: nothing real was meant to leave
 * Derived from the records that already exist (notification_deliveries for push and email, channel_messages for SMS and WhatsApp),
 * so no stored value can disagree with what happened. Never carries message text or a person's id.
 */
export type DeliveryMode = "live" | "test" | "simulated";
export type DeliveryState = "sent" | "failed" | "pending" | "skipped";
export interface DeliveryLabel { mode: DeliveryMode | null; state: DeliveryState; reason: string | null }

export function labelDelivery(r: { status: string; reason?: string | null; demo: boolean }): DeliveryLabel {
  const reason = r.reason ?? null;
  const state: DeliveryState = r.status === "sent" ? "sent" : r.status === "failed" || r.status === "dead" ? "failed"
    : r.status === "skipped" ? "skipped" : "pending";
  if (r.demo) return { mode: "simulated", state, reason };
  if (state === "skipped" && reason === "not_configured") return { mode: "test", state, reason };
  if (state === "sent" || state === "failed") return { mode: "live", state, reason };
  return { mode: null, state, reason };
}

/** The key of the on-screen label (src/lib/strings/aiTrust.ts) for a label. */
export function deliveryLabelKey(l: DeliveryLabel): "dlLive" | "dlTest" | "dlSimulated" | "dlFailed" | "dlPending" | "dlSkipped" {
  if (l.mode === "simulated") return "dlSimulated";
  if (l.mode === "test") return "dlTest";
  if (l.state === "failed") return "dlFailed";
  if (l.state === "sent") return "dlLive";
  if (l.state === "skipped") return "dlSkipped";
  return "dlPending";
}
