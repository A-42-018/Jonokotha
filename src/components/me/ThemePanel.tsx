"use client";
import { useSyncExternalStore } from "react";
import { HelpIcon } from "@/components/help/HelpParts";
import Card from "@/components/ui/Card";
import Segmented from "@/components/ui/Segmented";
import { useTheme } from "@/components/ui/useTheme";
import { useT } from "@/components/ui/useT";
import { FLAGS } from "@/lib/flags-more";
import { cleanTheme } from "@/lib/theme";
import ReadAloud from "@/components/ui/ReadAloud";

const subscribe = (cb: () => void) => { const o = new MutationObserver(cb); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => o.disconnect(); };

/** Settings: page colours (dark mode, F7.10). Shows only when its flag is on. */
export default function ThemePanel() {
  const t = useT();
  const [theme, setTheme] = useTheme();
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === "dark", () => false);
  if (!FLAGS.darkMode) return null;
  return (
    <div className="space-y-2">
      <Segmented legend={t.thLegend} value={theme} onChange={(v) => setTheme(cleanTheme(v))}
        options={[
          { value: "system", label: t.seThemeSystem, icon: <HelpIcon name="phone" className="size-4" /> },
          { value: "light", label: t.thLight, icon: <HelpIcon name="sun" className="size-4" /> },
          { value: "dark", label: t.thDark, icon: <HelpIcon name="moon" className="size-4" /> },
        ]} />
      <p className="text-sm text-muted" role="status">{t.thNow.replace("{mode}", dark ? t.thNowDark : t.thNowLight)}</p>
    </div>
  );
}

/** Settings: a note about the Listen button (F7.9). Shows only when its flag is on. */
export function ReadAloudCard() {
  const t = useT();
  if (!FLAGS.readAloud) return null;
  return (
    <Card as="section" title={t.raSettingsTitle}>
      <p className="mb-2">{t.raSettingsBody}</p>
      <p className="mb-2 text-sm text-muted">{t.raPrivacy}</p>
      <ReadAloud text={t.raSettingsBody} what={t.raSettingsTitle} />
    </Card>
  );
}
