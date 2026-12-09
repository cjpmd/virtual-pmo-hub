import type { Sector } from "./sectors";
import type { SectorPack } from "./sector-packs";
import type { ModuleKey } from "@/lib/modules";

/** benefit_classification as stored (NHS-2 category defaults). */
export type BenefitClassificationValue =
  "cash_releasing" | "non_cash_releasing" | "qualitative" | "societal";
import type {
  BenefitCategory,
  BenefitClassification,
  LifecyclePhase,
  ProjectTier,
  TierDefinition,
} from "./types";

// ---- 1. Organisation ----
/** What sits behind an uploaded logo in the menu rail: a white tile, nothing, or the brand colour. */
export type LogoBackground = "white" | "none" | "brand";

export interface OrganisationSettings {
  name: string;
  shortName: string;
  logoDataUrl: string;
  /** organisations.settings.logoBackground; white when not set. */
  logoBackground: LogoBackground;
  brandColour: string;
  supportContact: string;
  /** organisations.settings.sector (GL-8): steers restore / reset defaults only. */
  sector: Sector;
}

// ---- 2. Regional & currency ----
export interface CurrencyDefinition {
  code: string;
  name: string;
  symbol: string;
}
export interface ExchangeRate {
  id: string;
  currency: string;
  rate: number;
  effectiveDate: string;
}
export type SymbolPosition = "before" | "after";
export interface RegionalSettings {
  baseCurrency: string;
  symbolPosition: SymbolPosition;
  decimalPlaces: number;
  thousandsSeparator: string;
  decimalSeparator: string;
  compactFormatting: boolean;
  multiCurrency: boolean;
  exchangeRates: ExchangeRate[];
  locale: string;
  dateFormat: string;
  timeZone: string;
  firstDayOfWeek: number;
  financialYearStartMonth: number;
}

// ---- 3. Working time ----
export interface HolidayCalendar {
  id: string;
  name: string;
  dates: Array<{ date: string; name: string }>;
}
export interface WorkingTimeSettings {
  hoursPerWeek: number;
  workingDays: number[];
  hoursPerDay: number;
  holidayCalendars: HolidayCalendar[];
  defaultBauPercentage: number;
}

// ---- 4. Terminology ----
export type TermKey =
  | "portfolio"
  | "programme"
  | "programmePlural"
  | "project"
  | "projectPlural"
  | "projectManager"
  | "projectOfficer"
  | "programmeManager"
  | "sponsor"
  | "benefit"
  | "benefitPlural"
  | "milestone"
  | "milestonePlural"
  | "collection"
  | "collectionPlural"
  | "dependency"
  | "dependencyPlural"
  | "risk"
  | "issue"
  | "decision"
  | "assumption"
  | "lesson"
  | "task"
  | "stage";
export interface TerminologySettings {
  terms: Record<TermKey, string>;
}

// ---- 5. Lifecycle & governance ----
export interface HealthThresholds {
  scheduleSlipPercent: number;
  /** A status report better than the evidence for this many days raises a divergence alert. */
  divergenceAlertDays: number;
  taskOverdueAtRiskPercent: number;
  taskOverdueOffTrackPercent: number;
  financialAtRiskPercent: number;
  financialOffTrackPercent: number;
  riskScoreAtRisk: number;
  riskScoreOffTrack: number;
  benefitBehindProfilePercent: number;
  dependencyAtRiskWorkingDays: number;
  /** Capability forecast this many days past its target → At Risk. */
  capabilitySlipAmberDays: number;
  /** Days after a delivered capability's target date before "awaiting acceptance" turns Off Track. */
  acceptanceGraceDays: number;
  /** Outcome indicator behind its trajectory by more than this share of the planned change → At Risk. */
  outcomeBehindTrajectoryAmberPercent: number;
  /** … → Off Track. */
  outcomeBehindTrajectoryRedPercent: number;
}
export interface TierSetting {
  tier: ProjectTier;
  description: string;
  guideline: string;
}

// ---- 6. Risk & RAIDD ----
export interface ScoreBand {
  id: string;
  label: string;
  minScore: number;
  colour: string;
}
export interface RiskSettings {
  matrixSize: 3 | 4 | 5;
  probabilityLabels: string[];
  impactLabels: string[];
  bands: ScoreBand[];
  appetiteThreshold: number;
}

// ---- 7. Benefits ----
export interface BenefitSettings {
  categories: BenefitCategory[];
  classifications: BenefitClassification[];
  optimismBias: Array<{ category: BenefitCategory; percentage: number }>;
  defaultMeasurementFrequency: "Monthly" | "Quarterly" | "Annually";
  appraisalYears: number;
  /**
   * NHS-2: default classification by benefit category (lookup value → benefit_classification
   * enum value). Pre-selected when a category is chosen; people can change it.
   */
  categoryClassification?: Record<string, BenefitClassificationValue>;
  /** NHS-2: derived on load (category label → lookup value); never saved. */
  categoryKeys?: Record<string, string>;
}

// ---- 8. Lists & categories ----
export interface ListSettings {
  lessonCategories: string[];
  projectTypes: string[];
  businessUnits: string[];
  collectionTypes: string[];
  tags: string[];
  issueSeverities: string[];
  decisionForums: string[];
  dependencyTypes: string[];
  changeTypes: string[];
  costCategories: string[];
  fundingSources: string[];
  /** NHS-0: lookup list governance_role (who can sign off module approval steps). */
  governanceRoles: string[];
  /** NHS-1: lookup list risk_appetite (strategic risk appetite levels). */
  riskAppetite: string[];
  /** NHS-2: lookup list measure_unit (unit presets offered on benefit measures). */
  measureUnits: string[];
  /** NHS-4: efficiency (CIP) scheme categories. */
  efficiencyCategories: string[];
}

// ---- 9. Users, roles & permissions ----
/** The role ladder RLS enforces (app_role): viewer < contributor < manager < pmo < admin. */
export type UserRole = "Admin" | "PMO" | "Manager" | "Contributor" | "Viewer";
export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  team: string;
  active: boolean;
}
export type PermissionKey =
  | "viewPortfolio"
  | "editProjects"
  | "approveGates"
  | "manageBenefits"
  | "manageSettings"
  | "issueTasks"
  | "validateMeasurements"
  | "recordDecisions";
export interface RoleDefinition {
  role: UserRole;
  description: string;
  defaultHome: string;
  permissions: Record<PermissionKey, boolean>;
}

// ---- 10. Notifications ----
export interface NotificationSettings {
  channels: { inApp: boolean; email: boolean; teams: boolean };
  digest: "Real time" | "Daily" | "Weekly";
  events: Record<string, boolean>;
}

// ---- 11. Templates ----
export interface ProjectTemplate {
  id: string;
  name: string;
  tier: ProjectTier;
  description: string;
  taskBuckets: string[];
}
export interface TemplateSettings {
  projectTemplates: ProjectTemplate[];
  statusReportSections: string[];
  /** Funding packs (retired in GL-14). Kept so stored settings still load; `showLogo` is read
   *  as the fallback for `reports.showLogo`. */
  committeePack: { sectionOrder: string[]; coverText: string; showLogo: boolean };
  /** Board and committee packs (report builder). No default on purpose: unset falls back to
   *  `committeePack.showLogo` (see lib/report-branding.ts). */
  reports?: { showLogo?: boolean };
}

// ---- 13. Data & audit ----
export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
}
export interface DataSettings {
  retentionMonths: number;
  auditLog: AuditEntry[];
}

// ---- 14. Subscription ----
export interface SubscriptionSettings {
  /** The current user is an organisation admin; only admins can read or change billing. */
  canManage: boolean;
  /** trial, monthly, annual or demo; "" when there is no subscription row. */
  plan: string;
  /** Stripe subscription status (active, trialing, past_due, …); "" = never subscribed. */
  status: string;
  billingInterval: "month" | "year" | "";
  /** Members with a paid role (contributor and above). Viewers are free. */
  paidSeatsUsed: number;
  viewers: number;
  /** Paid seats bought on the Stripe subscription. */
  seatsTotal: number;
  trialEndsAt: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  billingContact: string;
  /** A Stripe customer exists, so the billing portal (invoices, card) can open. */
  hasBillingAccount: boolean;
}

// ---- Modules and sector packs (NHS-0) ----
export interface ModuleSettings {
  /** organisations.settings.modules: unknown keys ignored, missing = off (lib/modules.ts). */
  enabled: Partial<Record<ModuleKey, boolean>>;
  /** organisations.settings.pack. */
  pack: SectorPack;
  /**
   * NHS-3: settings.impactAssessment.gate.phaseId, the lifecycle phase projects can't enter without
   * an approved impact assessment (null = no gate). Written only by set_impact_assessment_gate.
   */
  impactGatePhaseId?: string | null;
  /**
   * NHS-6: settings.clinicalSafety, written only by set_clinical_safety_settings: the acceptable
   * residual rating new projects start with, the clinical risk matrix key and the go-live gate
   * phase (null = no phase gate; the go-live milestone gate works without it).
   */
  clinicalSafety?: {
    acceptableRating: number;
    matrixKey: string;
    gatePhaseId: string | null;
  };
}

export interface AppSettings {
  organisation: OrganisationSettings;
  regional: RegionalSettings;
  workingTime: WorkingTimeSettings;
  terminology: TerminologySettings;
  health: HealthThresholds;
  risk: RiskSettings;
  benefits: BenefitSettings;
  lists: ListSettings;
  users: UserAccount[];
  roles: RoleDefinition[];
  notifications: NotificationSettings;
  templates: TemplateSettings;
  data: DataSettings;
  subscription: SubscriptionSettings;
  lifecycle: { phases: LifecyclePhase[]; tiers: TierDefinition[] };
  /** Changed only through set_organisation_module / apply_sector_pack (services/modules.ts). */
  modules: ModuleSettings;
  currentUserId: string;
}
