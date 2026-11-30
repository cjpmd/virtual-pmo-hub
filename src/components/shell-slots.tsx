import { useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ShellSlotsContext } from "@/components/shell-slots-context";

/** Content for the top band under the header. Sits on the page background, so it follows the user's theme. */
export function TopBand({ children }: { children: ReactNode }) {
  const { band } = useContext(ShellSlotsContext);
  return band ? createPortal(children, band) : null;
}

/** Content for the sticky status bar at the bottom of the page. */
export function StatusBarSlot({ children }: { children: ReactNode }) {
  const { status } = useContext(ShellSlotsContext);
  return status ? createPortal(children, status) : null;
}
