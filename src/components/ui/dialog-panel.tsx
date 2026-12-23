// The keyboard behaviour of a dialog for the hand-built side panels: focus moves in when it
// opens and back when it closes, Escape closes it, and Tab stays inside while it is modal.
// The panel keeps its own markup and overlay; render it only while it is open.
import { useEffect, useRef, type HTMLAttributes, type KeyboardEvent } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const FIELD =
  'input:not([disabled]):not([readonly]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]):not([readonly])';

/** Open panels, newest last: Escape closes only the top one. */
const openPanels: symbol[] = [];

export interface DialogPanelProps extends HTMLAttributes<HTMLElement> {
  onClose: () => void;
  as?: "aside" | "div";
  /** False for a panel without an overlay: the page behind stays usable, so Tab can leave it. */
  modal?: boolean;
  /** Start in the first field (forms). Otherwise the panel itself takes focus. */
  focusField?: boolean;
}

export function DialogPanel({
  onClose,
  as: Element = "aside",
  modal = true,
  focusField = false,
  onKeyDown,
  ...props
}: DialogPanelProps) {
  const panel = useRef<HTMLElement | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const id = Symbol("dialog-panel");
    openPanels.push(id);
    const before = document.activeElement;
    const node = panel.current;
    if (node && !node.contains(before)) {
      const target = focusField ? node.querySelector<HTMLElement>(FIELD) : null;
      (target ?? node).focus({ preventScroll: true });
    }
    const onEscape = (event: globalThis.KeyboardEvent) => {
      // A menu, select or dialog opened on top handles its own Escape and prevents the default.
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (openPanels.at(-1) !== id) return;
      event.preventDefault();
      close.current();
    };
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("keydown", onEscape);
      openPanels.splice(openPanels.indexOf(id), 1);
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
    // Only on open and close.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const keepTabInside = (event: KeyboardEvent<HTMLElement>) => {
    onKeyDown?.(event);
    const node = panel.current;
    if (!modal || event.key !== "Tab" || event.defaultPrevented || !node) return;
    // Portalled children (selects, date pickers) bubble here but manage their own focus.
    if (!node.contains(event.target as Node)) return;
    const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (item) => item.getClientRects().length > 0,
    );
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) return event.preventDefault();
    const active = document.activeElement;
    if (event.shiftKey ? active === first || active === node : active === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  return (
    <Element
      // One ref for either element.
      ref={panel as never}
      role="dialog"
      tabIndex={-1}
      {...(modal ? { "aria-modal": true } : {})}
      onKeyDown={keepTabInside}
      {...props}
      style={{ outline: "none", ...props.style }}
    />
  );
}
