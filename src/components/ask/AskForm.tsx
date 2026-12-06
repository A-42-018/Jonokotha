"use client";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState } from "react";
import EmergencyGuidance from "@/components/EmergencyGuidance";
import QueryProvider from "@/components/QueryProvider";
import { ApiError } from "@/lib/api-client";
import { askBody, askQuestion, type Asked } from "@/lib/ask-api";
import { newId } from "@/lib/offline-queue";
import PublicNotice from "@/components/PublicNotice";
import Button, { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { RadioGroup } from "@/components/ui/Choice";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { usePersonalModes } from "@/components/ui/usePersonalization";
import SpeakBar from "@/components/ui/SpeakBar";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { TOPICS, validateAsk, type AskKind } from "@/lib/ask";
import type { About } from "@/lib/question-about-api";

export default function AskForm(props: { signedIn: boolean; constituency: string; about?: About | null; aboutLabel?: string }) {
  return <QueryProvider><AskInner {...props} /></QueryProvider>;
}

/** Ask Your MP form. Sign-in required. Posts to /api/v1/questions; a public question waits for moderation. */
function AskInner({ signedIn, constituency, about: aboutProp, aboutLabel }: { signedIn: boolean; constituency: string; about?: About | null; aboutLabel?: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [modes] = usePersonalModes();
  const voiceFirst = modes.voiceFirst;
  const [about, setAbout] = useState<About | null>(aboutProp ?? null); // "ask about this": a project or budget line named by the link
  const [sent, setSent] = useState<Asked & { kind: AskKind }>();
  const key = useRef(newId()); // one Idempotency-Key per question: a double tap does not send twice
  const [kind, setKind] = useState<AskKind | "">("");
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [errs, setErrs] = useState<ReturnType<typeof validateAsk>>({});

  const topicLabel = (k: (typeof TOPICS)[number]) => t[`askTopic_${k}` as keyof typeof t] as string;
  const send = useMutation({
    mutationFn: () => askQuestion(constituency, kind as AskKind, subject, askBody(topicLabel(topic as (typeof TOPICS)[number]), message), key.current, about ?? undefined),
    onSuccess: (r) => {
      toast("success", kind === "public" ? t.askSentPublic : t.askSent);
      setSent({ ...r, kind: kind as AskKind });
      setKind(""); setTopic(""); setSubject(""); setMessage(""); setAbout(null);
      key.current = newId();
    },
    onError: (e) => toast("error", about && e instanceof ApiError && e.status === 422 ? t.qaBadAbout : e instanceof ApiError && e.status === 429 ? t.askLimit : e instanceof ApiError && e.status === 401 ? t.askNeedsSignIn : t.askSendFail),
  });

  // Imminent harm flagged by the server: the guidance replaces the form (the question itself is already saved).
  if (sent?.emergency) {
    return (
      <EmergencyGuidance emergency={sent.emergency} lang={lang}>
        <Link href="/ask/inbox" className={buttonClass({ full: true })}>{t.emContinueAsk}</Link>
        <Button full variant="ghost" onClick={() => setSent(undefined)}>{t.emAskAnother}</Button>
      </EmergencyGuidance>
    );
  }

  if (!signedIn) {
    return (
      <Card tone="info">
        <p className="mb-3">{t.askNeedsSignIn}</p>
        <Link href={`/login?need=1&next=${encodeURIComponent("/ask")}`} className={buttonClass()}>{t.signIn}</Link>
      </Card>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validateAsk({ kind, topic, subject, message });
    setErrs(v);
    if (Object.keys(v).length) return;
    send.mutate();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {about && (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-civic/30 bg-civic/5 p-3 text-sm">
          <span>{fillNum(t.qaBanner, { what: aboutLabel || (about.kind === "project" ? t.qaProject : t.qaBudget) }, lang)}</span>
          <button type="button" onClick={() => setAbout(null)} className="min-h-11 text-civic underline">{t.qaClear}</button>
        </p>
      )}
      <RadioGroup legend={t.askKind} name="ask-kind" value={kind} onChange={(v) => setKind(v as AskKind)} error={errs.kind ? t.askErrKind : undefined}
        options={[{ value: "private", label: t.askKindPrivate, hint: t.askPrivateNote }, { value: "public", label: t.askKindPublic, hint: t.askPublicWarn }]} />
      <Select label={t.askTopic} placeholder={t.askChoose} value={topic} error={errs.topic ? t.askErrTopic : undefined} onChange={(e) => setTopic(e.target.value)} options={TOPICS.map((k) => ({ value: k, label: topicLabel(k) }))} />
      <Input label={t.askSubject} maxLength={120} value={subject} error={errs.subject ? t.askErrSubject : undefined} onChange={(e) => setSubject(e.target.value)} />
      {voiceFirst && <SpeakBar onText={(add) => setMessage((m) => add(m).slice(0, 2000))} />}
      <Textarea label={t.askMessage} rows={6} maxLength={2000} value={message} error={errs.message ? t.askErrMessage : undefined} onChange={(e) => setMessage(e.target.value)} />
      {!voiceFirst && <SpeakBar onText={(add) => setMessage((m) => add(m).slice(0, 2000))} />}
      <p className="text-sm text-muted">{t.askGuidance}</p>
      <p className="text-sm text-muted">{t.askRateNote}</p>
      {kind === "public" && <PublicNotice kind="question" />}
      <Button type="submit" size="lg" full loading={send.isPending}>{t.askSend}</Button>
      {sent && (
        <div aria-live="polite" className="space-y-2">
          {sent.emergency && (
            // Fixed guidance from the server, shown as given (never replaced by model text).
            <div role="alert" className="rounded-xl border-2 border-danger bg-white p-4">
              <p className="font-semibold text-danger">{sent.emergency.guidance[lang]}</p>
              <p className="mt-1 text-lg font-semibold">{sent.emergency.numbers.join(" · ")}</p>
            </div>
          )}
          {sent.pii_removed.length > 0 && <p role="status" className="text-sm text-muted">{t.idPiiRemoved}</p>}
          <Link href="/ask/inbox" className="inline-flex min-h-11 items-center text-civic underline">{t.askInbox}</Link>
        </div>
      )}
    </form>
  );
}
