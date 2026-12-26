// GL-36: tells an NHS organisation's admins that its entry closed in a merger, until ORMO moves it.
import { Building2 } from "lucide-react";
import { useNhsMergerNotice } from "@/hooks/use-nhs-operator";
import { supportEmail } from "@/lib/features";

const list = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export function NhsMergerBanner() {
  const notice = useNhsMergerNotice().data;
  if (!notice) return null;
  return (
    <div
      role="status"
      data-banner="nhs_merger"
      className="border-b border-health-warn/40 bg-health-warn/10 px-4 py-2.5 text-sm sm:px-6 lg:px-8"
    >
      <p className="mx-auto flex w-full max-w-[1600px] items-start gap-2 sm:items-center">
        <Building2 className="size-4 shrink-0" />
        <span>
          <strong className="font-semibold">
            {notice.successors.length
              ? `${notice.nhsName} is now part of ${list(notice.successors)}.`
              : `${notice.nhsName} has closed on the NHS register.`}
          </strong>{" "}
          Your work here is unchanged. New colleagues can't find you at sign-up until we move your
          organisation:{" "}
          <a className="underline underline-offset-2" href={`mailto:${supportEmail}`}>
            email {supportEmail}
          </a>
          .
        </span>
      </p>
    </div>
  );
}
