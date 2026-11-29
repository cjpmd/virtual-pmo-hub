// Explicit import of every block definition so the registrations survive tree-shaking.
// With "sideEffects": false in package.json, Rollup removes side-effect-only imports.
// Exporting named constants from each file and referencing them here via ALL_BLOCKS
// creates a live value chain that the bundler cannot remove.
import {
  _report_cover,
  _executive_summary,
  _free_text,
  _section_heading,
  _highlight_report_summary,
} from "./narrative";
import { _overall_status, _health_by_dimension, _project_status_grid } from "./status";
import {
  _project_summary,
  _milestone_slippage,
  _budget_summary,
  _decisions_required,
  _top_raid,
  _change_requests,
} from "./delivery";
import {
  _rating_distribution,
  _divergence_list,
  _milestone_timeline,
  _roadmap,
  _burnup_forecast,
  _stage_gates,
  _spend_profile,
  _budget_movers,
  _resource_summary,
  _decisions_taken,
  _risk_heatmap,
  _escalations,
  _dependencies,
  _benefits_summary,
  _requests_pipeline,
  _actions_log,
  _data_quality,
  _approvals_status,
} from "./phase2";
import { _changes_since_last, _raid_movement } from "./phase3";
import { _lessons_learned, _linked_records } from "./phase4";
import { _project_overview } from "./project-overview";
import { _programme_coverage, _benefits_value } from "./funding";
import { _benefits_by_category } from "./benefit-categories";
import {
  _baf_summary,
  _baf_above_appetite,
  _baf_linkage,
  _assurance_by_programme,
} from "./assurance";
import {
  _impact_assessment_status,
  _impact_assessments_awaiting,
  _impact_negative_impacts,
} from "./impact-assessment";
import {
  _clinical_hazards_by_rating,
  _clinical_hazards_over_threshold,
  _clinical_safety_status,
} from "./clinical-safety";
import {
  _efficiency_summary,
  _efficiency_breakdown,
  _efficiency_schemes_at_risk,
  _efficiency_recurrent,
} from "./efficiency";
import { _partner_contributions } from "./partners";

/** Every registered block definition. Importing this ensures all blocks are in the registry. */
export const ALL_BLOCKS = [
  _report_cover,
  _executive_summary,
  _free_text,
  _section_heading,
  _highlight_report_summary,
  _overall_status,
  _health_by_dimension,
  _project_status_grid,
  _project_summary,
  _milestone_slippage,
  _budget_summary,
  _decisions_required,
  _top_raid,
  _change_requests,
  _rating_distribution,
  _divergence_list,
  _milestone_timeline,
  _roadmap,
  _burnup_forecast,
  _stage_gates,
  _spend_profile,
  _budget_movers,
  _resource_summary,
  _decisions_taken,
  _risk_heatmap,
  _escalations,
  _dependencies,
  _benefits_summary,
  _requests_pipeline,
  _actions_log,
  _data_quality,
  _approvals_status,
  _changes_since_last,
  _raid_movement,
  _lessons_learned,
  _linked_records,
  _project_overview,
  _programme_coverage,
  _benefits_value,
  _baf_summary,
  _baf_above_appetite,
  _baf_linkage,
  _assurance_by_programme,
  _benefits_by_category,
  _impact_assessment_status,
  _impact_assessments_awaiting,
  _impact_negative_impacts,
  _efficiency_summary,
  _efficiency_breakdown,
  _efficiency_schemes_at_risk,
  _efficiency_recurrent,
  _partner_contributions,
  _clinical_hazards_by_rating,
  _clinical_hazards_over_threshold,
  _clinical_safety_status,
]; // 55 total
