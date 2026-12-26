/** GL-35: beside a request from someone who picked this organisation in the NHS directory. */
export function NhsRequestNote() {
  return (
    <p className="mt-1 text-xs text-health-warn-foreground">
      They chose your organisation from the NHS list. An NHS email address doesn't show where
      someone works, so check you know them before you approve.
    </p>
  );
}
