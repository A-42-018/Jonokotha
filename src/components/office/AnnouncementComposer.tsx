"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { HelpIcon } from "@/components/help/HelpParts";
import AnnouncementChannelPicker from "@/components/office/AnnouncementChannelPicker";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fmtDate } from "@/lib/format";
import { newId } from "@/lib/offline-queue";
import { FLAGS } from "@/lib/flags-more";
import { fetchAnnouncementChannels, fetchAnnouncements, publishAnnouncement, withdrawAnnouncement, type ExtraChannel } from "@/lib/office-api";

export default function AnnouncementComposer({ constituency }: { constituency: string }) {
  return <QueryProvider><ComposerInner constituency={constituency} /></QueryProvider>;
}

/** Public announcement composer: preview, then confirm, then it is public at once. Withdraw takes it down. */
function ComposerInner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const key = useRef(newId());
  const list = useQuery({ queryKey: ["announcements", constituency], queryFn: () => fetchAnnouncements(constituency) });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errs, setErrs] = useState<{ title?: string; body?: string }>({});
  const [dlg, setDlg] = useState(false);
  const [also, setAlso] = useState<ExtraChannel[]>([]);
  const channels = useQuery({ queryKey: ["announcement-channels", constituency], queryFn: () => fetchAnnouncementChannels(constituency), enabled: FLAGS.channels, retry: false });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["announcements", constituency] });
  const fail = (e: unknown) => toast("error", e instanceof ApiError && e.status === 403 ? t.ofToastForbidden : t.ofToastFail);
  const publish = useMutation({
    mutationFn: () => publishAnnouncement(constituency, title, body, key.current, also),
    onSuccess: () => { toast("success", t.anPublished); setTitle(""); setBody(""); setAlso([]); setDlg(false); key.current = newId(); refresh(); },
    onError: (e) => { setDlg(false); fail(e); },
  });
  const withdraw = useMutation({ mutationFn: withdrawAnnouncement, onSuccess: () => { toast("info", t.anWithdrawn); refresh(); }, onError: fail });

  function ask(e: React.FormEvent) {
    e.preventDefault();
    const x = { title: title.trim().length < 5 ? t.anErrTitle : undefined, body: body.trim().length < 20 ? t.anErrBody : undefined };
    setErrs(x);
    if (!x.title && !x.body) setDlg(true);
  }
  const items = list.data ?? [];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form onSubmit={ask} noValidate className="jk-card space-y-3 p-4 sm:p-5">
        <Input label={t.anFieldTitle} maxLength={120} value={title} error={errs.title} onChange={(e) => setTitle(e.target.value)} />
        <Textarea label={t.anFieldBody} rows={7} maxLength={2000} value={body} error={errs.body} onChange={(e) => setBody(e.target.value)} />
        <p className="jk-amber-soft jk-solid flex items-start gap-2 rounded-xl px-3 py-2 text-sm"><HelpIcon name="shield" className="mt-0.5 size-4 shrink-0" />{t.b7AnPrivacy}</p>
        {channels.data?.available && <AnnouncementChannelPicker channels={channels.data} chosen={also} onChange={setAlso} />}
        <Button type="submit" className="w-full sm:w-auto">{t.anPublish}</Button>
      </form>
      <div className="space-y-4">
      <section aria-labelledby="an-preview" className="jk-mint space-y-2 rounded-2xl p-4">
        <h2 id="an-preview" className="flex items-center gap-2 font-semibold"><HelpIcon name="globe" className="size-5" />{t.anPreview}</h2>
        {title || body ? (
          <div className="jk-card space-y-1 p-3"><p className="break-words font-semibold">{title}</p><p className="whitespace-pre-wrap break-words">{body}</p></div>
        ) : <p className="text-sm">{t.b7AnPreviewEmpty}</p>}
      </section>
      <section aria-labelledby="an-list" className="space-y-2">
        <h2 id="an-list" className="font-semibold">{t.b7AnPublished}</h2>
        {list.isPending && <p role="status" className="text-sm text-muted">{t.exLoading}</p>}
        {list.isError && <p role="alert" className="text-sm">{t.ofToastFail}</p>}
        {list.isSuccess && items.length === 0 && <p className="text-muted">{t.anEmpty}</p>}
        <ul className="space-y-2">
          {items.map((a) => (
            <li key={a.ref}>
              <Card className="space-y-1">
                <p className="break-words font-semibold">{a.title}</p>
                <p className="whitespace-pre-wrap break-words">{a.body}</p>
                <p className="text-xs text-muted">{fmtDate(a.published_at, lang)}</p>
                <Button variant="ghost" loading={withdraw.isPending && withdraw.variables === a.ref} onClick={() => withdraw.mutate(a.ref)}>{t.anWithdraw}</Button>
              </Card>
            </li>
          ))}
        </ul>
      </section>
      </div>
      <Dialog open={dlg} onClose={() => setDlg(false)} title={t.anConfirmTitle} description={t.anConfirmBody}
        actions={<><Button variant="ghost" onClick={() => setDlg(false)}>{t.cpCancel}</Button><Button loading={publish.isPending} onClick={() => publish.mutate()}>{t.anPublish}</Button></>} />
    </div>
  );
}
