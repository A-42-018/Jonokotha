"use client";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";

/** One toast for a failed write, chosen from the status and the rule the server named. Never shows the server's own text. */
export function useGovFail() {
  const t = useT();
  const toast = useToast();
  return (e: unknown) => {
    const d = e instanceof ApiError ? `${e.code} ${e.fieldErrors._ ?? ""}` : "";
    const msg = !(e instanceof ApiError) ? t.gvaFail
      : /self_verification/.test(d) ? t.gvaSelfVerify
      : /self_review/.test(d) ? t.gvaSelfReview
      : /current_holder_exists/.test(d) ? t.gvaOneAtATime
      : /body_not_verified/.test(d) ? t.gvaBodyNotVerified
      : e.status === 403 ? t.gvaDenied
      : t.gvaFail;
    toast("error", msg);
  };
}

export const today = () => new Date().toISOString().slice(0, 10);

/** For a confirm dialog's onConfirm: the failure was already shown as a toast by `onError`, so the rejected promise must not also surface as an unhandled error. */
export const settled = (p: Promise<unknown>) => p.then(() => undefined, () => undefined);
