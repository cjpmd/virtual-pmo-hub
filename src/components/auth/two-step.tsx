// Two-step verification (GL-28): set up an authenticator app, or enter a code from one. Used after
// a password sign-in by people who set one up (AuthGate, reset password), by the prompt when an
// organisation requires two-step (AccessBlocked) and by Settings › Account. Both finish by raising the session to aal2 (services/mfa.ts verifyTotp).
import { useMutation, useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  isTotpCode,
  listTotpFactors,
  startTotpEnrolment,
  twoStepFactorsKey,
  verifyTotp,
  type Enrolment,
} from "@/services/mfa";
import { errorMessage } from "@/services/service-error";

function CodeForm({
  label,
  submitLabel,
  onSubmit,
  pending,
  error,
}: {
  label: string;
  submitLabel: string;
  onSubmit: (code: string) => void;
  pending: boolean;
  error: unknown;
}) {
  const [code, setCode] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isTotpCode(code)) onSubmit(code.replace(/\s/g, ""));
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="two-step-code">{label}</Label>
        <Input
          id="two-step-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="123456"
          autoFocus
          className="max-w-40 text-lg tracking-[0.3em]"
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(error)}
        </p>
      ) : null}
      <Button type="submit" disabled={!isTotpCode(code) || pending}>
        {pending && <LoaderCircle className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

/** Set up a new authenticator app: scan, then confirm with one code. */
export function TwoStepEnrol({ onDone }: { onDone: () => void }) {
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const start = useMutation({
    meta: { silent: true },
    mutationFn: startTotpEnrolment,
    onSuccess: setEnrolment,
  });
  const verify = useMutation({
    meta: { silent: true },
    mutationFn: (code: string) => verifyTotp(enrolment!.factorId, code),
    onSuccess: onDone,
  });
  if (!enrolment)
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          You'll need an authenticator app on your phone, such as Microsoft Authenticator, Google
          Authenticator or 1Password.
        </p>
        {start.error ? (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(start.error)}
          </p>
        ) : null}
        <Button onClick={() => start.mutate()} disabled={start.isPending}>
          {start.isPending && <LoaderCircle className="animate-spin" />}
          Set up an authenticator app
        </Button>
      </div>
    );
  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>In your authenticator app, add an account and scan this code.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <img
        src={enrolment.qrCode}
        alt="QR code for your authenticator app"
        width={176}
        height={176}
        className="rounded-md border bg-white p-2"
      />
      <p className="text-xs text-muted-foreground">
        Can't scan it? Type this key into the app instead:{" "}
        <code className="break-all rounded bg-muted px-1 py-0.5 text-foreground">
          {enrolment.secret}
        </code>
      </p>
      <CodeForm
        label="Code from your app"
        submitLabel="Turn on two-step verification"
        onSubmit={(code) => verify.mutate(code)}
        pending={verify.isPending}
        error={verify.error}
      />
    </div>
  );
}

/** Enter a code from an app already set up, to raise this session to two-step. */
export function TwoStepCode({ factorId, onDone }: { factorId: string; onDone: () => void }) {
  const verify = useMutation({
    meta: { silent: true },
    mutationFn: (code: string) => verifyTotp(factorId, code),
    onSuccess: onDone,
  });
  return (
    <CodeForm
      label="Code from your authenticator app"
      submitLabel="Continue"
      onSubmit={(code) => verify.mutate(code)}
      pending={verify.isPending}
      error={verify.error}
    />
  );
}

/** Code entry when an app is set up, else set-up. */
export function TwoStepPrompt({ onDone = () => undefined }: { onDone?: () => void }) {
  const factors = useQuery({ queryKey: twoStepFactorsKey, queryFn: listTotpFactors });
  if (factors.isPending)
    return <p className="text-sm text-muted-foreground">Checking your account…</p>;
  if (factors.isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {errorMessage(factors.error)}
      </p>
    );
  const verified = factors.data.find((factor) => factor.verified);
  return verified ? (
    <TwoStepCode factorId={verified.id} onDone={onDone} />
  ) : (
    <TwoStepEnrol onDone={onDone} />
  );
}
