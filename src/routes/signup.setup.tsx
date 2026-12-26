import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate, redirect, useNavigate } from "@tanstack/react-router";
import { Check, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { CentredCard, Splash } from "@/components/auth/auth-gate";
import { useSession } from "@/components/auth/session-provider";
import { selfSignup } from "@/lib/features";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  createOrganisation,
  isGuestUser,
  listMemberships,
  setLastOrganisation,
} from "@/services/auth";
import { qk } from "@/services/query-keys";
import { seedSampleData } from "@/services/sample-data";
import { acceptTerms } from "@/services/terms";
import { errorMessage } from "@/services/service-error";
import { cn } from "@/lib/utils";
import { looksLikeNhsEmail } from "@/lib/nhs-search";
import { orgFromDomain } from "@/lib/org-name";
import { JoinOrganisation } from "@/components/auth/join-organisation";
import { NhsSignup } from "@/components/auth/nhs-signup";
import { useMyNhsRequests } from "@/hooks/use-nhs-requests";
import { findJoinableOrganisations } from "@/services/members";
import { defaultLifecyclePhases } from "@/data/lifecycle";
import { financialYearStartFor, sectors, type Sector } from "@/data/sectors";
import { applySectorPack } from "@/services/modules";
import { setRegisterRiskMatrix } from "@/services/register-matrix";

export const Route = createFileRoute("/signup/setup")({
  // Creating an organisation can be switched off with VITE_SELF_SIGNUP=false (lib/features.ts).
  beforeLoad: () => {
    if (!selfSignup) throw redirect({ to: "/request-access", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Set up your organisation — ORMO PMO" },
      {
        name: "description",
        content:
          "Name your organisation and choose your sector, region, currency and financial year.",
      },
      { property: "og:title", content: "Set up your organisation — ORMO PMO" },
      { property: "og:description", content: "A short setup with sensible defaults." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SetupPage,
});

// The default lifecycle seeded by private.seed_org_defaults, which copies data/lifecycle.ts.
const defaultPhaseNames = defaultLifecyclePhases
  .map((phase) => phase.name.replace(/^Phase \d+ - /, "").toLowerCase())
  .join(", ");
const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function SetupPage() {
  const session = useSession();
  if (session.status === "loading") return <Splash label="Checking your session…" />;
  if (session.status === "signed_out")
    return <Navigate to="/login" search={{ next: "/signup/setup" }} replace />;
  // Demo guests create an account first (the database refuses them an organisation).
  if (isGuestUser(session.user)) return <Navigate to="/signup" replace />;
  return <Setup userId={session.session.user.id} email={session.session.user.email ?? ""} />;
}

function Setup({ userId, email }: { userId: string; email: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // GL-32: organisations the person may ask to join (their email domain or Microsoft account).
  const joinable = useQuery({
    queryKey: qk.joinable(userId),
    queryFn: findJoinableOrganisations,
    // While a request waits, look again every 30 seconds so an approval opens the organisation.
    refetchInterval: (query) =>
      query.state.data?.some((org) => org.requestStatus === "pending") ? 30_000 : false,
  });
  // GL-35: a request to an NHS organisation picked from the directory.
  const nhsRequests = useMyNhsRequests(userId);
  const waiting =
    !!joinable.data?.some((org) => org.requestStatus === "pending") || !!nhsRequests.data?.length;
  // Own key: qk.memberships holds the organisation provider's { profile, organisations } shape.
  const memberships = useQuery({
    queryKey: [...qk.memberships(userId), "signup"],
    queryFn: () => listMemberships(userId),
    refetchInterval: waiting ? 30_000 : false,
  });
  // GL-32: "Set up a separate organisation" chosen on the join screen.
  const [separate, setSeparate] = useState(false);
  const domain = email.split("@")[1] ?? "";
  const [step, setStep] = useState(0);
  const [another, setAnother] = useState(false);
  // An NHS address says nothing about which organisation (nhs.net is everyone's).
  const nhsEmail = looksLikeNhsEmail(email);
  const [suggestedName] = useState(() => (nhsEmail ? "" : orgFromDomain(domain)));
  const [name, setName] = useState(suggestedName);
  const [region, setRegion] = useState<"uk" | "eu">("uk");
  const [currency, setCurrency] = useState<"GBP" | "EUR">("GBP");
  const [sector, setSector] = useState<Sector | null>(nhsEmail ? "public_sector" : null);
  // NHS-0: "NHS" is the public-sector defaults plus the NHS pack, applied after creation.
  const [nhsPack, setNhsPack] = useState(nhsEmail);
  // GL-35: finding their NHS organisation. Null until they choose: a waiting request opens it.
  const [findingNhs, setFindingNhs] = useState<boolean | null>(null);
  const [nhsCreated, setNhsCreated] = useState(false);
  const [packResult, setPackResult] = useState<string | null>(null);
  const [fyStart, setFyStart] = useState(nhsEmail ? 4 : 8);
  // GL-9: off by default. The organisation is created first; sample data is added after it.
  const [withSample, setWithSample] = useState(false);
  const [sampleResult, setSampleResult] = useState<"added" | string | null>(null);
  // GL-7: the admin accepts the Terms and DPA for the organisation they create (email and
  // Microsoft sign-ups alike), recorded in terms_acceptances.
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  // The financial year follows the sector (August, April, January); it can still be changed.
  const chooseSector = (value: Sector, nhs = false) => {
    setSector(value);
    setNhsPack(nhs);
    setFyStart(financialYearStartFor(value));
  };
  const create = useMutation({
    meta: { silent: true },
    mutationFn: async () => {
      const id = await createOrganisation({
        name,
        sector: sector ?? "general",
        region,
        currency,
        financialYearStartMonth: fyStart,
      });
      // Open the new organisation next time. Best effort: the organisation already exists, and
      // the app falls back to the user's first membership if this doesn't stick.
      await setLastOrganisation(userId, id).catch(() => undefined);
      // Best effort too: if this fails, the sign-in check asks again before the app opens.
      await acceptTerms(id, "organisation_setup").catch(() => undefined);
      if (nhsPack) {
        // A failure here doesn't undo the organisation: the admin can apply it in Settings › Modules.
        await applySectorPack(id, "nhs").catch((error: unknown) =>
          setPackResult(errorMessage(error)),
        );
        // NHS-1 part 4: a new NHS organisation scores its register on the NHS 5×5 from the start
        // (no risks exist yet). Best effort: an admin can choose it in Settings › Risk.
        await setRegisterRiskMatrix(id, "nhs_5x5").catch(() => undefined);
      }
      if (withSample) {
        // A failure here doesn't undo the organisation: the admin can add it from Settings.
        try {
          await seedSampleData(id);
          setSampleResult("added");
        } catch (error) {
          setSampleResult(errorMessage(error));
        }
      }
      return id;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: qk.memberships(userId) });
      setStep(4);
    },
  });
  const steps = ["Sector", "Organisation", "Region and money", "Lifecycle", "Get started"];
  const sel = "h-9 w-full rounded-md border bg-background px-2 text-sm";

  if (memberships.isPending || joinable.isPending || nhsRequests.isPending)
    return <Splash label="Checking your organisations…" />;
  // Demo viewers count as having no organisation of their own yet.
  const existing = (memberships.data ?? []).filter((item) => !item.isDemo);
  if (existing.length && step < 4 && !another)
    return (
      <CentredCard title="You're already in an organisation">
        <p className="text-sm text-muted-foreground">
          You're a member of {existing.map((item) => item.name).join(", ")}. You can carry on there,
          or set up a separate organisation.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/portfolio">Go to your organisation</Link>
          </Button>
          <Button variant="ghost" onClick={() => setAnother(true)}>
            Set up another
          </Button>
        </div>
      </CentredCard>
    );

  // GL-35: NHS people pick their organisation from the directory, then join it or set it up.
  if (step < 4 && (findingNhs ?? !!nhsRequests.data?.length))
    return (
      <div className="grid min-h-screen place-items-center bg-muted/40 p-4 sm:p-6">
        <div className="w-full min-w-0 max-w-2xl rounded-xl border border-border/70 bg-card p-5 shadow-sm sm:p-8">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-primary">
            Find your NHS organisation
          </p>
          <NhsSignup
            userId={userId}
            email={email}
            requests={nhsRequests.data ?? []}
            onCreated={(created) => {
              setName(created);
              setNhsCreated(true);
              setStep(4);
              void queryClient.invalidateQueries({ queryKey: qk.memberships(userId) });
            }}
            onNotListed={() => {
              chooseSector("public_sector", true);
              setFindingNhs(false);
              setStep(1);
            }}
            onBack={() => {
              setFindingNhs(false);
              setStep(0);
            }}
            onCheckAccess={() => {
              void memberships.refetch();
              void nhsRequests.refetch();
            }}
          />
          <p className="mt-6 break-all text-xs text-muted-foreground">Signed in as {email}.</p>
        </div>
      </div>
    );

  // GL-32: their organisation is already here: join a team, start one, or (on request) set up a
  // separate organisation through the wizard below.
  if (!separate && step === 0 && joinable.data?.length)
    return (
      <div className="grid min-h-screen place-items-center bg-muted/40 p-6">
        <div className="w-full max-w-2xl rounded-xl border border-border/70 bg-card p-8 shadow-sm">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-primary">
            Join your organisation
          </p>
          <JoinOrganisation
            userId={userId}
            organisations={joinable.data}
            onSeparate={() => setSeparate(true)}
            onCheckAccess={() => {
              void memberships.refetch();
              void joinable.refetch();
            }}
          />
          <p className="mt-6 text-xs text-muted-foreground">Signed in as {email}.</p>
        </div>
      </div>
    );

  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 p-6">
      <div className="w-full max-w-2xl rounded-xl border border-border/70 bg-card p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          Set up your organisation{!nhsCreated && " · about 2 minutes"}
        </p>
        <ol className={cn("mt-4 flex flex-wrap gap-2 text-xs", nhsCreated && "hidden")}>
          {steps.map((label, i) => (
            <li
              key={label}
              className={cn(
                "flex items-center gap-1 rounded-full border px-3 py-1",
                i === step
                  ? "border-primary bg-primary/10 text-primary"
                  : i < step
                    ? "text-health-good-foreground"
                    : "text-muted-foreground",
              )}
            >
              {i < step && <Check className="size-3" />}
              {label}
            </li>
          ))}
        </ol>

        <div className="mt-6 min-h-56 space-y-4">
          {step === 0 && (
            <>
              <h1 className="text-2xl font-semibold">Your sector</h1>
              <p className="text-sm text-muted-foreground">
                Sets the starting lists, benefit categories, forums and financial year. You can edit
                all of them later in Settings.
              </p>
              <div role="radiogroup" aria-label="Sector" className="grid gap-3 sm:grid-cols-2">
                {sectors.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={sector === item.value && !nhsPack}
                    onClick={() => chooseSector(item.value)}
                    className={cn(
                      "rounded-lg border p-4 text-left hover:bg-muted/50",
                      sector === item.value && !nhsPack && "border-primary bg-primary/10",
                    )}
                  >
                    <p className="font-semibold">{item.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={nhsPack}
                  onClick={() => chooseSector("public_sector", true)}
                  className={cn(
                    "rounded-lg border p-4 text-left hover:bg-muted/50",
                    nhsPack && "border-primary bg-primary/10",
                  )}
                >
                  <p className="font-semibold">NHS</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Trusts, ICBs and ICSs: NHS wording (CIP, QIA / EqIA, BAF), governance roles and
                    financial year from April. Modules can be switched off later.
                  </p>
                </button>
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <h1 className="text-2xl font-semibold">Name your organisation</h1>
              <p className="text-sm text-muted-foreground">
                {suggestedName && "Suggested from your email address. "}Colleagues see this name
                when you invite them.
              </p>
              <label className="block text-sm">
                Organisation name
                <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <p className="text-xs text-muted-foreground">
                Signed in as {email}. You'll be the organisation's admin, with a 14-day free trial
                (no card needed). Invited by a colleague? Ask them to add you instead, or{" "}
                <Link to="/auth/demo" className="text-primary hover:underline">
                  view the demo
                </Link>
                .
              </p>
            </>
          )}
          {step === 2 && (
            <>
              <h1 className="text-2xl font-semibold">Region and money</h1>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-sm">
                  Data stored in
                  <select
                    className={cn(sel, "mt-1")}
                    value={region}
                    onChange={(e) => setRegion(e.target.value as "uk" | "eu")}
                  >
                    <option value="uk">UK</option>
                    <option value="eu">EU</option>
                  </select>
                </label>
                <label className="text-sm">
                  Currency
                  <select
                    className={cn(sel, "mt-1")}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as "GBP" | "EUR")}
                  >
                    <option value="GBP">GBP (£)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </label>
                <label className="text-sm">
                  Financial year starts
                  <select
                    className={cn(sel, "mt-1")}
                    value={fyStart}
                    onChange={(e) => setFyStart(Number(e.target.value))}
                  >
                    {months.map((m, i) => (
                      <option key={m} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h1 className="text-2xl font-semibold">Your lifecycle</h1>
              <p className="text-sm text-muted-foreground">
                New organisations start with a {defaultLifecyclePhases.length}-phase lifecycle:{" "}
                {defaultPhaseNames}. Rename phases, change gate criteria or add your own in Settings
                → Lifecycle.
              </p>
              <label className="flex items-start justify-between gap-4 rounded-lg border p-4">
                <span>
                  <span className="block text-sm font-semibold">Start with sample data</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    A sample portfolio, programme and five projects with tasks, milestones, a risk,
                    an issue, a decision, a benefit and status reports, marked "Sample". Remove it
                    any time in Settings › Data.
                  </span>
                </span>
                <Switch
                  checked={withSample}
                  onCheckedChange={setWithSample}
                  aria-label="Start with sample data"
                />
              </label>
              <label className="flex items-start gap-3 text-sm">
                <Checkbox
                  className="mt-0.5"
                  checked={acceptedTerms}
                  onCheckedChange={(value) => setAcceptedTerms(value === true)}
                  aria-label="Accept the terms for the organisation"
                />
                <span>
                  I accept the{" "}
                  <a
                    href="/terms"
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline"
                  >
                    Terms of service
                  </a>{" "}
                  and the{" "}
                  <a
                    href="/dpa"
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline"
                  >
                    Data Processing Agreement
                  </a>{" "}
                  on behalf of {name.trim() || "the organisation"}.
                </span>
              </label>
              {create.isError && (
                <p
                  role="alert"
                  className="rounded-md border border-health-bad/40 bg-health-bad/10 p-3 text-sm"
                >
                  {errorMessage(create.error)}
                </p>
              )}
            </>
          )}
          {step === 4 && (
            <>
              <h1 className="text-2xl font-semibold">{name} is ready</h1>
              <p className="text-sm text-muted-foreground">
                {sampleResult === "added"
                  ? "Your organisation has a sample portfolio to explore. Remove it in Settings › Data when you're ready."
                  : "Your organisation is empty: add a portfolio, programmes and projects."}
              </p>
              {nhsCreated && (
                <p className="rounded-md border bg-muted/40 p-3 text-sm">
                  We check the first person from each NHS organisation. You don't need to wait: you
                  can start work now.
                </p>
              )}
              {sampleResult && sampleResult !== "added" && (
                <p
                  role="alert"
                  className="rounded-md border border-health-warn/40 bg-health-warn/10 p-3 text-sm"
                >
                  The sample data couldn't be added ({sampleResult}). An admin can add it later in
                  Settings › Data.
                </p>
              )}
              {packResult && (
                <p
                  role="alert"
                  className="rounded-md border border-health-warn/40 bg-health-warn/10 p-3 text-sm"
                >
                  The NHS pack couldn't be applied ({packResult}). An admin can apply it in Settings
                  › Modules.
                </p>
              )}
              <div className="grid gap-3">
                <button
                  onClick={() => navigate({ to: "/portfolio" })}
                  className="rounded-lg border p-5 text-left hover:bg-muted/50"
                >
                  <p className="font-semibold">Go to your portfolio</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Start adding programmes and projects.
                  </p>
                </button>
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-between">
          <Button
            variant="ghost"
            // GL-32: from step 0, Back returns to the join screen when there's an organisation to join.
            disabled={
              (step === 0 && !(separate && joinable.data?.length)) || step === 4 || create.isPending
            }
            onClick={() => {
              if (step === 0) return setSeparate(false);
              // GL-35: back from "My organisation isn't listed" returns to the search.
              if (step === 1 && nhsPack) setFindingNhs(true);
              setStep((s) => s - 1);
            }}
          >
            Back
          </Button>
          {step < 3 && (
            <Button
              disabled={step === 0 ? !sector : !name.trim()}
              onClick={() => {
                if (step === 0 && nhsPack) return setFindingNhs(true);
                setStep((s) => s + 1);
              }}
            >
              Continue
            </Button>
          )}
          {step === 3 && (
            <Button
              disabled={create.isPending || !name.trim() || !sector || !acceptedTerms}
              onClick={() => create.mutate()}
            >
              {create.isPending && <LoaderCircle className="animate-spin" />}Create organisation
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
