# GL-25 SCIM provisioning from Microsoft Entra — design

Status: design for review (07/12/2026). Nothing built. Decisions for Chris are in §9.

## 1. What it gives a customer

A customer's IT team adds ORMO PMO as a **non-gallery Enterprise application** in Entra, turns on
**Provisioning (automatic)** and points it at ORMO. From then on Entra creates, updates and
deactivates ORMO members for the people and groups assigned to the app:

- Joiner assigned to the app → becomes an ORMO member (pending until they first sign in).
- Leaver disabled, deleted, or unassigned in Entra → removed from the ORMO organisation at the next
  provisioning cycle (Entra runs about every 40 minutes; "Provision on demand" is immediate).
- Name or email changes flow through.

Combined with GL-23 (require Microsoft sign-in) and GL-24 (sign in again after N hours), a leaver is
locked out within minutes by sign-in failure and removed outright within the cycle.

## 2. Endpoint

Edge function `scim` (`verify_jwt = false`; it authenticates itself), base URL
`https://xvdlmtkzfmbcegkmampz.supabase.co/functions/v1/scim/v2` (a custom domain later).

| Method and path | Purpose |
|---|---|
| `GET /ServiceProviderConfig`, `/Schemas`, `/ResourceTypes` | Discovery (static JSON). |
| `GET /Users?filter=userName eq "x"` or `externalId eq "x"` | Entra's lookup before create. "Test connection" sends a random userName and expects `200` with an empty `ListResponse`. |
| `GET /Users/{id}` | One user. |
| `POST /Users` | Create (idempotent on `externalId`: a repeat returns `409 uniqueness`, which Entra handles). |
| `PATCH /Users/{id}` | Entra's usual update: `replace` on `active`, `displayName`, `userName`, `emails[type eq "work"].value`, `roles`. |
| `PUT /Users/{id}` | Full replace (accepted for completeness). |
| `DELETE /Users/{id}` | Hard deprovision (same effect as `active=false`). |
| `/Groups` | Not in v1: `501`. Group assignment still works, because Entra expands groups into user provisioning. |

Errors use the SCIM error schema (`urn:ietf:params:scim:api:messages:2.0:Error`) with `scimType`
where defined.

## 3. Authentication

- One **bearer token per organisation**, created by an organisation admin in Settings › Members ›
  Provisioning: shown once, stored as a SHA-256 hash in `private.scim_tokens` (organisation,
  token_hash, created_by, created_at, last_used_at, revoked_at). Rotating creates a new token and
  keeps the old one valid for 24 hours so the admin can update Entra.
- The function hashes the presented token, finds the organisation, and does everything else through
  service-role RPCs that take that organisation id and touch nothing else (as the GL-10 audit
  requires of service-role code).
- Rate limit: 100 requests per 10 seconds per token (`429` with `Retry-After`); Entra backs off.

## 4. Data

`public.organisation_scim_users` (organisation-scoped like `organisation_invites`; organisation_id
only, `my_org_ids('admin')` read policy, written only by the service role):

| Column | Notes |
|---|---|
| `id` | SCIM `id` returned to Entra. |
| `organisation_id` | |
| `external_id` | Entra **object id** (`objectId` mapped to `externalId`). Unique per organisation. |
| `tenant_id` | The token's organisation must have this tenant in `organisation_join_domains` (`entra_tenant`). |
| `user_name`, `email`, `display_name` | As sent. Never used to match a person (see §5). |
| `requested_role` | From `roles` (§6), else the organisation's default (viewer). |
| `active` | |
| `profile_id` | Set when the person first signs in (§5). |
| `created_at`, `updated_at`, `deprovisioned_at` | |

Plus the read-only trigger and purge coverage like every organisation table.

## 5. Matching a provisioned record to a person

**Never by email alone** (GL-27). A provisioned record is linked to an ORMO account only when that
person signs in with Microsoft and their identity carries the same **tenant id and object id**
(`auth.identities.identity_data -> custom_claims ->> 'tid'` and `'oid'`). The link runs in the
GL-29 sign-in trigger's transaction or on the app's next membership load
(`claim_scim_memberships()`, definer, matches only the caller's own identity):

1. Find active `organisation_scim_users` rows with that tenant + object id and no `profile_id`.
2. Create the `organisation_members` row with `requested_role` (seat rules: §9 D1), link the
   resource as today, set `profile_id`, audit `member.provisioned`.

Until then the person shows in Settings › Members as "Provisioned — hasn't signed in yet" and uses
no seat.

## 6. Roles

v1: everyone provisioned joins as the organisation's default role (viewer, free). Admins change
roles in ORMO as now. Optional: Entra **app roles** (`Viewer`, `Member`, `Manager`, `PMO`, `Admin`
defined on the app registration, mapped with Entra's `SingleAppRoleAssignment` expression to
`roles[primary eq "True"].value`) set `requested_role`; a later change of app role updates the
ORMO role. Admin is never granted by SCIM unless the organisation switches that on (§9 D2).

## 7. Deprovisioning

`active=false` or `DELETE`:

- Runs the same rules as `remove_member` through a service-role variant
  (`private.scim_remove_member(org, scim_user_id)`): workspace memberships cascade, the resource is
  unlinked, the seat is freed, audit `member.deprovisioned` with the SCIM id.
- **Last admin**: refused with SCIM `400` and a message Entra shows in its provisioning log; the
  record is marked inactive so it's retried, and organisation admins get an email (GL-6 sender).
- Sessions aren't ended (the person may belong to other organisations); RLS stops their access to
  this organisation on the next request (proved by GL-26's `removed_member.sql`).
- Re-activation (`active=true`) re-creates the membership with `requested_role`.

## 8. Organisation states and limits

- Read-only (trial ended, lapsed, pending deletion): deprovisioning still works (GL-4 allows
  removals); provisioning creates viewers only (viewer invites are allowed while read-only).
- Paid seats: §9 D1.
- Demo organisation: tokens can't be created.
- Idempotency: every write keys on (organisation, external_id); replays are harmless.

## 9. Decisions for Chris

| # | Decision | Recommendation |
|---|---|---|
| D1 | A paid role is requested but paid seats are full | Create as **viewer** and flag "wanted Member — no seat" for admins, rather than failing provisioning. |
| D2 | May SCIM grant **admin**? | No by default; an organisation setting can allow it. |
| D3 | Require Microsoft sign-in when provisioning is on? | Yes: switching provisioning on also switches on GL-23 for the organisation, so identity stays tenant-bound. |
| D4 | Groups endpoint | Not in v1 (Entra expands group assignment). |

## 10. Build and tests (about 2–3 sessions)

1. SQL: `scim_tokens`, `organisation_scim_users`, service-role RPCs (lookup, create, patch,
   deprovision, claim), RLS, purge and export coverage. `supabase/tests/scim.sql`: token isolation,
   matching only on tenant + object id (a same-email record from another tenant never links),
   last-admin refusal, read-only behaviour, idempotency; `cross_tenant.sql` cases.
2. Edge function `scim` with unit tests for the SCIM parsing (filters, PATCH operations Entra sends,
   including its non-standard `"value": "False"` strings).
3. Settings › Members › Provisioning (admins): create / rotate / revoke token, the endpoint URL,
   step-by-step Entra instructions, last sync time, provisioned-not-signed-in list.
4. Validate with Microsoft's SCIM Validator and a real Entra test tenant ("Provision on demand").
