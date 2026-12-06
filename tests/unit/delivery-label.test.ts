import { describe, expect, it } from "vitest";
import { deliveryLabelKey, labelDelivery } from "@/lib/delivery-label";

const key = (r: Parameters<typeof labelDelivery>[0]) => deliveryLabelKey(labelDelivery(r));

describe("delivery label", () => {
  it("a missing provider is a test, never a send", () => {
    expect(key({ status: "skipped", reason: "not_configured", demo: false })).toBe("dlTest");
  });
  it("sample data is always simulated, even when a provider accepted it", () => {
    expect(key({ status: "sent", demo: true })).toBe("dlSimulated");
    expect(key({ status: "skipped", reason: "not_configured", demo: true })).toBe("dlSimulated");
  });
  it("a provider-accepted message on real data is live; failures and waiting are named as such", () => {
    expect(key({ status: "sent", demo: false })).toBe("dlLive");
    expect(key({ status: "failed", reason: "http_500", demo: false })).toBe("dlFailed");
    expect(key({ status: "dead", demo: false })).toBe("dlFailed");
    expect(key({ status: "pending", demo: false })).toBe("dlPending");
    expect(key({ status: "queued", demo: false })).toBe("dlPending");
  });
  it("other skips say they were not sent and keep the reason code, with no mode", () => {
    const l = labelDelivery({ status: "skipped", reason: "no_device", demo: false });
    expect(l).toEqual({ mode: null, state: "skipped", reason: "no_device" });
    expect(deliveryLabelKey(l)).toBe("dlSkipped");
  });
});
