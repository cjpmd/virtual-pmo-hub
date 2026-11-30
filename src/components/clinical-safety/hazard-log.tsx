// Clinical safety (NHS-6): the project's hazard log. Hazards rated on the clinical matrix, worst
// first; a hazard opens in a sheet (details, controls, history). Exports: XLSX (conventional column
// order, for suppliers and assurance teams) and PDF (the browser's print to PDF, A4 landscape).
import { FileDown, FileSpreadsheet, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { SampleChip } from "@/components/sample-badge";
import { Button } from "@/components/ui/button";
import {
  HAZARD_LOG_HEADERS,
  HAZARD_STATUS_LABELS,
  hazardLogRows,
  LIVE_HAZARD_STATUSES,
} from "@/data/clinical-safety";
import { useClinicalMatrices } from "@/hooks/use-clinical-safety";
import { useOrgWritable } from "@/hooks/use-org-access";
import { formatDate } from "@/lib/format";
import { buildXlsx, downloadBlob } from "@/lib/xlsx-write";
import { toExportRows, type Hazard, type HazardControl } from "@/services/clinical-safety";
import { errorMessage } from "@/services/service-error";
import { toast } from "sonner";
import { HazardSheet } from "./hazard-sheet";

export function RatingChip({
  rating,
  label,
  colour,
}: {
  rating: number | null;
  label?: string | null | undefined;
  colour?: string | null | undefined;
}) {
  if (rating === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm" title={label ?? undefined}>
      <span
        aria-hidden
        className="inline-block size-2.5 rounded-full"
        style={{ backgroundColor: colour ?? "#6b7280" }}
      />
      <span className="font-medium tabular-nums">{rating}</span>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

const fileStem = (projectName: string) =>
  `Hazard log - ${projectName}`.replace(/[\\/:*?"<>|]+/g, " ").slice(0, 120);

export function HazardLog({
  projectId,
  projectName,
  hazards,
  controls,
  acceptable,
  canEdit,
}: {
  projectId: string;
  projectName: string;
  hazards: Hazard[];
  controls: HazardControl[];
  acceptable: number;
  canEdit: boolean;
}) {
  const writable = useOrgWritable();
  const matrices = useClinicalMatrices();
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<Hazard | "new" | null>(null);
  const [printing, setPrinting] = useState(false);
  const shown = useMemo(
    () =>
      hazards
        .filter((h) => showAll || LIVE_HAZARD_STATUSES.includes(h.status))
        .sort((a, b) => b.currentRating - a.currentRating || a.ref.localeCompare(b.ref)),
    [hazards, showAll],
  );
  const matrixFor = (id: string) =>
    matrices.data?.find((m) => m.id === id) ?? matrices.data?.[0] ?? null;
  const exportMatrix = matrixFor(hazards[0]?.matrixId ?? "");

  const exportXlsx = async () => {
    if (!exportMatrix) return;
    try {
      const rows = hazardLogRows(toExportRows(hazards, controls), exportMatrix);
      downloadBlob(
        `${fileStem(projectName)}.xlsx`,
        await buildXlsx("Hazard log", HAZARD_LOG_HEADERS, rows),
      );
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const exportPdf = () => {
    setPrinting(true);
    // Let the print copy render, print, then remove it.
    window.setTimeout(() => {
      const done = () => {
        setPrinting(false);
        window.removeEventListener("afterprint", done);
      };
      window.addEventListener("afterprint", done);
      window.print();
    }, 50);
  };

  return (
    <section
      aria-labelledby="hazard-log-heading"
      className="rounded-lg border border-border/70 bg-card p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="hazard-log-heading" className="font-display text-lg font-semibold">
            Hazard log
          </h2>
          <p className="text-sm text-muted-foreground">
            {hazards.filter((h) => LIVE_HAZARD_STATUSES.includes(h.status)).length} open or
            mitigated · {hazards.filter((h) => h.overThreshold).length} above the acceptable rating
            ({acceptable}) · rated on{" "}
            {matrixFor(hazards[0]?.matrixId ?? "")?.name ?? "the clinical matrix"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={!hazards.length || !exportMatrix}
            onClick={exportXlsx}
          >
            <FileSpreadsheet aria-hidden className="mr-1 size-4" /> Export XLSX
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!hazards.length || !exportMatrix}
            onClick={exportPdf}
          >
            <FileDown aria-hidden className="mr-1 size-4" /> Export PDF
          </Button>
          {canEdit && (
            <ReadOnlyTip readOnly={!writable}>
              <Button size="sm" disabled={!writable} onClick={() => setOpen("new")}>
                <Plus aria-hidden className="mr-1 size-4" /> Add hazard
              </Button>
            </ReadOnlyTip>
          )}
        </div>
      </div>

      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
        Show transferred and closed hazards
      </label>

      {shown.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-2 pr-3 font-medium">Ref</th>
                <th className="py-2 pr-3 font-medium">Hazard</th>
                <th className="py-2 pr-3 font-medium">Initial</th>
                <th className="py-2 pr-3 font-medium">Residual</th>
                <th className="py-2 pr-3 font-medium">Controls</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Owner</th>
                <th className="py-2 font-medium">Reviewed</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((h) => {
                const matrix = matrixFor(h.matrixId);
                const band = (n: number | null) =>
                  n === null || !matrix
                    ? null
                    : (matrix.bands.find((b) => n >= b.min && n <= b.max) ?? null);
                return (
                  <tr key={h.id} className="border-b last:border-0 align-top">
                    <td className="py-2 pr-3 font-mono text-xs">{h.ref}</td>
                    <td className="py-2 pr-3">
                      <button
                        type="button"
                        className="text-left font-medium text-primary hover:underline"
                        onClick={() => setOpen(h)}
                      >
                        {h.title}
                      </button>
                      {h.isSample && <SampleChip className="ml-2" />}
                      {h.overThreshold && (
                        <span className="ml-2 rounded border border-red-600/60 px-1 text-xs text-red-800 dark:text-red-300">
                          Above acceptable
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      <RatingChip
                        rating={h.initialRating}
                        label={band(h.initialRating)?.label}
                        colour={band(h.initialRating)?.colour}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <RatingChip
                        rating={h.residualRating}
                        label={band(h.residualRating)?.label}
                        colour={band(h.residualRating)?.colour}
                      />
                    </td>
                    <td className="py-2 pr-3 tabular-nums">
                      {h.controlsTotal ? `${h.controlsDone} of ${h.controlsTotal} in place` : "—"}
                    </td>
                    <td className="py-2 pr-3">{HAZARD_STATUS_LABELS[h.status]}</td>
                    <td className="py-2 pr-3">{h.ownerName ?? "—"}</td>
                    <td className="py-2">{h.reviewedOn ? formatDate(h.reviewedOn) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          {hazards.length
            ? "No open or mitigated hazards."
            : "No hazards recorded yet. Add each hazard the system could introduce, with its causes, effect and potential harm."}
        </p>
      )}

      <HazardSheet
        open={open !== null}
        projectId={projectId}
        hazard={open === "new" ? null : open}
        controls={open && open !== "new" ? controls.filter((c) => c.hazardId === open.id) : []}
        canEdit={canEdit && writable}
        onClose={() => setOpen(null)}
      />

      {printing &&
        exportMatrix &&
        createPortal(
          <div className="report-print-root bg-white text-black">
            <h1 className="text-base font-semibold">Hazard log — {projectName}</h1>
            <p className="mb-3 text-xs">
              Printed {formatDate(new Date().toISOString().slice(0, 10))} · {exportMatrix.name} ·
              acceptable residual rating {acceptable}
            </p>
            <table className="w-full border-collapse text-[8pt]">
              <thead>
                <tr>
                  {HAZARD_LOG_HEADERS.map((h) => (
                    <th key={h} className="border border-neutral-400 p-1 text-left align-top">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hazardLogRows(toExportRows(hazards, controls), exportMatrix).map((row, i) => (
                  <tr key={i} className="break-inside-avoid">
                    {row.map((cell, j) => (
                      <td
                        key={j}
                        className="whitespace-pre-line border border-neutral-400 p-1 align-top"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
          document.body,
        )}
    </section>
  );
}
