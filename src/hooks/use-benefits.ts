// TanStack Query hooks over src/services/benefits.ts.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import {
  createBenefit,
  createBenefitReview,
  createMeasure,
  deleteBenefits,
  loadBenefits,
  loadMeasurementsDue,
  reviewMeasurement,
  saveHandover,
  submitMeasurement,
  updateBenefit,
  updateMeasure,
  updateMeasureUnit,
  type BenefitInput,
  type BenefitView,
  type HandoverInput,
  type MeasureInput,
  type ReviewInput,
  type MeasurementInput,
  type MeasureView,
} from "@/services/benefits";
import { qk } from "@/services/query-keys";
import { invalidateRollups } from "./use-project-records";

export function useBenefits() {
  const orgId = useOrgId();
  return useQuery({ queryKey: qk.benefits.list(orgId), queryFn: () => loadBenefits(orgId) });
}

/** Measures due on benefits the person owns (for the notification feed). */
export function useMeasurementsDue(ownerId: string | null | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.benefits.measurementsDue(orgId, ownerId ?? ""),
    queryFn: () => loadMeasurementsDue(orgId, ownerId!),
    enabled: !!ownerId,
  });
}

/** Benefit records feed benefit health, which rolls up into project, programme and portfolio health. */
function useOnSettled() {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: qk.benefits.all(orgId) }),
      invalidateRollups(queryClient, orgId),
    ]);
}

export function useBenefitMutations() {
  const onSettled = useOnSettled();
  return {
    update: useMutation({
      mutationFn: ({
        id,
        input,
        lastSeen,
      }: {
        id: string;
        input: BenefitInput;
        lastSeen?: string | null;
      }) => updateBenefit(id, input, lastSeen),
      onSettled,
    }),
    create: useMutation({ mutationFn: createBenefit, onSettled }),
    remove: useMutation({ mutationFn: deleteBenefits, onSettled }),
    submitMeasurement: useMutation({
      mutationFn: (input: MeasurementInput) => submitMeasurement(input),
      onSettled,
    }),
    reviewMeasurement: useMutation({ mutationFn: reviewMeasurement, onSettled }),
    createReview: useMutation({
      meta: { silent: true },
      mutationFn: ({ benefitId, input }: { benefitId: string; input: ReviewInput }) =>
        createBenefitReview(benefitId, input),
      onSettled,
    }),
    createMeasure: useMutation({
      mutationFn: ({ benefit, input }: { benefit: BenefitView; input: MeasureInput }) =>
        createMeasure(benefit, input),
      onSettled,
    }),
    updateMeasure: useMutation({
      mutationFn: ({ measure, input }: { measure: MeasureView; input: MeasureInput }) =>
        updateMeasure(measure, input),
      onSettled,
    }),
    updateMeasureUnit: useMutation({
      mutationFn: ({
        id,
        input,
        lastSeen,
      }: {
        id: string;
        input: { unit: string; notionalUnitValue: number | null };
        lastSeen?: string | null;
      }) => updateMeasureUnit(id, input, lastSeen),
      onSettled,
    }),
    saveHandover: useMutation({
      mutationFn: (input: HandoverInput) => saveHandover(input),
      onSettled,
    }),
  };
}
