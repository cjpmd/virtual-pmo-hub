# NHS sign-up: find your organisation, join it or be the first

Approved by Chris 26/12/2026, D1 to D4 as recommended. The directory is `docs/nhs-directory.csv`.
GL-33 is done and GL-34 is built (see `docs/go-live-plan.md`); GL-35 and GL-36 are to do, one session each.

## What changes for the person signing up

1. They choose **NHS** first, then search for where they work (name, hospital, town, initials, former name).
2. **Already on ORMO:** choose a directorate or team, or start a new one, and ask to join. An admin approves.
3. **Not on ORMO yet:** pick the first directorate or team, accept the terms, and the organisation is ready.
   NHS wording, April year start, UK region and GBP are set for them.
4. **Not listed** (GP practices, primary care networks, hospices, suppliers): today's wizard with NHS chosen.

An NHS organisation is an ORMO **organisation**. A directorate is an ORMO **workspace**. Seats, trial,
billing, approval and team admins stay as they are (2.1, 2.3, GL-32).

## What the research found

| Nation | In the directory | Notes |
|---|---|---|
| England | 202 trusts, 36 integrated care boards, 7 national bodies | 205 trusts at 31/03/2026, less 4 dissolved, plus Online NHS Trust |
| Scotland | 14 territorial boards, 7 national boards | 14 territorial boards due to become 2 from April 2028 |
| Wales | 7 health boards, 3 trusts, 2 special health authorities | |
| Northern Ireland | 5 health and social care trusts, 1 ambulance service | |

- **There is no national list of directorates.** Each organisation defines its own, so ORMO offers common
  starting names and lets people type their own.
- **The official register can't be used raw.** The Organisation Data Service (ODS) returns closed trusts and
  abolished ICBs as "active" (for example South Tyneside NHS FT and Sussex ICB). The directory is therefore
  a reviewed list, with ODS used to detect changes.
- **Names keep moving.** More ICB changes are planned for April 2027, and a Bill to abolish NHS England is
  before Parliament. Former names must keep finding the new organisation.
- **`nhs.net` is shared** across NHS England organisations, and also issued to pharmacies, dentists and care
  providers. It proves "works in or with the NHS", never "works at this trust". `nhs.scot` is shared across Scotland.

## Gap in the live code (fix first)

`private.is_personal_email_domain` doesn't include `nhs.net`, and `private.is_consumer_entra_tenant` blocks only
personal Microsoft accounts. So an admin signed in with `nhs.net` can add it as a join domain and switch requests on.
Every `nhs.net` user would then be offered that organisation and could read its workspace names. They still
couldn't get in without approval. Checked on production 26/12/2026: no organisation had added one.

The same applies to "Require Microsoft sign-in" (GL-23): on a shared NHS tenant it accepts any account in that
tenant, so someone who moves to another trust still passes. Members must still be removed when they leave.

## Work packages

### GL-33 Shared email domains and tenants [DB] (S)

```
Work package GL-33. Some email domains and Entra tenants are shared by many organisations.
1. Add private.shared_identity_domains(kind, value, note), seeded with nhs.net, nhs.scot, wales.nhs.uk and
   hscni.net. Look up the Entra tenants behind nhs.net and nhs.scot from Microsoft's published
   openid-configuration for each domain. Don't type tenant ids from memory; show me them before seeding.
2. add_join_domain refuses a shared email domain (hint shared_domain) but accepts a shared tenant, which
   Require Microsoft sign-in needs. find_joinable_organisations ignores both. Don't delete existing rows:
   list affected organisations for me first.
3. Settings > Members explains why, and points to the directory (GL-34/35) or invitations.
4. The Require Microsoft sign-in switch says so when the organisation's tenant is shared.
Tests: cross_tenant.sql, a new shared_domains.sql. Subdomains such as a trust's own nhs.uk address still work.
```

### GL-34 NHS directory [DB] (M)

Built with these changes from the prompt: the directory and claims are private tables (an organisation's
admins can update their own `organisations` row, so a column there would let them claim another trust); one
list function replaces a search per keystroke, so the screen searches in the browser and needs no rate limit;
and `organisation_join_requests.nhs_key` replaces a new `matched_by` value, which would have meant dropping a
check constraint. The person must also have at most 2 unconfirmed claims.

```
Work package GL-34. Read docs/nhs-signup-plan.md and docs/nhs-directory.csv.
1. public.nhs_directory: key (primary key), ods_code (unique, nullable), name, nation, kind, area, postcode,
   also_known_as text[], status (open, closed), successor_keys text[], checked_at. Read-only to signed-in users;
   seeded from the CSV (284 rows).
2. organisations gains nhs_key (foreign key, nullable), nhs_claim_status (unconfirmed, confirmed) and
   nhs_claimed_by. Partial unique index: one live organisation per nhs_key.
3. private.caller_has_nhs_email(): confirmed address on nhs.net, nhs.uk, nhs.scot, nhs.wales or hscni.net, or a
   subdomain. Match whole labels, so evilnhs.net fails.
4. search_nhs_directory(q): ranked on initials, former names, hospital names, town. Returns on_ormo only when
   caller_has_nhs_email(); null otherwise. Rate limited.
5. create_nhs_organisation(key, first_workspace, terms): requires an NHS email. Calls create_organisation, applies
   the nhs pack and nhs_5x5 matrix, switches requests_enabled on, sets the claim to unconfirmed. If someone else
   got there first, hint nhs_org_exists.
6. nhs_joinable_workspaces(key) and request_to_join_nhs(key, message, workspace, new name): the GL-32 checks,
   with matched_by 'nhs_directory' added to the check constraint. Always needs approval. A person can have
   3 of these requests open at a time.
Tests: two people claiming at once; Gmail refused; workspace names hidden from non-NHS callers;
archived workspaces and the demo organisation never returned; cross_tenant.sql cases.
```

### GL-35 The sign-up screens (M)

```
Work package GL-35, after GL-34. Match the prototype.
1. /signup/setup asks for sector first. NHS opens the organisation search; other sectors continue as now.
2. Search: combobox with arrow keys and Escape, results announced to screen readers, 8 rows, nation filters.
3. Reuse ChooseTeam and PendingRequest from join-organisation.tsx. Label workspaces "Directorate or team" for NHS.
4. First from the organisation: starter names by kind, one tick for authority and terms, then create.
5. "My organisation isn't listed" returns to the current wizard with the NHS pack chosen.
6. Someone with an invitation skips all of this.
7. The list comes from nhs_directory_list() once; search it in the browser (initials, former names, hospitals, town),
   as the prototype does, with unit tests. create_nhs_organisation(key, first workspace, TERMS_VERSION) replaces the
   wizard's separate calls.
8. Before anyone can use it: Settings > Requests to join and the admins' email must say an NHS directory request came
   from an NHS address that doesn't show where the person works (request.nhs_key; via_nhs_directory in the claim).
   Today they'd say "email domain" and "on one of your organisation's domains". Redeploy notify-join-request.
Playwright: first, join, new team, not listed, personal email, two people racing.
```

### GL-36 Claims and keeping the list current [DB, edge function] (M)

```
Work package GL-36.
1. Email me when an NHS organisation is claimed, with confirm and release actions on an operator-only page.
   Release unlinks the organisation from the directory; it never deletes data.
2. Monthly edge function: ask ODS for records changed since the last run, and email me a list of proposed changes.
   Never change the directory automatically. Keep the ODS call in one module: the current ORD API has a
   September 2027 retirement timeline, so prefer its FHIR R4 replacement.
3. Fill the codes marked "to be filled" in the CSV from ODS and check them by name.
4. Mergers: mark the old entry closed with its successor. Admins of an affected organisation see a banner. If both
   organisations are on ORMO, nothing is merged automatically.
```

## Decisions (made 26/12/2026: all as recommended)

| | Question | Recommended |
|---|---|---|
| D1 | Can the first person start straight away? | Yes, with an NHS email. You confirm the claim afterwards |
| D2 | Who can see that an organisation already uses ORMO? | Only people with a confirmed NHS email |
| D3 | Can one trust have two ORMO organisations? | One linked to the directory. Separate ones stay possible, unlinked |
| D4 | Include GP practices and primary care networks now? | No. "Not listed" covers them until there is demand |

## Check before launch

- **Will ORMO's emails reach `nhs.net`?** Dundee's mail system rejected some earlier. Test confirmation, join and
  approval emails with a real `nhs.net` address.
- **Will the NHS Microsoft tenant allow "Sign in with Microsoft" for ORMO?** Shared tenants often need central
  approval for outside apps. Email and password must work without it.
- **Lapsed trials.** If the first person's trial ends unpaid, the organisation is read-only and still holds the
  trust's place. Use "release" in GL-36, or let a new NHS colleague ask you to take it over.
- **Directory details.** "Also known as" names were written from general knowledge and need a read-through. The
  organisation names were all checked against official or sector sources by 26/12/2026.
- **Codes.** Every English trust and ICB has its official code. Four English national bodies and most Scottish,
  Welsh and Northern Irish entries don't yet. The CSV marks each one.

## Sources

- Trust list, mergers and the count of 202: Consolidated NHS provider accounts 2025/26, note 33 (GOV.UK).
- Codes and postcodes: ODS ORD API, roles RO197 and RO261, read 26/12/2026.
- ICBs: NHS England, "More about each integrated care system" and the 2026 Establishment and Abolition Order.
- Scotland: scot.nhs.uk/organisations; gov.scot "NHS simplification".
- National bodies: GOV.UK, special health authorities.
- Wales: gov.wales and NHS Providers. Northern Ireland: contact.org.uk list of HSC trusts.
