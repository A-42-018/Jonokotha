"use client";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";

/** One toast for a failed write, chosen from the status and the rule the server named. Never shows the server's own text. */
export function useNcaFail() {
  const t = useT();
  const toast = useToast();
  return (e: unknown) => {
    const d = e instanceof ApiError ? `${e.code} ${Object.entries(e.fieldErrors).flat().join(" ")}` : "";
    const msg = !(e instanceof ApiError) ? t.ncaFail
      : /source_domain/.test(d) ? t.ncaDomain
      : /duplicate_memo/.test(d) ? t.ncaMemoDup
      : /body_not_verified/.test(d) ? t.ncaBodyNotVerified
      : e.status === 403 ? t.ncaDenied
      : e.code === "validation_failed" ? t.ncaFixFields
      : t.ncaFail;
    toast("error", msg);
  };
}

/** For a confirm dialog's onConfirm: the failure was already shown by `onError`, so the rejected promise must not surface as an unhandled error. */
export const settled = (p: Promise<unknown>) => p.then(() => undefined, () => undefined);
