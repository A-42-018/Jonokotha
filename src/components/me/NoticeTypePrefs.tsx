"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import SwitchRow from "@/components/ui/SwitchRow";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { useFeature } from "@/components/ui/useFeature";
import { MUTABLE_R11, MUTABLE_TYPES, toggleMuted, type NoticeType } from "@/lib/notifications-api";
import { fetchPrefs, savePrefs, type Prefs } from "@/lib/push";

/** Settings: which kinds of notification to receive, saved on the account (`muted_types`). Switching one off is the unsubscribe. `bare` leaves out the card, for use inside another one. */
export default function NoticeTypePrefs({ signedIn, bare = false, govNoticeLabel }: { signedIn: boolean; bare?: boolean; govNoticeLabel?: string }) {
  return <QueryProvider><Inner signedIn={signedIn} bare={bare} govNoticeLabel={govNoticeLabel} /></QueryProvider>;
}

function Inner({ signedIn, bare, govNoticeLabel }: { signedIn: boolean; bare: boolean; govNoticeLabel?: string }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const r11 = useFeature("consultations");
  const prefs = useQuery({ queryKey: ["me-prefs-types"], queryFn: fetchPrefs, enabled: signedIn });
  const save = useMutation({
    mutationFn: (muted: string[]) => savePrefs({ muted_types: muted }),
    // Show the choice at once; roll back if the server refuses.
    onMutate: async (muted) => {
      await qc.cancelQueries({ queryKey: ["me-prefs-types"] });
      const before = qc.getQueryData<Prefs>(["me-prefs-types"]);
      if (before) qc.setQueryData<Prefs>(["me-prefs-types"], { ...before, muted_types: muted });
      return { before };
    },
    onError: (_e, _m, ctx) => { if (ctx?.before) qc.setQueryData(["me-prefs-types"], ctx.before); toast("error", t.ntpFail); },
    onSuccess: () => toast("success", t.ntpSaved),
  });

  const box = (children: ReactNode) => bare ? <div>{children}</div> : <Card title={t.ntpTitle}>{children}</Card>;

  if (!signedIn) {
    return box(<><p className="mb-2 text-muted">{t.ntpSignIn}</p><Link href="/login" className="inline-flex min-h-11 items-center text-civic underline">{t.signIn}</Link></>);
  }
  if (prefs.isPending) return box(<p role="status" className="text-muted">{t.pushLoading}</p>);
  if (prefs.isError) {
    return box(<div role="alert" className="space-y-2"><p>{t.pushLoadError}</p><Button variant="secondary" onClick={() => void prefs.refetch()}>{t.pushRetry}</Button></div>);
  }
  const muted = prefs.data.muted_types;
  return box(
    <>
      <p className="mb-2 text-muted">{t.ntpLead}</p>
      <fieldset className="min-w-0 border-0 p-0">
        <legend className="sr-only">{t.ntpTitle}</legend>
        {[...MUTABLE_TYPES, ...(r11 ? MUTABLE_R11 : [])].map((type: NoticeType) => (
          <SwitchRow key={type} label={t[`ntp_${type}` as keyof typeof t] as string} checked={!muted.includes(type)} disabled={save.isPending}
            onChange={(e) => save.mutate(toggleMuted(muted, type, e.target.checked))} />
        ))}
        {govNoticeLabel && (
          <SwitchRow label={govNoticeLabel} checked={!muted.includes("gov_notice")} disabled={save.isPending} onChange={(e) => save.mutate(toggleMuted(muted, "gov_notice", e.target.checked))} />
        )}
      </fieldset>
      <p className="mt-2 text-sm text-muted">{t.ntpNote}</p>
    </>,
  );
}
