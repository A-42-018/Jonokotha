import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AnnouncementChannelPicker from "@/components/office/AnnouncementChannelPicker";
import { announcementChannelReady, channelProvider } from "@/lib/channels/provider";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("announcement channels (BM-6)", () => {
  it("is not ready without a provider account, and WhatsApp also needs an approved template", () => {
    for (const k of ["SMS_API_URL", "SMS_API_KEY", "WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_ANNOUNCEMENT_TEMPLATE"]) vi.stubEnv(k, "");
    expect(announcementChannelReady("sms")).toBe(false);
    vi.stubEnv("SMS_API_URL", "https://sms.example.test/send");
    vi.stubEnv("SMS_API_KEY", "test");
    expect(announcementChannelReady("sms")).toBe(true);
    vi.stubEnv("WHATSAPP_TOKEN", "test");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "1");
    expect(announcementChannelReady("whatsapp")).toBe(false);
    vi.stubEnv("WHATSAPP_ANNOUNCEMENT_TEMPLATE", "area_announcement");
    expect(announcementChannelReady("whatsapp")).toBe(true);
  });

  it("sends WhatsApp as the approved template when one is named, and as plain text otherwise", async () => {
    vi.stubEnv("WHATSAPP_TOKEN", "test");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "1");
    const sent: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ messages: [{ id: "m1" }] })); });
    await channelProvider("whatsapp")!.send("+8801700000000", "Water\nsupply notice", "area_announcement");
    await channelProvider("whatsapp")!.send("+8801700000000", "A reply");
    expect(sent[0]).toMatchObject({ type: "template", template: { name: "area_announcement", components: [{ parameters: [{ text: "Water supply notice" }] }] } });
    expect(sent[1]).toMatchObject({ type: "text", text: { body: "A reply" } });
  });

  it("shows a channel that is not set up but does not let it be chosen", () => {
    const onChange = vi.fn();
    render(<AnnouncementChannelPicker channels={{ available: true, sms: { ready: true, reach: 12 }, whatsapp: { ready: false, reach: null } }} chosen={[]} onChange={onChange} />);
    const [sms, whatsapp] = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(whatsapp.disabled).toBe(true);
    fireEvent.click(sms);
    expect(onChange).toHaveBeenCalledWith(["sms"]);
  });
});
