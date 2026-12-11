"use client";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";

/** The reason a step was refused, in plain words, chosen from the server's stable code. */
export function useStepFail() {
  const t = useT();
  const toast = useToast();
  return (e: unknown) => {
    const why = e instanceof ApiError ? e.fieldErrors._ : "";
    toast("error", why === "self_approval" || why === "self_publish_not_allowed" ? t.gpbFailOwn : why === "mfa_required" ? t.gpbFailMfa : why === "no_permission" ? t.gpbFailPerm : t.gpbFail);
  };
}
