"use client";
import Link from "next/link";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import { useFollows } from "@/components/ui/useFollows";
import { useT } from "@/components/ui/useT";

/** Follow the issuing office, or this kind of notice (types gov_body and notice_kind of /me/follows). */
export default function FollowButtons(props: { signedIn: boolean; body?: string; kind?: string; next: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ signedIn, body, kind, next }: { signedIn: boolean; body?: string; kind?: string; next: string }) {
  const t = useT();
  const f = useFollows(signedIn);
  if (!signedIn) {
    return <Link href={`/login?need=1&next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center text-civic underline">{t.ntcFollowSignIn}</Link>;
  }
  const items = [
    ...(body ? [{ type: "gov_body" as const, target: body, off: t.ntcFollowBody, on: t.ntcFollowingBody }] : []),
    ...(kind ? [{ type: "notice_kind" as const, target: kind, off: t.ntcFollowKind, on: t.ntcFollowingKind }] : []),
  ];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {items.map((i) => {
          const on = f.isFollowing(i.type, i.target);
          return (
            <Button key={i.type} variant={on ? "primary" : "secondary"} aria-pressed={on} disabled={f.loading || f.toggle.isPending} onClick={() => f.toggle.mutate({ type: i.type, target: i.target })}>
              {on ? i.on : i.off}
            </Button>
          );
        })}
      </div>
      {f.toggle.isError && <p role="alert" className="text-sm text-danger">{t.ntcFollowFail}</p>}
    </div>
  );
}
