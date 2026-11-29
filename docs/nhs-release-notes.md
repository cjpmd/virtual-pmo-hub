# ORMO PMO — NHS modules: release notes

Built 22–29/11/2026 from `docs/nhs-module-plan.md`. Decisions are in `docs/nhs-run-log.md`, one
line each, by package.

## What's in it

Each capability is a module an admin switches on in Settings › Modules. Choosing **NHS** at sign-up,
or applying the NHS pack later, switches on the NHS bundle with NHS terms (CIP, QIA, directorate,
Medical Director …). Switching a module on never changes existing records; switching it off hides it
and keeps its data.

| Package | Module | What users get | PR |
|---|---|---|---|
| NHS-0 | (foundation) | Settings › Modules, sector packs with a preview, terminology, governance roles and holders | #140 |
| NHS-1 | `assurance` | Board Assurance Framework (Governance › Board assurance), NHS 5×5 for strategic risks, assurance ratings, programme assurance, register matrix and re-scoring tool, five committee templates, BAF report blocks | #142 |
| NHS-2 | `benefit_categories_nhs` | NHS benefit categories and measure units, notional value per unit, cash / non-cash split on every benefit total, `benefits_by_category` block | #146 |
| NHS-3 | `impact_assessment` | QIA / EqIA with screening and full assessment, sign-off by named roles with conditions, delivery gate, register, approver notifications, three blocks | #148 |
| NHS-4 | `efficiency` | CIP schemes (Portfolio › Efficiency): pipeline, phasing grid, targets, finance validation, dashboard, CSV / XLSX import, four blocks, two templates | #149 |
| NHS-5 | `five_case` | Five Case Model template set, SOC / OBC / FBC stages, objectives, appraisal aid, approval routes by stage, Word / PDF export, budget baseline | #145 |
| NHS-6 | `clinical_safety` | Clinical safety (Plan › Clinical safety, Governance › Clinical safety): hazard log on the DCB clinical matrix, controls and history, CRMP / safety case / hazard log versions with CSO sign-off, go-live gate, XLSX / PDF export, three blocks | #152 |
| NHS-7 | `cross_org` | Partner programmes: invitations, programme shares, partner-contributed projects, read-only roll-up, ICS programme board template (new shares stay paused until GL-10 sharing is switched back on) | #147 |
| NHS-8 | (all) | NHS starter directorates in the pack, an "Add NHS sample trust" demo dataset (Settings › Data), the public "For the NHS" page | NHS-8 PR |

## Apply to production (in this order)

NHS-0 to NHS-5 and NHS-7 are merged to `main`. Apply their migrations before switching any module on
for a real organisation. Skip any already recorded in `supabase_migrations.schema_migrations`.

1. `20261122150000_nhs_0_modules`
2. `20261122170000_nhs_1_board_assurance`
3. `20261122190000_nhs_1b_assurance_blocks`
4. `20261122210000_nhs_1c_programme_assurance`
5. `20261123090000_nhs_1d_register_matrix`
6. `20261123100000_nhs_2_benefit_categories`
7. Section 0 of `docs/sql/nhs-3b-assessment-notifications-blocks.sql` **by hand in the SQL editor**
   (widens two `notifications` CHECK constraints), then:
8. `20261123140000_nhs_3_impact_assessments`
9. `20261123160000_nhs_3b_assessment_notifications_blocks`, then redeploy the
   `send-notification-email` edge function
10. `20261123190000_nhs_4_efficiency`
11. `20261123200000_nhs_4b_efficiency_summary`
12. `20261123220000_nhs_4c_efficiency_blocks`
13. `20261123084500_nhs_5_five_case` and `20261123091727_nhs_5_five_case_baseline` (lane B; they touch
    different objects from lane A, so applying them after the lane A files is fine)
14. `20261123133252_nhs_7_partner_programmes` and `20261123134927_nhs_7b_ics_template`
15. `20261129204000_nhs_6_clinical_safety` (PR #152)
16. `20261129213000_nhs_8_demo_dataset` (NHS-8 PR)

Then regenerate `src/integrations/supabase/types.ts` from production and check it matches the
committed file apart from line wrapping.

## Defaults to validate with an NHS PMO contact

All are seeded as editable defaults. The run log lists each with its decision number.

- NHS 5×5 bands (low 1–3, moderate 4–6, high 8–12, extreme 15–25) and the assurance levels (NHS-1).
- NHS benefit categories and their default cash / non-cash classification (NHS-2 D2).
- QIA domains, the equality list, the screening threshold (8), review period (6 months) and the
  Medical Director then Chief Nurse sign-off (NHS-3 D7).
- CIP categories and confidence weights 100 / 80 / 50 / 20%, and the forecast and at-risk rules
  (NHS-4 D7, D8, D11).
- Five Case section guidance, the 3.5% discount rate and the approval routes by stage (NHS-5).
- The DCB clinical matrix lookup and bands, and the acceptable residual rating 3 (NHS-6 D2, D3).
- Starter directorates: Medicine, Surgery, Women's and Children's, Clinical Support Services,
  Corporate Services (NHS-8 D1).

## Known limits

- Partner sharing (NHS-7) stays paused until the GL-10 switch is turned back on, so the sample ICS
  programme is described rather than shared.
- No CSO sign-off notifications yet (NHS-6 D6).
- Module report blocks aren't added to the NHS-1 committee templates; a template is hidden while
  any of its blocks belongs to a module that's off (NHS-3 D12, NHS-4 D12). Add them from the block
  library, or use the efficiency templates.
- e2e and Supabase advisors weren't run by these packages (e2e stays off production); every SQL
  suite and `cross_tenant.sql` ran on the local Postgres.
