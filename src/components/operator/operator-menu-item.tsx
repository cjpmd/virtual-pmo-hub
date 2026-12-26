import { useNavigate } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useOperatorAccess } from "@/hooks/use-nhs-operator";

/** In the account menu, for ORMO's operators only. Asks when the menu first opens, not on every page. */
export function OperatorMenuItem() {
  const access = useOperatorAccess().data;
  const navigate = useNavigate();
  if (!access || access === "none") return null;
  return (
    <DropdownMenuItem onSelect={() => navigate({ to: "/operator" })}>
      <ShieldCheck />
      NHS claims
    </DropdownMenuItem>
  );
}
