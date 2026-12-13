"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { fillNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import {
  DRAFT_KEY, FIELDS, LEGACY_DRAFT_KEY, STEP_FIELDS, hasPersonalNumber, reportSchema,
  type ReportData, type ReportField, type ReportValues,
} from "@/lib/report";
import { CATEGORIES, type Category } from "@/lib/categories";
import CategoryPicker from "./report/CategoryPicker";
import EvidenceStep, { type Photo } from "./report/EvidenceStep";
import PublicNotice from "@/components/PublicNotice";
import PrivacyWarning from "./report/PrivacyWarning";
import ReportSuccess from "./ReportSuccess";
import ReportQueued from "./offline/ReportQueued";
import { readQueue, writeQueue } from "./offline/queue-store";
import { enqueue, newId, sendReport } from "@/lib/offline-queue";
import { uploadPhotosTracked } from "@/lib/report-api";
import type { CheckedVideo } from "@/lib/video-client";
import { AFFECTED, DURATIONS, REPORT_DESC_MAX, affectedLabel, durationLabel, isAffected, isDuration, withExtras } from "@/lib/report-extras";
import QueryProvider from "./QueryProvider";
import Badge from "./ui/Badge";
import AiSuggestionNote from "./ui/AiSuggestionNote";
import PaperScan from "./report/PaperScan";
import TryExample from "./report/TryExample";
import FailureNote from "./ui/FailureNote";
import { reviewState, sortReviewRows, type ReviewState, type ReviewWhy } from "@/lib/review-list";
import { failureKind, type FailureKind } from "@/lib/failure";
import Button from "./ui/Button";
import Card from "./ui/Card";
import { fill } from "./ui/cx";
import Dialog from "./ui/Dialog";
import Input from "./ui/Input";
import Select from "./ui/Select";
import Stepper from "./ui/Stepper";
import Textarea from "./ui/Textarea";
import { appendTranscript } from "@/lib/speech";
import { usePersonalModes } from "@/components/ui/usePersonalization";
import { useSpeech } from "./report/useSpeech";
import LocationPicker from "./report/LocationPicker";
import HelpChecklist from "./report/HelpChecklist";
import SimilarNearby, { REPORT_LOGIN } from "./report/SimilarNearby";
import ExpectationCard from "./report/ExpectationCard";
import type { Pin } from "@/lib/places";
import EmergencyGuidance from "@/components/EmergencyGuidance";
import { country } from "@/lib/country";
import type { Emergency } from "@/lib/types";
import { useToast } from "./ui/Toast";
import { useT } from "./ui/useT";
import { useKeyboardInset } from "./ui/useKeyboardInset";
import { demoOnBrowser } from "@/lib/demo-mode";
import { demoDraft } from "@/lib/demo/intake";
import { CHOOSE_AREA } from "@/lib/constituency";

export { hasPersonalNumber };

type Basis = "" | "likely" | "check" | "rules";
type Saved = { quick?: string; values?: Partial<ReportValues>; ai?: ReportField[]; basis?: Basis; edited?: ReportField[]; step?: number; pin?: Pin; duration?: string; who?: string };

const LAST = 4;
const isCategory = (v: unknown): v is Category => typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);

function readSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw) as Saved;
    // Drafts saved by the one-page form (v1) are carried over once.
    const old = localStorage.getItem(LEGACY_DRAFT_KEY);
    if (old) {
      const d = JSON.parse(old) as { text?: string; draft?: Partial<ReportValues> | null; edited?: ReportField[] };
      return { quick: d.text ?? "", values: d.draft ?? {}, ai: d.draft ? [...FIELDS] : [], edited: d.edited ?? [], step: d.draft ? 4 : 0 };
    }
  } catch { /* storage unavailable or corrupt: start empty */ }
  return null;
}

/** `signedIn` false: the person can fill in the whole draft and is asked to sign in only when they send (the draft stays on the phone). */
const MicIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
  </svg>
);

/** `aside`: shown at the end of the title row (the report page passes the emergency pill). */
type FormProps = { lang: Lang; constituencyId: string; initialCategory?: Category; signedIn?: boolean; aside?: React.ReactNode; /** false: no area was picked yet, so `constituencyId` is only the sample area and nothing may be sent. */ areaChosen?: boolean; areaName?: string };

export default function ReportForm(props: FormProps & { t?: Dict }) {
  // The strings come from the page provider, not from a prop: a Dict prop from a server page would send the whole dictionary a second time (about 300 KB) in the page data.
  const fromPage = useT(props.lang);
  return <QueryProvider><ReportFormInner {...props} t={props.t ?? fromPage} /></QueryProvider>;
}

function ReportFormInner({ t, lang, constituencyId, initialCategory, signedIn = true, aside, areaChosen = true, areaName }: FormProps & { t: Dict }) {
  const toast = useToast();
  const schema = useMemo(() => reportSchema(t), [t]);
  const { register, control, setValue, reset, trigger, handleSubmit, getValues, getFieldState, formState: { errors } } = useForm<ReportValues, unknown, ReportData>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { title: "", description: "", area: "" },
  });
  const values = useWatch({ control });

  const [step, setStep] = useState(0);
  const [quick, setQuick] = useState("");
  const [ai, setAi] = useState<ReportField[]>([]);
  /** What the draft was based on and how sure it is; empty when the server did not say (demo mode). */
  const [basis, setBasis] = useState<Basis>("");
  const [edited, setEdited] = useState<ReportField[]>([]);
  const [pin, setPin] = useState<Pin>();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [video, setVideo] = useState<CheckedVideo | null>(null);
  const [videoConsent, setVideoConsent] = useState(false);
  /** The video goes after the success screen is already showing (NT-V2): its progress and result are shown there. */
  const [videoJob, setVideoJob] = useState<{ state: "sending" | "sent" | "queued" | "failed"; pct: number | null; message?: string } | null>(null);
  const [sentRef, setSentRef] = useState("");
  const [queued, setQueued] = useState(false);
  const [restored, setRestored] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [busy, setBusy] = useState<"" | "draft">("");
  const [failedPhotos, setFailedPhotos] = useState<Photo[]>([]);
  const [upload, setUpload] = useState<{ n: number; total: number } | null>(null);
  const [duration, setDuration] = useState("");
  const [who, setWho] = useState("");
  const [emergency, setEmergency] = useState<Emergency>();
  const [emergencySeen, setEmergencySeen] = useState(false);
  // The server said "sign in" at send time (session ended): the draft is kept and a sign-in link is shown.
  const [sessionEnded, setSessionEnded] = useState(false);
  // One Idempotency-Key per report: a second tap or a retry after a lost answer is replayed, not duplicated.
  const reportKey = useRef(newId());
  const [quickDone, setQuickDone] = useState(false);
  /** The sample text from "Try an example" while the box still holds it exactly: nothing is saved and nothing can be sent. */
  const [sample, setSample] = useState<string | null>(null);
  /** A draft or send that failed, shown in plain words with one next step (f-failstates). */
  const [failure, setFailure] = useState<{ where: "draft" | "send"; kind: FailureKind } | null>(null);
  const sampleActive = sample !== null && quick === sample;
  const [draftNeedsSignIn, setDraftNeedsSignIn] = useState(false);
  const speech = useSpeech(country().speechLocale[lang], (text) => setQuick((q) => appendTranscript(q, text)));
  const [modes] = usePersonalModes();
  const micButton = speech.listening
    ? <Button variant="danger" size={modes.voiceFirst ? "lg" : undefined} full={modes.voiceFirst} icon={<span aria-hidden>⏹</span>} onClick={speech.stop}>{t.vStop}</Button>
    : <Button variant={modes.voiceFirst ? "primary" : "secondary"} size={modes.voiceFirst ? "lg" : undefined} full={modes.voiceFirst} icon={<MicIcon />} className={modes.voiceFirst ? undefined : "jk-speak border-line! text-foreground! jk-lift"} onClick={speech.start}>{t.speak}</Button>;
  const loaded = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const stepMounted = useRef(false);
  const photosRef = useRef<Photo[]>([]);
  const inset = useKeyboardInset();

  // Fetch the code that keeps a video on the phone while there is still signal: after the connection drops its file could not be loaded, and the video could not be kept.
  useEffect(() => { if (video) void import("@/lib/video-send").catch(() => undefined); }, [video]);
  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  // Recover an interrupted draft once on mount, then autosave every change.
  useEffect(() => {
    const id = setTimeout(() => {
      const d = readSaved();
      if (d) {
        const v = d.values ?? {};
        const any = !!(d.quick || v.title || v.description || v.area || v.category);
        if (any) {
          reset({ title: v.title ?? "", description: v.description ?? "", area: v.area ?? "", ...(isCategory(v.category) ? { category: v.category } : {}) });
          setQuick(d.quick ?? "");
          setAi(d.ai ?? []);
          setBasis(d.basis ?? "");
          setEdited(d.edited ?? []);
          setPin(d.pin);
          setDuration(isDuration(d.duration) ? d.duration : "");
          setWho(isAffected(d.who) ? d.who : "");
          setStep(Math.min(Math.max(d.step ?? 0, 0), LAST));
          setRestored(true);
          loaded.current = true;
          return;
        }
      }
      // No draft to recover: a type chosen on the home page tiles is preselected (a saved draft always wins).
      if (initialCategory) setValue("category", initialCategory, { shouldDirty: true });
      loaded.current = true;
    }, 0);
    return () => clearTimeout(id);
  }, [reset, setValue, initialCategory]);

  useEffect(() => {
    if (!loaded.current || sentRef || queued || sampleActive) return;
    try {
      const empty = !quick && !values.title && !values.description && !values.area && !values.category;
      if (empty) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify({ quick, values, ai, basis, edited, step, pin, duration, who } satisfies Saved));
    } catch { /* ignore */ }
  }, [quick, values, ai, basis, edited, step, pin, duration, who, sentRef, queued, sampleActive]);

  // Move focus to the new step's heading (not on first load).
  useEffect(() => {
    if (!stepMounted.current) { stepMounted.current = true; return; }
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const touched = (name: ReportField) => setEdited((e) => (ai.includes(name) && !e.includes(name) ? [...e, name] : e));

  function field(name: ReportField) {
    const r = register(name);
    return {
      ...r,
      onChange: async (e: Parameters<typeof r.onChange>[0]) => {
        touched(name);
        const out = await r.onChange(e);
        // An error shown by "Next" clears as soon as the text becomes valid, without waiting for blur.
        if (errors[name]) void trigger(name);
        return out;
      },
    };
  }

  function badge(name: ReportField) {
    if (!ai.includes(name)) return null;
    return edited.includes(name)
      ? <Badge tone="neutral" icon="✎">{t.editedBadge}</Badge>
      : <Badge tone="warning" icon="✨">{basis === "rules" ? t.aiRulesBadge : t.aiBadge}</Badge>;
  }
  const draftNote = (
    <p className="text-sm text-muted">
      {basis === "rules" ? t.aiRulesNote : <>{t.aiNote}{basis && <> {basis === "likely" ? t.aiSureLikely : t.aiSureCheck}</>}</>}
    </p>
  );
  const withBadge = (name: ReportField, node: React.ReactNode) => (
    <div className="relative">
      {node}
      {ai.includes(name) && <div className="absolute end-0 top-0">{badge(name)}</div>}
    </div>
  );

  function clearDraft() {
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    reset({ title: "", description: "", area: "" });
    setQuick(""); setSample(null); setAi([]); setEdited([]); setPhotos([]); setVideo(null); setVideoConsent(false); setPin(undefined); setDuration(""); setWho(""); setStep(0); setRestored(false); setQuickDone(false); setDraftNeedsSignIn(false);
  }

  async function makeDraft() {
    // The AI draft service needs a signed-in person (it is rate-limited per account). Signed out, say so plainly instead of calling it and failing.
    if (!signedIn && !demoOnBrowser()) { setDraftNeedsSignIn(true); return; }
    setBusy("draft");
    setFailure(null);
    try {
      // Simulated demo mode: draft the form from the words typed, in code, without calling the AI service.
      const res = demoOnBrowser() ? new Response(JSON.stringify({ draft: demoDraft(quick) })) : await fetch("/api/v1/ai/intake", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: quick }) });
      if (res.status === 401) { setDraftNeedsSignIn(true); setBusy(""); return; }
      if (!res.ok) throw Object.assign(new Error("draft failed"), { status: res.status });
      const body = (await res.json()) as { draft?: Partial<ReportValues>; data?: Partial<ReportValues> & { area_hint?: string; source?: string; how_sure?: string } };
      const from = body.data?.source;
      setBasis(!from ? "" : from !== "ai" ? "rules" : body.data?.how_sure === "likely" ? "likely" : "check");
      // /api/v1 wraps the draft in `data` and names the place `area_hint`; the demo mode returns a bare `draft`.
      const draft: Partial<ReportValues> = body.draft ?? { ...body.data, area: body.data?.area ?? body.data?.area_hint };
      for (const f of ["title", "description", "area"] as const) setValue(f, draft[f] ?? "", { shouldDirty: true });
      if (isCategory(draft.category)) setValue("category", draft.category, { shouldDirty: true });
      setAi([...FIELDS]);
      setEdited([]);
      setQuickDone(true);
    } catch (e) {
      setFailure({ where: "draft", kind: failureKind(e) });
    }
    setBusy("");
  }

  async function next() {
    const names = STEP_FIELDS[step];
    if (names.length && !(await trigger(names))) {
      // Bring the first error into view (the category error sits below the tiles).
      setTimeout(() => document.querySelector("[data-field-error]")?.scrollIntoView({ block: "center" }), 0);
      return;
    }
    // Words typed in the first box are not lost when the person goes on by hand.
    if (step === 0 && quick.trim() && !getValues("description")?.trim()) setValue("description", quick.trim().slice(0, REPORT_DESC_MAX), { shouldDirty: true });
    setRestored(false);
    setStep((s) => Math.min(s + 1, LAST));
  }

  // After the AI draft, a person who is happy with it can go straight to the review step (up to three taps fewer). Location and photos stay one tap away there.
  async function toReview() {
    const all = STEP_FIELDS.flat();
    if (!(await trigger(all))) {
      const i = STEP_FIELDS.findIndex((names) => names.some((n) => !!getFieldState(n).error));
      setStep(i >= 0 ? i : 0);
      return;
    }
    setRestored(false);
    setStep(LAST);
  }

  async function sendVideoAfter(ref: string, v: CheckedVideo, id: string) {
    setVideoJob({ state: "sending", pct: null });
    try {
      // The upload code is loaded only now. The file is kept on the phone while it goes, so a closed page or a cut connection carries on later (NT-V2).
      const m = await import("@/lib/video-send");
      const out = await m.sendVideoNow(ref, v, id, m.browserEnv(), { keepFirst: true, onProgress: (a, b) => setVideoJob({ state: "sending", pct: b > 0 ? Math.round((a / b) * 100) : null }) });
      if (out.kind === "sent") setVideoJob({ state: "sent", pct: 100 });
      else if (out.kind === "queued") setVideoJob({ state: "queued", pct: null });
      else if (out.kind === "not_saved") setVideoJob({ state: "failed", pct: null, message: t.vpNotSaved });
      else setVideoJob({ state: "failed", pct: null, message: out.reason === "daily_limit" ? t.vpDailyLimit : out.reason === "off" ? t.vdOff : t.vdFailed });
    } catch { setVideoJob({ state: "failed", pct: null, message: t.vdFailed }); }
  }

  // networkMode "always": offline, TanStack Query would pause the mutation and never reach the branch below that keeps the report on the phone.
  const send = useMutation({
    networkMode: "always",
    mutationFn: async (data: ReportData) => {
      const body = {
        ...data, description: withExtras(data.description, { duration, who }, t), constituencyId,
        ...(pin ? { lat: pin.lat, lng: pin.lng, locationSource: "map" } : {}),
      };
      const item = { id: reportKey.current, body };
      const result = navigator.onLine === false ? ({ kind: "network" } as const) : await sendReport(item);
      return { result, item };
    },
    onSuccess: async ({ result, item }) => {
      if (result.kind === "sent") {
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
        setUpload(photos.length ? { n: 0, total: photos.length } : null);
        setFailedPhotos(await uploadPhotosTracked(result.ref, photos, undefined, (n, total) => setUpload({ n, total })));
        setUpload(null);
        setEmergency(result.emergency);
        setSentRef(result.ref);
        // Video goes after the report and the photos, and only with the consent tick. It continues on the success screen; a failure never undoes the report.
        if (video && videoConsent) void sendVideoAfter(result.ref, video, item.id);
      } else if (result.kind === "network" || result.kind === "server") {
        // No signal or the server is busy: keep the report on the phone; QueueSync sends it with the same key later.
        // A chosen video stays on the phone too (in IndexedDB; it is too big for the report queue) and goes after the report.
        let held: { seconds: number; bytes: number } | undefined;
        if (video && videoConsent) {
          try {
            const m = await import("@/lib/video-send");
            const saved = await m.holdVideoForReport(item.id, video, m.browserEnv());
            if (saved === "saved") { held = { seconds: video.seconds, bytes: video.file.size }; toast("info", t.vpSavedWithReport); } else toast("error", t.vpVideoNotSaved);
          } catch { toast("error", t.vpVideoNotSaved); }
        }
        writeQueue(enqueue(readQueue(), item.body, new Date(), item.id, held));
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
        setQueued(true);
      } else {
        // A session that ended has its own card below (with the sign-in link); any other refusal is shown as a plain failure.
        if (result.kind === "unauth") setSessionEnded(true);
        else setFailure({ where: "send", kind: "other" });
      }
    },
    onError: (e) => setFailure({ where: "send", kind: failureKind(e) }),
  });
  const submit = (data: ReportData) => {
    // A sample from "Try an example" is never sent as a report.
    if (sampleActive) { toast("error", t.fpExSendBlocked); setStep(0); return Promise.resolve(); }
    if (video && !videoConsent) { toast("error", t.vdNeedConsent); setStep(3); return Promise.resolve(); }
    if (!areaChosen) { toast("error", t.rpAreaNeeded); setStep(2); return Promise.resolve(); }
    // Draft first, sign in at send: the draft is already saved on the phone, so the sign-in page can return here to step 5.
    if (!signedIn) { window.location.assign(REPORT_LOGIN); return Promise.resolve(); }
    setFailure(null);
    return send.mutateAsync(data).then(() => undefined, () => undefined);
  };
  const submitting = send.isPending;

  // If something invalid slipped through (e.g. a restored draft), go to the first step with an error.
  function jumpToError(errs: Record<string, unknown>) {
    const i = STEP_FIELDS.findIndex((names) => names.some((n) => n in errs));
    if (i >= 0) setStep(i);
  }

  const warn = hasPersonalNumber([quick, values.title, values.description, values.area, ...photos.map((p) => p.caption)].filter(Boolean).join(" "));
  const category = values.category as Category | undefined;
  // The review list: one row per part of the draft, the ones that need the person's check first (src/lib/review-list.ts).
  const personalIn = (x: string) => hasPersonalNumber(x);
  const rowState = (name: ReportField | null, text: string, optional = false) => reviewState({ aiFilled: !!name && ai.includes(name), edited: !!name && edited.includes(name), basis, empty: !text.trim(), optional, personal: personalIn(text) });
  const reviewRows = sortReviewRows([
    { key: "category", label: t.fCategory, step: 0, ...rowState("category", category ?? ""), node: category ? (
      <span className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" decoding="async" src={`/illustrations/home/cat-${category}.webp`} alt="" width={40} height={40} className="size-10" />
        {t.cats[category]}
      </span>
    ) : "—" },
    { key: "title", label: t.fTitle, step: 1, ...rowState("title", getValues("title") ?? ""), node: getValues("title") || "—" },
    { key: "description", label: t.fDescription, step: 1, ...rowState("description", getValues("description") ?? ""), node: <span className="whitespace-pre-wrap break-words">{getValues("description") || "—"}</span> },
    { key: "extra", label: t.rxReviewRow, step: 1, ...rowState(null, `${isDuration(duration) ? duration : ""}${isAffected(who) ? who : ""}`, true), node: isDuration(duration) || isAffected(who) ? [isDuration(duration) ? durationLabel(t, duration) : "", isAffected(who) ? affectedLabel(t, who) : ""].filter(Boolean).join(" · ") : <span className="text-muted">—</span> },
    { key: "area", label: t.fArea, step: 2, ...rowState("area", getValues("area") ?? "", true), node: `${getValues("area") || "—"}${pin ? ` · ${t.lpPinPlaced}` : ""}` },
    ...(areaName ? [{ key: "office", label: t.rpGoesTo, step: 2, ...rowState(null, areaChosen ? areaName : ""), node: areaChosen ? fill(t.rpOfficeOf, { area: areaName }) : <span className="font-medium">{t.rpAreaNeeded}</span> }] : []),
    { key: "evidence", label: t.wizSteps.evidence, step: 3, ...rowState(null, photos.length ? "x" : "", true), node: photos.length === 0 ? <span className="text-muted">{t.evNone}</span> : (
      <div className="space-y-2">
        <ul className="flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <li key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={fillNum(t.evAlt, { n: i + 1 }, lang)} className="size-20 rounded-lg object-cover" />
            </li>
          ))}
        </ul>
      </div>
    ) },
  ]);

  const steps = [t.wizSteps.category, t.wizSteps.describe, t.wizSteps.location, t.wizSteps.evidence, t.wizSteps.review];
  const titles = [t.stCategory, t.stDescribe, t.stLocation, t.stEvidence, t.stReview];

  if (queued) return <>{aside}<ReportQueued t={t} onAnother={() => { setQueued(false); reportKey.current = newId(); clearDraft(); }} /></>;
  // Imminent harm flagged by the server: guidance first, instead of the normal success screen, until the person chooses to go on.
  if (sentRef && emergency && !emergencySeen) {
    return (
      <EmergencyGuidance emergency={emergency} lang={lang} refId={sentRef}>
        <Button full onClick={() => setEmergencySeen(true)}>{t.emContinueReport}</Button>
      </EmergencyGuidance>
    );
  }
  if (sentRef) return <>{aside}{videoJob && <VideoJobNote t={t} lang={lang} job={videoJob} />}<ReportSuccess t={t} lang={lang} refId={sentRef} constituencyId={constituencyId} category={category} failedPhotos={failedPhotos} emergency={emergency} onAnother={() => { setSentRef(""); setVideoJob(null); setFailedPhotos([]); setEmergency(undefined); setEmergencySeen(false); reportKey.current = newId(); clearDraft(); }} /></>;

  const isLast = step === LAST;
  return (
    <form
      noValidate
      aria-label={t.reportCta}
      onSubmit={(e) => { e.preventDefault(); if (isLast) void handleSubmit(submit, jumpToError)(); else void next(); }}
      className="jk-card jk-report -mx-1 space-y-6 px-4 pt-6 sm:mx-0 sm:px-8 sm:pt-8 [&_input]:scroll-mb-32 [&_select]:scroll-mb-32 [&_textarea]:scroll-mb-32"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="jk-h1">{t.reportCta}</h1>
        {aside}
      </div>
      <Stepper steps={steps} current={step} label={t.uiStepperAria} stepOf={fillNum(t.uiStepOf, { current: step + 1, total: steps.length }, lang)} />

      {restored && (
        <div className="jk-restored flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-amber/40 bg-amber/10 px-4 py-1.5 text-sm">
          <p role="status" className="flex items-center gap-2">
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0 text-[#8a5a00]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></svg>
            {t.draftRestored}
          </p>
          <button type="button" onClick={() => setConfirmDiscard(true)} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-2 hover:text-civic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.draftDiscard}</button>
        </div>
      )}

      <h2 ref={heading} tabIndex={-1} className="jk-h2 outline-none">{titles[step]}</h2>

      {step === 0 && (
        <div className="space-y-6">
          <section aria-labelledby="rp-quick" className="jk-quick space-y-3 rounded-2xl border-2 border-dashed border-civic/35 bg-civic/5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="rp-quick" className="text-lg font-semibold">{t.rpQuickTitle}</h3>
              <span className="jk-autofill rounded-full bg-civic/10 px-3 py-1 text-xs font-semibold text-civic">{t.rpAutoFill}</span>
            </div>
            {modes.voiceFirst && <div data-voice-first>{micButton}</div>}
            <Textarea
              label={t.rpQuickTitle}
              labelHidden
              hint={t.rpQuickShort}
              placeholder={t.quickPlaceholder}
              rows={3}
              maxLength={3000}
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
            />
            <TryExample t={t} onPick={(text) => { setQuick(text); setSample(text); }} />
            {sampleActive && (
              <div role="status" className="jk-sample-note flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">
                <p>{t.fpExActive}</p>
                <Button variant="secondary" onClick={() => { setQuick(""); setSample(null); }}>{t.fpExClear}</Button>
              </div>
            )}
            {warn && hasPersonalNumber(quick) && <PrivacyWarning t={t} />}
            <PaperScan note={false} t={t} onSignIn={() => setDraftNeedsSignIn(true)} onText={(text) => setQuick((q) => appendTranscript(q, text).slice(0, 3000))} />
            <div className="flex flex-wrap justify-end gap-3">
              {!modes.voiceFirst && micButton}
              <Button className="jk-cta jk-cta-green" loading={busy === "draft"} disabled={quick.trim().length < 3 || busy !== ""} onClick={() => void makeDraft()}>
                {busy === "draft" ? t.drafting : t.draft}
              </Button>
            </div>
            <p role="status" className="sr-only">{busy === "draft" ? t.drafting : ""}</p>
            {draftNeedsSignIn && (
              <div role="status" className="jk-draft-signin space-y-1 rounded-xl border border-civic/30 bg-white p-3 text-sm">
                <p>{t.rpDraftSignIn}</p>
                <a href={REPORT_LOGIN} className="inline-flex min-h-11 items-center font-semibold text-civic underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.rpDraftSignInGo}</a>
              </div>
            )}
            {speech.listening && (
              <div role="status" aria-live="polite" className="rounded-xl border border-civic/30 bg-white p-3 text-sm">
                <p className="font-medium text-civic"><span aria-hidden>🎤 </span>{t.listening} {t.vLive}</p>
                <p className="mt-1 min-h-6 text-foreground">{speech.interim || t.vLiveEmpty}</p>
              </div>
            )}
            {speech.problem && (
              <p role="alert" className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">
                {speech.problem === "unsupported" ? t.speakUnsupported : speech.problem === "denied" ? t.vDenied : speech.problem === "silence" ? t.vSilence : speech.problem === "network" ? t.vNetwork : t.vOther}
              </p>
            )}
            {/* Phones: the long explanations stay one tap away, so the type pictures are not pushed two screens down. */}
            <details className="text-sm text-muted">
              <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-civic underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.rpAboutHelp}</summary>
              <div className="space-y-2 pb-1">
                <p>{t.quickHint}</p>
                <p className="jk-ai-draft">{t.fpAiDraftNote} <a href="/privacy" className="font-medium text-civic underline">{t.fpAiPrivacyLink}</a></p>
                <p>{t.vHint}</p>
                <p className="jk-ai-voice">{t.fpAiVoiceNote}</p>
                <p>{t.ppNote}</p>
              </div>
            </details>
            {failure?.where === "draft" && <FailureNote t={t} kind={failure.kind} onRetry={() => void makeDraft()} busy={busy === "draft"} signInHref={REPORT_LOGIN} />}
            {quickDone && <p role="status" className="text-sm font-medium text-leaf-strong">✓ {t.quickDone}</p>}
            {quickDone && (
              <div className="space-y-1">
                <Button variant="secondary" onClick={() => void toReview()}>{t.rfToReview}</Button>
                <p className="text-sm text-muted">{t.rfToReviewHint}</p>
              </div>
            )}
            {ai.length > 0 && draftNote}
          </section>
          <div className="flex items-center gap-4 text-sm font-medium uppercase tracking-wide text-muted">
            <span aria-hidden className="h-px flex-1 bg-line" />
            {t.rpOr}
            <span aria-hidden className="h-px flex-1 bg-line" />
          </div>
          <CategoryPicker
            t={t}
            legend={t.rpPickManual}
            value={category}
            badge={badge("category")}
            error={errors.category?.message}
            onChange={(c) => { touched("category"); setValue("category", c, { shouldDirty: true, shouldValidate: true }); }}
          />
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          {withBadge("title", <Input label={t.fTitle} hint={t.fTitleHint} maxLength={130} error={errors.title?.message} {...field("title")} />)}
          {withBadge("description", <Textarea label={t.fDescription} hint={t.fDescHint} rows={7} maxLength={REPORT_DESC_MAX} error={errors.description?.message} {...field("description")} />)}
          {warn && <PrivacyWarning t={t} />}
          <HelpChecklist t={t} category={category} />
          <fieldset className="space-y-3 rounded-xl border border-line p-3">
            <legend className="px-1 text-sm text-muted">{t.rxHint}</legend>
            <Select lang={lang} label={t.rxDuration} optional placeholder={t.rxChoose} value={duration} onChange={(e) => setDuration(e.target.value)} options={DURATIONS.map((v) => ({ value: v, label: durationLabel(t, v) }))} />
            <Select lang={lang} label={t.rxWho} optional placeholder={t.rxChoose} value={who} onChange={(e) => setWho(e.target.value)} options={AFFECTED.map((v) => ({ value: v, label: affectedLabel(t, v) }))} />
            <p className="text-xs text-muted">{t.rxNote}</p>
          </fieldset>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          {areaName && (
            <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${areaChosen ? "border-line/40 bg-white" : "border-amber/60 bg-amber/10"}`}>
              <p>{areaChosen ? <><span className="font-medium">{t.rpGoesTo}:</span> {fill(t.rpOfficeOf, { area: areaName })}</> : <span className="font-medium">{t.rpAreaAsk}</span>}</p>
              <Button variant={areaChosen ? "ghost" : "secondary"} onClick={() => window.dispatchEvent(new Event(CHOOSE_AREA))}>{areaChosen ? t.rpAreaChange : t.rpAreaPick}</Button>
            </div>
          )}
          <LocationPicker pin={pin} onPin={setPin} onArea={(name) => setValue("area", name, { shouldDirty: true, shouldValidate: true })} />
          <SimilarNearby t={t} lang={lang} pin={pin} category={category} signedIn={signedIn} />
          {withBadge("area", <Input label={t.fArea} hint={t.fAreaHint} placeholder={t.fAreaPlaceholder} maxLength={130} autoComplete="street-address" error={errors.area?.message} {...field("area")} />)}
        </div>
      )}

      {step === 3 && <EvidenceStep t={t} lang={lang} photos={photos} onChange={setPhotos} video={video} videoConsent={videoConsent} onVideo={setVideo} onVideoConsent={setVideoConsent} />}

      {step === 4 && (
        <div className="space-y-4">
          <p className="text-muted">{t.reviewHint}</p>
          {warn && <PrivacyWarning t={t} />}
          {ai.length > 0 && <>{draftNote}<AiSuggestionNote t={t} /></>}
          <p className="text-sm text-muted">{t.fpRvLead}</p>
          {reviewRows.map((r) => <ReviewRow key={r.key} t={t} label={r.label} badge={<ReviewPill t={t} state={r.state} />} why={r.why} onEdit={() => setStep(r.step)}>{r.node}</ReviewRow>)}
          {!video && <Button variant="secondary" onClick={() => setStep(3)}>{photos.length === 0 ? t.vpReviewAdd : t.vdAdd}</Button>}
          {video && <ReviewRow t={t} label={t.vdTitle} onEdit={() => setStep(3)}>{fillNum(t.vdChosen, { sec: video.seconds, mb: Math.max(0.1, Math.round(video.file.size / 100_000) / 10) }, lang)}</ReviewRow>}
          <ExpectationCard t={t} lang={lang} constituencyId={constituencyId} category={category} />
          {(!signedIn || sessionEnded) && (
            <Card tone="warning" className="space-y-1 text-sm">
              <p role="status">{sessionEnded && signedIn ? t.rfSessionEnded : t.rfSignInNote}</p>
              {photos.length > 0 && <p>{t.rfSignInPhotos}</p>}
              {signedIn && <a href={REPORT_LOGIN} className="inline-flex min-h-11 items-center font-medium text-civic underline">{t.rfSignInSend}</a>}
            </Card>
          )}
          {failure?.where === "send" && <FailureNote t={t} kind={failure.kind} onRetry={() => void handleSubmit(submit, jumpToError)()} busy={submitting} signInHref={REPORT_LOGIN} />}
          <p className="text-xs text-muted">{t.draftSaved}</p>
        </div>
      )}

      <div
        style={{ bottom: inset, paddingBottom: inset > 0 ? 0 : "env(safe-area-inset-bottom)" }}
        className="jk-report-foot sticky z-30 -mx-4 rounded-b-2xl border-t border-line/70 sm:-mx-8"
      >
        <div className="flex items-center gap-3 px-4 py-3 sm:px-8 sm:py-4">
          {step > 0 && <Button variant="secondary" onClick={() => setStep((s) => s - 1)} disabled={submitting}>{t.wizBack}</Button>}
          {step === 0 && category && (
            <p className="hidden min-w-0 flex-1 truncate text-sm text-muted sm:block">{t.rpSelected} <strong className="font-semibold text-foreground">{t.cats[category]}</strong></p>
          )}
          {isLast ? (
            <Button type="submit" variant="success" size="lg" className="jk-cta jk-cta-green flex-1" loading={submitting} disabled={busy !== "" || submitting}>
              {submitting ? (upload ? fillNum(t.rxUploading, upload, lang) : t.submitting) : signedIn ? t.submit : t.rfSignInSend}
            </Button>
          ) : (
            <Button type="submit" className="jk-cta jk-cta-green ms-auto flex-1 sm:flex-none" disabled={busy === "draft"}>
              {fill(t.rpContinue, { step: steps[step + 1] })}<span aria-hidden>→</span>
            </Button>
          )}
        </div>
      </div>

      <Dialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title={t.discardTitle}
        description={t.discardBody}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>{t.discardNo}</Button>
            <Button variant="danger" onClick={() => { clearDraft(); setConfirmDiscard(false); }}>{t.discardYes}</Button>
          </>
        }
      />
    </form>
  );
}

/** Where the video stands after the success screen is up (NT-V2): sending with a percentage, sent, kept on the phone for later, or failed. */
function VideoJobNote({ t, lang, job }: { t: Dict; lang: Lang; job: { state: "sending" | "sent" | "queued" | "failed"; pct: number | null; message?: string } }) {
  const text = job.state === "sending" ? (job.pct === null ? t.vdUploading : fillNum(t.vpUploadingPct, { pct: job.pct }, lang)) : job.state === "sent" ? t.vpSent : job.state === "queued" ? t.vpQueuedLater : (job.message ?? t.vdFailed);
  return (
    <div role="status" className="mb-3 space-y-2 rounded-xl border border-line/40 bg-white p-3 text-sm">
      <p className={job.state === "failed" ? "text-danger" : undefined}>{text}</p>
      {job.state === "sending" && <progress className="w-full" max={100} value={job.pct ?? undefined} aria-label={text} />}
    </div>
  );
}

/** One pill per review row. Amber when it needs a check, blue for an AI suggestion, grey for edited and for not checked: never green, never "safe". */
function ReviewPill({ t, state }: { t: Dict; state: ReviewState }) {
  if (state === "check") return <Badge tone="warning" icon="!">{t.fpRvCheck}</Badge>;
  if (state === "likely") return <Badge tone="info" icon="✨">{t.fpRvLikely}</Badge>;
  if (state === "edited") return <Badge tone="neutral" icon="✎">{t.fpRvEdited}</Badge>;
  return <Badge tone="neutral" icon="○">{t.fpRvUnchecked}</Badge>;
}

function ReviewRow({ t, label, badge, why, onEdit, children }: { t: Dict; label: string; badge?: React.ReactNode; why?: ReviewWhy; onEdit: () => void; children: React.ReactNode }) {
  return (
    <Card as="section" className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium text-muted">{label}{badge}</h3>
        <Button variant="ghost" onClick={onEdit} aria-label={t.reviewEditFor.replace("{field}", label)}>{t.reviewEdit}</Button>
      </div>
      <div className="text-base">{children}</div>
      {why && <p className="text-sm text-muted">{t[`fpRvWhy_${why}` as "fpRvWhy_empty"]}</p>}
    </Card>
  );
}
