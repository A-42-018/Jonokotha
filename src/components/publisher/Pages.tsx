"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import Composer from "./Composer";
import Membership from "./Membership";

export function NewNotice() {
  const router = useRouter();
  return <Membership>{(m) => <Composer memberships={m} onSaved={(ref) => router.push(`/publish/${ref}`)} />}</Membership>;
}

/** The public figures of the person's own offices (suppressed small numbers), on the office's public page. */
export function OfficeFigures() {
  const t = useT();
  const lang = useLang();
  return (
    <Membership>{(list) => (
      <div className="space-y-2">
        <p>{t.gpbStatsNote}</p>
        <ul>{list.map((m) => (
          <li key={m.member_id}><Link href={`/gov/${m.body.slug}?tab=stats`} className="inline-flex min-h-11 items-center text-civic underline">{fillNum(t.gpbStatsOpen, { name: lang === "bn" ? m.body.name_bn : m.body.name_en }, lang)}</Link></li>
        ))}</ul>
      </div>
    )}</Membership>
  );
}

export function MyRoles() {
  const t = useT();
  const lang = useLang();
  return (
    <Membership all>{(list) => (
      <div className="space-y-2">
        <ul className="divide-y divide-line">{list.map((m) => {
          const role = (["editor", "approver", "viewer"] as const).find((r) => r === m.gov_role);
          return (
            <li key={m.member_id} className="py-2">
              <p className="font-medium">{lang === "bn" ? m.body.name_bn : m.body.name_en}</p>
              <p className="text-sm text-muted">{t.gpbRole} {role ? t[`gpbRole_${role}`] : m.gov_role} · {t[`gpbMember_${m.status}`]}</p>
            </li>
          );
        })}</ul>
        <p className="text-sm text-muted">{t.gpbTeamNote}</p>
      </div>
    )}</Membership>
  );
}
