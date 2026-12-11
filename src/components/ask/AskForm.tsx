"use client";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import EmergencyGuidance from "@/components/EmergencyGuidance";
import QueryProvider from "@/components/QueryProvider";
import { ApiError } from "@/lib/api-client";
import { askBody, askQuestion, type Asked } from "@/lib/ask-api";
import { newId } from "@/lib/offline-queue";
import PublicNotice from "@/components/PublicNotice";
import Button, { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { FieldError } from "@/components/ui/Field";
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
      <div className="jk-card flex flex-wrap items-center justify-between gap-3 p-5">
        <p>{t.askNeedsSignIn}</p>
        <Link href={`/login?need=1&next=${encodeURIComponent("/ask")}`} className={cx(buttonClass(), "!rounded-full")}>{t.signIn}</Link>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validateAsk({ kind, topic, subject, message });
    setErrs(v);
    if (Object.keys(v).length) return;
    send.mutate();
  }

  const step = (on: boolean) => cx("rounded-full px-4 py-1.5 text-sm font-semibold", on ? "jk-seg-on bg-civic text-white" : "jk-sand text-muted");
  return (
    <form onSubmit={submit} noValidate className="jk-card space-y-4 p-4 sm:p-6">
      <ol aria-label={t.aqSteps} className="flex flex-wrap items-center gap-2 border-b border-line/30 pb-4">
        <li className={step(!kind)} aria-current={!kind ? "step" : undefined}>{t.aqStep1}</li>
        <li aria-hidden className="text-muted">→</li>
        <li className={step(!!kind)} aria-current={kind ? "step" : undefined}>{t.aqStep2}</li>
      </ol>
      {about && (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-civic/30 bg-civic/5 p-3 text-sm">
          <span>{fillNum(t.qaBanner, { what: aboutLabel || (about.kind === "project" ? t.qaProject : about.kind === "event" ? t.qaEvent : t.qaBudget) }, lang)}</span>
          <button type="button" onClick={() => setAbout(null)} className="min-h-11 text-civic underline">{t.qaClear}</button>
        </p>
      )}
      <KindCards value={kind} onChange={setKind} error={errs.kind ? t.askErrKind : undefined}
        options={[{ value: "private", label: t.askKindPrivate, hint: t.askPrivateNote }, { value: "public", label: t.askKindPublic, hint: t.askPublicWarn }]} />
      <div className="grid items-start gap-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
        <Select label={t.askTopic} placeholder={t.askChoose} value={topic} error={errs.topic ? t.askErrTopic : undefined} onChange={(e) => setTopic(e.target.value)} options={TOPICS.map((k) => ({ value: k, label: topicLabel(k) }))} />
        <Input label={t.askSubject} maxLength={120} value={subject} error={errs.subject ? t.askErrSubject : undefined} onChange={(e) => setSubject(e.target.value)} />
      </div>
      {voiceFirst && <SpeakBar onText={(add) => setMessage((m) => add(m).slice(0, 2000))} />}
      <Textarea label={t.askMessage} rows={5} maxLength={2000} value={message} error={errs.message ? t.askErrMessage : undefined} onChange={(e) => setMessage(e.target.value)} />
      {!voiceFirst && <SpeakBar onText={(add) => setMessage((m) => add(m).slice(0, 2000))} />}
      {kind === "public" && <PublicNotice kind="question" />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted">
          <p>{t.askGuidance}</p>
          <p>{t.askRateNote}</p>
        </div>
        <Button type="submit" size="lg" loading={send.isPending} className="w-full shrink-0 !rounded-full sm:w-auto sm:px-8">{t.askSend}</Button>
      </div>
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

const KIND_ICON: Record<AskKind, string> = {
  private: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z",
  public: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.4 3.8 5.4 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.4-3.8-9S9.5 5.4 12 3z",
};

/** Private or public, as two large cards. Native radios underneath, so arrow keys work. */
function KindCards({ value, onChange, options, error }: { value: AskKind | ""; onChange: (v: AskKind) => void; options: { value: AskKind; label: string; hint: string }[]; error?: string }) {
  const t = useT();
  const id = useId();
  return (
    <fieldset role="radiogroup" aria-labelledby={`${id}-legend`} aria-describedby={error ? `${id}-error` : undefined} aria-invalid={error ? true : undefined} className="min-w-0 border-0 p-0">
      <legend id={`${id}-legend`} className="mb-2 p-0 font-medium">{t.askKind}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className={cx(
            "relative flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-civic",
            value === o.value ? "jk-mint border-civic" : error ? "jk-sand border-danger" : "jk-sand border-transparent",
          )}>
            <input type="radio" name="ask-kind" value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="peer absolute inset-0 size-full cursor-pointer opacity-0" />
            <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={KIND_ICON[o.value]} /></svg>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{o.label}</span>
              <span className="mt-1 block text-sm">{o.hint}</span>
            </span>
            <span aria-hidden className={cx("mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-current", value === o.value && "bg-civic text-white")}>
              {value === o.value && <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
            </span>
          </label>
        ))}
      </div>
      {error && <FieldError id={`${id}-error`} prefix={t.uiError}>{error}</FieldError>}
    </fieldset>
  );
}
