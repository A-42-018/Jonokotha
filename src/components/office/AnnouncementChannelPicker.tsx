"use client";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtNum } from "@/lib/format";
import type { AnnouncementChannels, ExtraChannel } from "@/lib/office-api";

/** BM-6: the extra ways an announcement can go out. A channel with no provider account is shown, but cannot be chosen. */
export default function AnnouncementChannelPicker({ channels, chosen, onChange }: {
  channels: Extract<AnnouncementChannels, { available: true }>; chosen: ExtraChannel[]; onChange: (next: ExtraChannel[]) => void;
}) {
  const t = useT();
  const lang = useLang();
  return (
    <fieldset className="space-y-1">
      <legend className="font-semibold">{t.anAlso}</legend>
      {(["sms", "whatsapp"] as const).map((key) => {
        const { ready, reach } = channels[key];
        const label = key === "sms" ? t.anSms : t.anWhatsapp;
        const note = !ready ? t.anNotReady : reach === null ? t.anReachFew : t.anReach.replace("{n}", fmtNum(reach, lang));
        return (
          <label key={key} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-5 shrink-0 accent-civic" disabled={!ready} checked={chosen.includes(key)}
              onChange={(e) => onChange(e.target.checked ? [...chosen, key] : chosen.filter((c) => c !== key))} />
            <span><span className="block">{label}</span><span className="block text-sm text-muted">{note}</span></span>
          </label>
        );
      })}
      <p className="text-sm text-muted">{t.anAlsoNote}</p>
    </fieldset>
  );
}
