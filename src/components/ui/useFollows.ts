"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addFollow, fetchFollows, findFollow, removeFollow, type FollowRow, type FollowType } from "@/lib/engagement-api";

/** The signed-in person's follows from /me/follows. Needs a QueryProvider above it. `toggle` follows or unfollows.
 * The change shows at once (the list is updated before the server answers) and is put back if the server refuses, so a tap never waits for the network. */
export function useFollows(signedIn: boolean) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["follows"], queryFn: fetchFollows, enabled: signedIn });
  const toggle = useMutation({
    mutationFn: async ({ type, target }: { type: FollowType; target: string }) => {
      const hit = findFollow(list.data, type, target);
      if (hit) { await removeFollow(hit.id); return false; }
      await addFollow(type, target);
      return true;
    },
    onMutate: async ({ type, target }: { type: FollowType; target: string }) => {
      await qc.cancelQueries({ queryKey: ["follows"] });
      const before = qc.getQueryData<FollowRow[]>(["follows"]);
      const hit = findFollow(before, type, target);
      const next = hit ? (before ?? []).filter((f) => f.id !== hit.id) : [...(before ?? []), { id: `pending:${type}:${target}`, type, target, created_at: new Date().toISOString() } satisfies FollowRow];
      qc.setQueryData<FollowRow[]>(["follows"], next);
      return { before };
    },
    onError: (_e, _v, ctx) => { if (ctx) qc.setQueryData(["follows"], ctx.before); },
    onSettled: () => void qc.invalidateQueries({ queryKey: ["follows"] }),
  });
  return { follows: list.data, loading: list.isPending && signedIn, isFollowing: (type: FollowType, target: string) => !!findFollow(list.data, type, target), toggle };
}
