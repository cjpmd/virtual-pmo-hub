// What a signed-in person sees when this session can't open any of their organisations because of
// a sign-in rule (GL-23 Microsoft, GL-28 two-step, GL-24 sign in again after N hours). The
// database decides (my_access_blocks); this only offers the next step for each reason.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/services/auth";
import type { AccessBlock, AccessBlockReason } from "@/services/access";
import { ProviderButtons } from "./provider-buttons";
import { TwoStepPrompt } from "./two-step";

const names = (blocks: AccessBlock[]) =>
  new Intl.ListFormat("en-GB", { type: "conjunction" }).format(blocks.map((block) => block.name));

export function AccessBlocked({ blocks }: { blocks: AccessBlock[] }) {
  const queryClient = useQueryClient();
  const reload = () =>
    void queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] === "me" && query.queryKey[2] === "memberships",
    });
  const out = useMutation({ mutationFn: () => signOut() });
  const by = (reason: AccessBlockReason) => blocks.filter((block) => block.reason === reason);
  const microsoft = by("microsoft_signin_required");
  const twoStep = by("two_step_required");
  const expired = by("session_expired");
  return (
    <div className="space-y-5">
      {microsoft.length > 0 && (
        <section className="space-y-3">
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{names(microsoft)}</strong>{" "}
            {microsoft.length === 1 ? "requires" : "require"} you to sign in with your Microsoft
            work account. A password sign-in, or a Microsoft account from another organisation,
            can't open {microsoft.length === 1 ? "it" : "them"}.
          </p>
          <ProviderButtons />
          <p className="text-xs text-muted-foreground">
            Already signed in with Microsoft? Your organisation may have removed your access. Ask
            your administrator.
          </p>
        </section>
      )}
      {twoStep.length > 0 && (
        <section className="space-y-3">
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{names(twoStep)}</strong>{" "}
            {twoStep.length === 1 ? "requires" : "require"} a code from an authenticator app when
            you sign in with a password.
          </p>
          <TwoStepPrompt onDone={reload} />
        </section>
      )}
      {expired.length > 0 && (
        <section className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Your sign-in has expired for{" "}
            <strong className="text-foreground">{names(expired)}</strong>, which{" "}
            {expired.length === 1 ? "asks" : "ask"} everyone to sign in again after a set time.
          </p>
          <Button onClick={() => out.mutate()} disabled={out.isPending}>
            Sign in again
          </Button>
        </section>
      )}
      {expired.length === 0 && (
        <Button variant="ghost" onClick={() => out.mutate()} disabled={out.isPending}>
          <LogOut />
          Sign out
        </Button>
      )}
    </div>
  );
}
