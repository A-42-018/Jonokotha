"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import type { Area } from "@/lib/constituency";
import MyAreaCard from "@/components/me/MyAreaCard";
import DataRights, { ExportMyData } from "@/components/me/DataRights";
import PersonalizationPanel from "@/components/me/PersonalizationPanel";
import PushSettings from "@/components/me/PushSettings";
import ThemePanel, { ReadAloudCard } from "@/components/me/ThemePanel";
import { ContrastSwitch, EasyModes, LanguageChoice, NumeralsChoice, TextSizeChoice } from "@/components/me/DeviceChoices";
import ChannelsPanel from "@/components/channels/ChannelsPanel";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import { FLAGS } from "@/lib/flags-more";
import NoticeTypePrefs from "@/components/me/NoticeTypePrefs";
import Dialog from "@/components/ui/Dialog";
import SwitchRow from "@/components/ui/SwitchRow";
import { useToast } from "@/components/ui/Toast";
import { useLocalValue } from "@/components/ui/useLocalValue";
import { useT } from "@/components/ui/useT";
import { clearDeviceData, NOTIF_PREFS, NOTIF_PREFS_KEY } from "@/lib/settings";

const link = "inline-flex min-h-11 items-center text-civic underline";

function Group({ icon, title, children }: { icon: HelpIconName; title: string; children: ReactNode }) {
  return (
    <Card as="section" title={<span className="flex items-center gap-2"><HelpIcon name={icon} />{title}</span>}>
      <div className="mt-3 space-y-4">{children}</div>
    </Card>
  );
}

/** Settings: four everyday groups first (language and area, display, notifications, privacy), then the rest. */
export default function SettingsPanel({ area, email, role, statusUrl = null, govNoticeLabel, sample }: { area?: Area; email: string | null; role: string | null; statusUrl?: string | null; govNoticeLabel?: string; sample?: string }) {
  const t = useT();
  const toast = useToast();
  const [prefs, setPrefs] = useLocalValue(NOTIF_PREFS_KEY, NOTIF_PREFS);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="space-y-4">
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Group icon="globe" title={t.seLangArea}>
          <LanguageChoice />
          <NumeralsChoice />
          <MyAreaCard current={area} />
        </Group>

        <Group icon="sun" title={t.seTextTheme}>
          <TextSizeChoice />
          <ThemePanel />
          <ContrastSwitch />
          <p className="text-sm text-muted">{t.tuA11yNote}</p>
        </Group>

        <Group icon="bell" title={t.seNotifEasy}>
          {email ? <NoticeTypePrefs signedIn bare govNoticeLabel={govNoticeLabel} /> : (
            <fieldset className="min-w-0 border-0 p-0">
              <legend className="sr-only">{t.stNotif}</legend>
              <SwitchRow label={t.stNotifStatus} checked={prefs.status} onChange={(e) => setPrefs({ ...prefs, status: e.target.checked })} />
              <SwitchRow label={t.stNotifReply} checked={prefs.reply} onChange={(e) => setPrefs({ ...prefs, reply: e.target.checked })} />
              <SwitchRow label={t.stNotifArea} checked={prefs.area} onChange={(e) => setPrefs({ ...prefs, area: e.target.checked })} />
              <p className="mt-1 text-sm text-muted">{t.stNotifLocal}</p>
            </fieldset>
          )}
          <div className="border-t border-line/40 pt-3"><EasyModes /></div>
        </Group>

        <Group icon="shield" title={t.sePrivacy}>
          {email ? (
            <>
              <p className="break-all font-medium">{t.stAccount}: {email}{role ? ` · ${role}` : ""}</p>
              <ExportMyData />
            </>
          ) : sample ? (
            <p className="font-medium">{sample}</p>
          ) : (
            <div><p className="text-muted">{t.stSignedOut} {t.dtSignIn}</p><Link href="/login" className={link}>{t.signIn}</Link></div>
          )}
          <div className="space-y-2 border-t border-line/40 pt-3">
            <p className="text-sm text-muted">{t.stDataBody}</p>
            <button type="button" onClick={() => setConfirm(true)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-danger/40 bg-danger/10 px-4 font-semibold text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger">
              <HelpIcon name="trash" />
              {t.stClear}
            </button>
          </div>
          <ul className="flex flex-wrap gap-x-5">
            <li><Link href="/privacy" className={link}>{t.hpPrivacyLink}</Link></li>
            <li><Link href="/terms" className={link}>{t.lgToTerms}</Link></li>
            <li><Link href="/accessibility" className={link}>{t.seA11yLink}</Link></li>
            <li><Link href="/help" className={link}>{t.hpTitle}</Link></li>
            <li><Link href="/challenge" className={link}>{t.lgToChallenge}</Link></li>
            {statusUrl && <li><a href={statusUrl} target="_blank" rel="noopener noreferrer" className={link}>{t.stStatusLink}</a></li>}
          </ul>
          {!statusUrl && <p className="text-sm text-muted">{t.stStatusNone}</p>}
        </Group>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PersonalizationPanel signedIn={!!email} />
        <PushSettings signedIn={!!email} />
        {FLAGS.channels && <ChannelsPanel signedIn={!!email} />}
        <ReadAloudCard />
        {!!email && <DataRights signedIn />}
      </div>

      <Dialog open={confirm} onClose={() => setConfirm(false)} title={t.stClearTitle} description={t.stClearBody}
        actions={<><Button variant="ghost" onClick={() => setConfirm(false)}>{t.stClearNo}</Button><Button variant="danger" onClick={() => { clearDeviceData(); setConfirm(false); toast("success", t.stCleared); }}>{t.stClearYes}</Button></>} />
    </div>
  );
}
