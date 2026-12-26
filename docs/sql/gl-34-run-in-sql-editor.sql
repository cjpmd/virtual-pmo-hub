-- GL-34 NHS directory: run this whole file once in the Supabase SQL editor. One transaction: it all
-- applies or nothing does. Same SQL as migration 20261226200000_gl_34_nhs_directory. Nothing changes on
-- screen until the sign-up pages are built (GL-35).
begin;

-- GL-34: the NHS directory, being the first from an NHS organisation, and asking to join one.
-- Part 2 of docs/nhs-signup-plan.md (decisions D1 to D4 there). Additive: three private tables, one
-- new column on organisation_join_requests, new functions, and two functions replaced with the same
-- signature (request_to_join_team, whose checks move unchanged into a shared private function, and
-- claim_join_request_notification, one more key). No drop, delete or truncate; no existing row changes.
--
-- How it works:
--   * private.nhs_directory holds 284 UK NHS organisations (docs/nhs-directory.csv). Nobody reads
--     it directly: nhs_directory_list() returns the whole list once and the app searches it.
--   * private.nhs_claims says which ORMO organisation is which NHS organisation: one each. It is private,
--     so an organisation's admins can't point their organisation at another trust.
--   * People with a confirmed NHS email address (private.nhs_email_domains) also see which are already
--     on ORMO, can list their teams, ask to join one, or be the first. Everyone else only sees names.
--   * An NHS email never joins anyone: an admin approves every request, as before.
--   * The first person starts at once; the claim is 'unconfirmed' until Chris confirms it (GL-36).

-- 1. The directory ------------------------------------------------------------------------------------
create table private.nhs_directory (
  key text primary key check (key ~ '^[A-Z0-9][A-Z0-9-]{1,60}$'),
  ods_code text unique,
  name text not null unique,
  nation text not null check (nation in ('england', 'scotland', 'wales', 'northern_ireland')),
  kind text not null check (kind in ('trust', 'foundation_trust', 'ambulance_trust', 'icb', 'health_board',
                                     'hsc_trust', 'national_body')),
  area text,
  postcode text,
  also_known_as text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'closed')),
  successor_keys text[] not null default '{}',
  checked_at date not null default date '2026-12-26'
);
alter table private.nhs_directory enable row level security;
revoke all on private.nhs_directory from public, anon, authenticated;
comment on table private.nhs_directory is
  'GL-34: UK NHS organisations people can pick at sign-up. Source and checks: docs/nhs-signup-plan.md. A closed entry stays, with its successors.';

insert into private.nhs_directory (key, ods_code, name, nation, kind, area, postcode, also_known_as) values
  ('RCF', 'RCF', 'Airedale NHS Foundation Trust', 'england', 'foundation_trust', 'Bradford', 'BD20 6TD', '{}'),
  ('RBS', 'RBS', 'Alder Hey Children''s NHS Foundation Trust', 'england', 'foundation_trust', 'Liverpool', 'L12 2AP', '{}'),
  ('RTK', 'RTK', 'Ashford and St Peter''s Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Kingston and Surrey', 'KT16 0PZ', '{}'),
  ('RVN', 'RVN', 'Avon and Wiltshire Mental Health Partnership NHS Trust', 'england', 'trust', 'Bath', 'BA1 3QE', '{}'),
  ('RF4', 'RF4', 'Barking, Havering and Redbridge University Hospitals NHS Trust', 'england', 'trust', 'Romford', 'RM7 0AG', '{}'),
  ('RFF', 'RFF', 'Barnsley Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Sheffield and South Yorkshire', 'S75 2EP', '{}'),
  ('R1H', 'R1H', 'Barts Health NHS Trust', 'england', 'trust', 'East London', 'E1 2ES', array['Royal London', 'Whipps Cross', 'Newham', 'St Bartholomew''s']),
  ('RC9', 'RC9', 'Bedfordshire Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Luton', 'LU4 0DZ', '{}'),
  ('RWX', 'RWX', 'Berkshire Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Reading and Berkshire', 'RG12 2UT', '{}'),
  ('RXT', 'RXT', 'Birmingham and Solihull Mental Health NHS Foundation Trust', 'england', 'foundation_trust', 'Birmingham', 'B13 8QY', '{}'),
  ('RYW', 'RYW', 'Birmingham Community Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Birmingham', 'B7 4BN', '{}'),
  ('RQ3', 'RQ3', 'Birmingham Women''s and Children''s NHS Foundation Trust', 'england', 'foundation_trust', 'Birmingham', 'B4 6NH', '{}'),
  ('TAJ', 'TAJ', 'Black Country Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Wolverhampton', 'WV1 1SH', array['BCHFT']),
  ('RXL', 'RXL', 'Blackpool Teaching Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Blackpool', 'FY3 8NR', '{}'),
  ('RMC', 'RMC', 'Bolton NHS Foundation Trust', 'england', 'foundation_trust', 'Bolton', 'BL4 0JR', '{}'),
  ('TAD', 'TAD', 'Bradford District Care NHS Foundation Trust', 'england', 'foundation_trust', 'Bradford', 'BD18 3LD', array['BDCFT']),
  ('RAE', 'RAE', 'Bradford Teaching Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Bradford', 'BD9 6RJ', array['Bradford Royal Infirmary', 'BRI']),
  ('RA7', 'RA7', 'Bristol NHS Foundation Trust', 'england', 'foundation_trust', 'Bristol', 'BS1 3NU', array['North Bristol NHS Trust', 'University Hospitals Bristol and Weston', 'UHBW', 'NBT', 'Southmead', 'Bristol Royal Infirmary', 'Weston General']),
  ('RXQ', 'RXQ', 'Buckinghamshire Healthcare NHS Trust', 'england', 'trust', 'Buckinghamshire', 'HP7 0JD', '{}'),
  ('RWY', 'RWY', 'Calderdale and Huddersfield NHS Foundation Trust', 'england', 'foundation_trust', 'Huddersfield', 'HD3 3EA', '{}'),
  ('RGT', 'RGT', 'Cambridge University Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Cambridge', 'CB2 0QQ', array['Addenbrooke''s', 'Rosie Hospital', 'CUH']),
  ('RT1', 'RT1', 'Cambridgeshire and Peterborough NHS Foundation Trust', 'england', 'foundation_trust', 'Cambridge', 'CB21 5EF', array['CPFT']),
  ('RV3', 'RV3', 'Central and North West London NHS Foundation Trust', 'england', 'foundation_trust', 'North London', 'NW1 3AX', array['CNWL']),
  ('RYX', 'RYX', 'Central London Community Healthcare NHS Trust', 'england', 'trust', 'North London', 'NW1 5JD', array['CLCH']),
  ('RQM', 'RQM', 'Chelsea and Westminster Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'South West London', 'SW10 9NH', '{}'),
  ('RXA', 'RXA', 'Cheshire and Wirral Partnership NHS Foundation Trust', 'england', 'foundation_trust', 'Chester and Wirral', 'CH2 1BQ', '{}'),
  ('RFS', 'RFS', 'Chesterfield Royal Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Sheffield and South Yorkshire', 'S44 5BL', '{}'),
  ('RJ8', 'RJ8', 'Cornwall Partnership NHS Foundation Trust', 'england', 'foundation_trust', 'Plymouth and Cornwall', 'PL31 2QN', '{}'),
  ('RJR', 'RJR', 'Countess of Chester Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Chester and Wirral', 'CH2 1UL', '{}'),
  ('RXP', 'RXP', 'County Durham and Darlington NHS Foundation Trust', 'england', 'foundation_trust', 'Darlington', 'DL3 6HX', '{}'),
  ('RYG', 'RYG', 'Coventry and Warwickshire Partnership NHS Trust', 'england', 'trust', 'Coventry and Warwickshire', 'CV6 6NY', '{}'),
  ('RJ6', 'RJ6', 'Croydon Health Services NHS Trust', 'england', 'trust', 'Croydon', 'CR7 7YE', '{}'),
  ('RX4', 'RX4', 'Cumbria, Northumberland, Tyne and Wear NHS Foundation Trust', 'england', 'foundation_trust', 'Newcastle and Tyneside', 'NE3 3XT', array['CNTW']),
  ('RN7', 'RN7', 'Dartford and Gravesham NHS Trust', 'england', 'trust', 'Dartford', 'DA2 8DA', '{}'),
  ('RY8', 'RY8', 'Derbyshire Community Health Services NHS Foundation Trust', 'england', 'foundation_trust', 'Sheffield and South Yorkshire', 'S42 7JE', '{}'),
  ('RXM', 'RXM', 'Derbyshire Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Derby', 'DE22 3LZ', '{}'),
  ('RWV', 'RWV', 'Devon Partnership NHS Trust', 'england', 'trust', 'Exeter', 'EX2 5AF', '{}'),
  ('RP5', 'RP5', 'Doncaster and Bassetlaw Teaching Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Doncaster and Grimsby', 'DN2 5LT', '{}'),
  ('RBD', 'RBD', 'Dorset County Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Dorchester', 'DT1 2JY', '{}'),
  ('RDY', 'RDY', 'Dorset Healthcare University NHS Foundation Trust', 'england', 'foundation_trust', 'Bournemouth and Poole', 'BH17 0RB', '{}'),
  ('RWH', 'RWH', 'East and North Hertfordshire Teaching NHS Trust', 'england', 'trust', 'Stevenage', 'SG1 4AB', '{}'),
  ('RJN', 'RJN', 'East Cheshire NHS Trust', 'england', 'trust', 'Stockport and Macclesfield', 'SK10 3BL', '{}'),
  ('RVV', 'RVV', 'East Kent Hospitals University NHS Foundation Trust', 'england', 'foundation_trust', 'Canterbury', 'CT1 3NG', '{}'),
  ('RXR', 'RXR', 'East Lancashire Hospitals NHS Trust', 'england', 'trust', 'Blackburn', 'BB2 3HH', array['Royal Blackburn', 'Burnley General']),
  ('RWK', 'RWK', 'East London NHS Foundation Trust', 'england', 'foundation_trust', 'East London', 'E1 8DE', array['ELFT']),
  ('RX9', 'RX9', 'East Midlands Ambulance Service NHS Trust', 'england', 'ambulance_trust', 'Nottingham', 'NG8 6PY', array['EMAS']),
  ('RYC', 'RYC', 'East of England Ambulance Service NHS Trust', 'england', 'ambulance_trust', 'Stevenage', 'SG8 6NA', array['EEAST']),
  ('RY3', 'RY3', 'East of England Community Health and Care NHS Trust', 'england', 'trust', 'Norwich and Norfolk', 'NR2 3TU', array['Cambridgeshire Community Services', 'Norfolk Community Health and Care']),
  ('RDE', 'RDE', 'East Suffolk and North Essex NHS Foundation Trust', 'england', 'foundation_trust', 'Colchester', 'CO4 5JL', array['ESNEFT', 'Ipswich Hospital', 'Colchester Hospital']),
  ('RXC', 'RXC', 'East Sussex Healthcare NHS Trust', 'england', 'trust', 'Tunbridge Wells and Hastings', 'TN37 7PT', '{}'),
  ('RVR', 'RVR', 'Epsom and St Helier University Hospitals NHS Trust', 'england', 'trust', 'Sutton', 'SM5 1AA', '{}'),
  ('R1L', 'R1L', 'Essex Partnership University NHS Foundation Trust', 'england', 'foundation_trust', 'Southend and south Essex', 'SS11 7XX', array['EPUT']),
  ('RDU', 'RDU', 'Frimley Health NHS Foundation Trust', 'england', 'foundation_trust', 'Guildford', 'GU16 7UJ', array['Wexham Park', 'Frimley Park']),
  ('RR7', 'RR7', 'Gateshead Health NHS Foundation Trust', 'england', 'foundation_trust', 'Newcastle and Tyneside', 'NE9 6SX', '{}'),
  ('RLT', 'RLT', 'George Eliot Hospital NHS Trust', 'england', 'trust', 'Coventry and Warwickshire', 'CV10 7DJ', '{}'),
  ('RTQ', 'RTQ', 'Gloucestershire Health and Care NHS Foundation Trust', 'england', 'foundation_trust', 'Gloucestershire', 'GL3 4AW', '{}'),
  ('RTE', 'RTE', 'Gloucestershire Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Gloucestershire', 'GL53 7AN', '{}'),
  ('RP4', 'RP4', 'Great Ormond Street Hospital for Children NHS Foundation Trust', 'england', 'foundation_trust', 'London', 'WC1N 3JH', array['GOSH']),
  ('RN3', 'RN3', 'Great Western Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Swindon', 'SN3 6BB', '{}'),
  ('RXV', 'RXV', 'Greater Manchester Mental Health NHS Foundation Trust', 'england', 'foundation_trust', 'Manchester', 'M25 3BL', array['GMMH']),
  ('RJ1', 'RJ1', 'Guy''s and St Thomas'' NHS Foundation Trust', 'england', 'foundation_trust', 'South London', 'SE1 7EH', array['Guy''s', 'St Thomas''', 'GSTT', 'Evelina', 'Royal Brompton', 'Harefield']),
  ('RW1', 'RW1', 'Hampshire and Isle of Wight Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Southampton', 'SO40 2RZ', array['Southern Health', 'Solent']),
  ('RN5', 'RN5', 'Hampshire Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Reading and Berkshire', 'RG24 9NA', '{}'),
  ('RCD', 'RCD', 'Harrogate and District NHS Foundation Trust', 'england', 'foundation_trust', 'Harrogate', 'HG2 7SX', '{}'),
  ('R1A', 'R1A', 'Herefordshire and Worcestershire Health and Care NHS Trust', 'england', 'trust', 'Worcester', 'WR5 1JR', '{}'),
  ('RY4', 'RY4', 'Hertfordshire Community NHS Trust', 'england', 'trust', 'Hertfordshire', 'AL7 1BW', '{}'),
  ('RWR', 'RWR', 'Hertfordshire Partnership University NHS Foundation Trust', 'england', 'foundation_trust', 'Hertfordshire', 'AL10 8YE', '{}'),
  ('RQX', 'RQX', 'Homerton Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'East London', 'E9 6SR', '{}'),
  ('RWA', 'RWA', 'Hull University Teaching Hospitals NHS Trust', 'england', 'trust', 'Hull', 'HU3 2JZ', array['Hull Royal', 'Castle Hill']),
  ('RV9', 'RV9', 'Humber Teaching NHS Foundation Trust', 'england', 'foundation_trust', 'Hull', 'HU10 6ED', '{}'),
  ('RYJ', 'RYJ', 'Imperial College Healthcare NHS Trust', 'england', 'trust', 'London', 'W2 1BL', array['St Mary''s', 'Charing Cross', 'Hammersmith Hospital']),
  ('R1F', 'R1F', 'Isle of Wight NHS Trust', 'england', 'trust', 'Portsmouth and Isle of Wight', 'PO30 5TG', '{}'),
  ('RGP', 'RGP', 'James Paget University Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Norwich and Norfolk', 'NR31 6LA', '{}'),
  ('RXY', 'RXY', 'Kent and Medway Mental Health NHS Trust', 'england', 'trust', 'Maidstone and Medway', 'ME16 9PH', '{}'),
  ('RYY', 'RYY', 'Kent Community Health NHS Foundation Trust', 'england', 'foundation_trust', 'Tunbridge Wells and Hastings', 'TN25 4AZ', '{}'),
  ('RNQ', 'RNQ', 'Kettering General Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Northamptonshire', 'NN16 8UZ', '{}'),
  ('RJZ', 'RJZ', 'King''s College Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'South London', 'SE5 9RS', '{}'),
  ('RAX', 'RAX', 'Kingston and Richmond NHS Foundation Trust', 'england', 'foundation_trust', 'Kingston and Surrey', 'KT2 7QB', array['Kingston Hospital', 'Hounslow and Richmond']),
  ('RW5', 'RW5', 'Lancashire and South Cumbria NHS Foundation Trust', 'england', 'foundation_trust', 'Preston', 'PR5 6AW', '{}'),
  ('RXN', 'RXN', 'Lancashire Teaching Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Preston', 'PR2 9HT', array['Royal Preston', 'Chorley']),
  ('RGD', 'RGD', 'Leeds and York Partnership NHS Foundation Trust', 'england', 'foundation_trust', 'Leeds', 'LS7 3JX', '{}'),
  ('RY6', 'RY6', 'Leeds Community Healthcare NHS Trust', 'england', 'trust', 'Leeds', 'LS11 0DL', array['LCH']),
  ('RR8', 'RR8', 'Leeds Teaching Hospitals NHS Trust', 'england', 'trust', 'Leeds', 'LS9 7TF', array['LTHT', 'St James''s', 'Leeds General Infirmary', 'LGI']),
  ('RT5', 'RT5', 'Leicestershire Partnership NHS Trust', 'england', 'trust', 'Leicester', 'LE3 8RA', '{}'),
  ('RJ2', 'RJ2', 'Lewisham and Greenwich NHS Trust', 'england', 'trust', 'South London', 'SE13 6LH', '{}'),
  ('RY5', 'RY5', 'Lincolnshire Community Health Services NHS Trust', 'england', 'trust', 'Lincoln', 'LN5 7JH', '{}'),
  ('RP7', 'RP7', 'Lincolnshire Partnership NHS Foundation Trust', 'england', 'foundation_trust', 'Lincoln', 'LN1 1FS', '{}'),
  ('RBQ', 'RBQ', 'Liverpool Heart and Chest Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Liverpool', 'L14 3PE', '{}'),
  ('REM', 'REM', 'Liverpool University Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Liverpool', 'L7 8XP', array['LUHFT', 'Aintree', 'Royal Liverpool', 'Broadgreen']),
  ('REP', 'REP', 'Liverpool Women''s NHS Foundation Trust', 'england', 'foundation_trust', 'Liverpool', 'L8 7SS', '{}'),
  ('RRU', 'RRU', 'London Ambulance Service NHS Trust', 'england', 'ambulance_trust', 'South London', 'SE1 8SD', array['LAS']),
  ('R1K', 'R1K', 'London North West University Healthcare NHS Trust', 'england', 'trust', 'North West London', 'HA1 3UJ', '{}'),
  ('RWF', 'RWF', 'Maidstone and Tunbridge Wells NHS Trust', 'england', 'trust', 'Maidstone and Medway', 'ME16 9QQ', '{}'),
  ('R0A', 'R0A', 'Manchester University NHS Foundation Trust', 'england', 'foundation_trust', 'Manchester', 'M13 9WL', array['MFT', 'Manchester Royal Infirmary', 'Wythenshawe', 'North Manchester']),
  ('RPA', 'RPA', 'Medway NHS Foundation Trust', 'england', 'foundation_trust', 'Maidstone and Medway', 'ME7 5NY', '{}'),
  ('RBN', 'RBN', 'Mersey and West Lancashire Teaching Hospitals NHS Trust', 'england', 'trust', 'Liverpool', 'L35 5DR', array['MWL', 'Whiston', 'St Helens', 'Southport and Ormskirk']),
  ('RW4', 'RW4', 'Mersey Care NHS Foundation Trust', 'england', 'foundation_trust', 'Liverpool', 'L34 1PJ', '{}'),
  ('RAJ', 'RAJ', 'Mid and South Essex NHS Foundation Trust', 'england', 'foundation_trust', 'Southend and south Essex', 'SS0 0RY', array['MSE', 'Basildon', 'Broomfield', 'Southend']),
  ('RBT', 'RBT', 'Mid Cheshire Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Crewe', 'CW1 4QJ', '{}'),
  ('RXF', 'RXF', 'Mid Yorkshire Teaching NHS Trust', 'england', 'trust', 'Wakefield', 'WF1 4DG', array['Pinderfields', 'Dewsbury', 'Pontefract']),
  ('RRE', 'RRE', 'Midlands Partnership University NHS Foundation Trust', 'england', 'foundation_trust', 'Stoke and Staffordshire', 'ST16 3SR', array['MPFT']),
  ('RD8', 'RD8', 'Milton Keynes University Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Milton Keynes', 'MK6 5LD', '{}'),
  ('RP6', 'RP6', 'Moorfields Eye Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'London', 'EC1V 2PD', '{}'),
  ('RM1', 'RM1', 'Norfolk and Norwich University Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Norwich and Norfolk', 'NR4 7UY', '{}'),
  ('RMY', 'RMY', 'Norfolk and Suffolk NHS Foundation Trust', 'england', 'foundation_trust', 'Norwich and Norfolk', 'NR1 2DH', array['NSFT']),
  ('RWW', 'RWW', 'North Cheshire and Mersey NHS Foundation Trust', 'england', 'foundation_trust', 'Warrington', 'WA5 1QG', array['Warrington and Halton', 'Bridgewater Community']),
  ('RNN', 'RNN', 'North Cumbria Integrated Care NHS Foundation Trust', 'england', 'foundation_trust', 'Cumbria', 'CA2 7HY', '{}'),
  ('RX6', 'RX6', 'North East Ambulance Service NHS Foundation Trust', 'england', 'ambulance_trust', 'Newcastle and Tyneside', 'NE15 8NY', array['NEAS']),
  ('RAT', 'RAT', 'North East London NHS Foundation Trust', 'england', 'foundation_trust', 'Ilford', 'IG3 8XJ', array['NELFT']),
  ('G6V2S', 'G6V2S', 'North London NHS Foundation Trust', 'england', 'foundation_trust', 'North London', 'NW1 0PE', array['NLFT', 'Tavistock and Portman', 'Camden and Islington', 'Barnet, Enfield and Haringey']),
  ('RLY', 'RLY', 'North Staffordshire Combined Healthcare NHS Trust', 'england', 'trust', 'Stoke and Staffordshire', 'ST4 8HH', '{}'),
  ('RVW', 'RVW', 'North Tees and Hartlepool NHS Foundation Trust', 'england', 'foundation_trust', 'Teesside', 'TS24 9AH', '{}'),
  ('RX7', 'RX7', 'North West Ambulance Service NHS Trust', 'england', 'ambulance_trust', 'Bolton', 'BL1 5DD', array['NWAS']),
  ('RGN', 'RGN', 'North West Anglia NHS Foundation Trust', 'england', 'foundation_trust', 'Peterborough and King''s Lynn', 'PE3 9GZ', '{}'),
  ('RNS', 'RNS', 'Northampton General Hospital NHS Trust', 'england', 'trust', 'Northamptonshire', 'NN1 5BD', '{}'),
  ('RP1', 'RP1', 'Northamptonshire Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Northamptonshire', 'NN15 7PW', '{}'),
  ('RM3', 'RM3', 'Northern Care Alliance NHS Foundation Trust', 'england', 'foundation_trust', 'Manchester', 'M6 8HD', array['NCA', 'Salford Royal', 'Oldham', 'Fairfield', 'Rochdale']),
  ('RJL', 'RJL', 'Northern Lincolnshire and Goole NHS Foundation Trust', 'england', 'foundation_trust', 'Doncaster and Grimsby', 'DN33 2BA', '{}'),
  ('RTF', 'RTF', 'Northumbria Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Newcastle and Tyneside', 'NE29 8NH', '{}'),
  ('RX1', 'RX1', 'Nottingham University Hospitals NHS Trust', 'england', 'trust', 'Nottingham', 'NG7 2UH', array['NUH', 'Queen''s Medical Centre', 'QMC', 'Nottingham City Hospital']),
  ('RHA', 'RHA', 'Nottinghamshire Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Nottingham', 'NG3 6AA', '{}'),
  ('K0N6A', 'K0N6A', 'Online NHS Trust', 'england', 'trust', 'South London', 'SE1 8UG', array['NHS Online']),
  ('RNU', 'RNU', 'Oxford Health NHS Foundation Trust', 'england', 'foundation_trust', 'Oxford', 'OX4 4XN', '{}'),
  ('RTH', 'RTH', 'Oxford University Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Oxford', 'OX3 9DU', array['OUH', 'John Radcliffe', 'JR', 'Churchill Hospital', 'Nuffield Orthopaedic']),
  ('RPG', 'RPG', 'Oxleas NHS Foundation Trust', 'england', 'foundation_trust', 'Dartford', 'DA2 7WG', '{}'),
  ('RT2', 'RT2', 'Pennine Care NHS Foundation Trust', 'england', 'foundation_trust', 'Ashton-under-Lyne', 'OL6 7SR', '{}'),
  ('RHU', 'RHU', 'Portsmouth Hospitals University NHS Trust', 'england', 'trust', 'Portsmouth and Isle of Wight', 'PO6 3LY', '{}'),
  ('RCX', 'RCX', 'The Queen Elizabeth Hospital, King''s Lynn, NHS Foundation Trust', 'england', 'foundation_trust', 'Peterborough and King''s Lynn', 'PE30 4ET', '{}'),
  ('RPC', 'RPC', 'Queen Victoria Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Redhill and Crawley', 'RH19 3DZ', '{}'),
  ('RXE', 'RXE', 'Rotherham Doncaster and South Humber NHS Foundation Trust', 'england', 'foundation_trust', 'Doncaster and Grimsby', 'DN4 8QN', array['RDaSH']),
  ('RHW', 'RHW', 'Royal Berkshire NHS Foundation Trust', 'england', 'foundation_trust', 'Reading and Berkshire', 'RG1 5AN', '{}'),
  ('REF', 'REF', 'Royal Cornwall Hospitals NHS Trust', 'england', 'trust', 'Truro', 'TR1 3LJ', array['Treliske', 'RCHT']),
  ('RH8', 'RH8', 'Royal Devon University Healthcare NHS Foundation Trust', 'england', 'foundation_trust', 'Exeter', 'EX2 5DW', array['Royal Devon and Exeter', 'North Devon', 'Barnstaple']),
  ('RAL', 'RAL', 'Royal Free London NHS Foundation Trust', 'england', 'foundation_trust', 'North London', 'NW3 2QG', array['RFL', 'Barnet Hospital', 'Chase Farm', 'North Middlesex']),
  ('RAN', 'RAN', 'Royal National Orthopaedic Hospital NHS Trust', 'england', 'trust', 'North West London', 'HA7 4LP', '{}'),
  ('RGM', 'RGM', 'Royal Papworth Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Cambridge', 'CB2 0AY', '{}'),
  ('RA2', 'RA2', 'Royal Surrey NHS Foundation Trust', 'england', 'foundation_trust', 'Guildford', 'GU2 7XX', '{}'),
  ('RD1', 'RD1', 'Royal United Hospitals Bath NHS Foundation Trust', 'england', 'foundation_trust', 'Bath', 'BA1 3NG', '{}'),
  ('RNZ', 'RNZ', 'Salisbury NHS Foundation Trust', 'england', 'foundation_trust', 'Salisbury', 'SP2 8BJ', '{}'),
  ('RXK', 'RXK', 'Sandwell and West Birmingham Hospitals NHS Trust', 'england', 'trust', 'Birmingham', 'B66 2QT', array['Midland Metropolitan', 'City Hospital', 'Sandwell General']),
  ('RCU', 'RCU', 'Sheffield Children''s NHS Foundation Trust', 'england', 'foundation_trust', 'Sheffield and South Yorkshire', 'S10 2TH', '{}'),
  ('TAH', 'TAH', 'Sheffield Health Partnership University NHS Foundation Trust', 'england', 'foundation_trust', 'Sheffield and South Yorkshire', 'S4 7QQ', array['Sheffield Health and Social Care', 'SHSC']),
  ('RHQ', 'RHQ', 'Sheffield Teaching Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Sheffield and South Yorkshire', 'S5 7AU', array['STH', 'Northern General', 'Royal Hallamshire']),
  ('RK5', 'RK5', 'Sherwood Forest Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Nottingham', 'NG17 4JL', '{}'),
  ('R1D', 'R1D', 'Shropshire Community Health NHS Trust', 'england', 'trust', 'Shrewsbury', 'SY2 6FG', '{}'),
  ('RH5', 'RH5', 'Somerset NHS Foundation Trust', 'england', 'foundation_trust', 'Somerset', 'TA1 5DA', array['Musgrove Park', 'Yeovil']),
  ('RYE', 'RYE', 'South Central Ambulance Service NHS Foundation Trust', 'england', 'ambulance_trust', 'Oxford', 'OX26 6HR', array['SCAS']),
  ('RYD', 'RYD', 'South East Coast Ambulance Service NHS Foundation Trust', 'england', 'ambulance_trust', 'Redhill and Crawley', 'RH10 9BG', array['SECAmb']),
  ('RV5', 'RV5', 'South London and Maudsley NHS Foundation Trust', 'england', 'foundation_trust', 'South London', 'BR3 3BX', array['SLaM', 'Maudsley', 'Bethlem']),
  ('RTR', 'RTR', 'South Tees Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Teesside', 'TS4 3BW', array['James Cook']),
  ('R0B', 'R0B', 'South Tyneside and Sunderland NHS Foundation Trust', 'england', 'foundation_trust', 'Sunderland', 'SR4 7TP', '{}'),
  ('RJC', 'RJC', 'South Warwickshire University NHS Foundation Trust', 'england', 'foundation_trust', 'Coventry and Warwickshire', 'CV34 5BW', '{}'),
  ('RQY', 'RQY', 'South West London and St George''s Mental Health NHS Trust', 'england', 'trust', 'South West London', 'SW17 7DJ', '{}'),
  ('RXG', 'RXG', 'South West Yorkshire Partnership Teaching NHS Foundation Trust', 'england', 'foundation_trust', 'Wakefield', 'WF1 3SP', array['SWYPFT']),
  ('RYF', 'RYF', 'South Western Ambulance Service NHS Foundation Trust', 'england', 'ambulance_trust', 'Exeter', 'EX2 7HY', array['SWASFT']),
  ('RJ7', 'RJ7', 'St George''s University Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'South West London', 'SW17 0QT', array['St George''s Tooting']),
  ('RWJ', 'RWJ', 'Stockport NHS Foundation Trust', 'england', 'foundation_trust', 'Stockport and Macclesfield', 'SK2 7JE', '{}'),
  ('RXX', 'RXX', 'Surrey and Borders Partnership NHS Foundation Trust', 'england', 'foundation_trust', 'Kingston and Surrey', 'KT22 7AD', '{}'),
  ('RTP', 'RTP', 'Surrey and Sussex Healthcare NHS Trust', 'england', 'trust', 'Redhill and Crawley', 'RH1 5RH', '{}'),
  ('RDR', 'RDR', 'Sussex Community NHS Foundation Trust', 'england', 'foundation_trust', 'Brighton and Sussex coast', 'BN2 3EW', '{}'),
  ('RX2', 'RX2', 'Sussex Partnership NHS Foundation Trust', 'england', 'foundation_trust', 'Brighton and Sussex coast', 'BN13 3EP', '{}'),
  ('RMP', 'RMP', 'Tameside and Glossop Integrated Care NHS Foundation Trust', 'england', 'foundation_trust', 'Ashton-under-Lyne', 'OL6 9RW', '{}'),
  ('RX3', 'RX3', 'Tees, Esk and Wear Valleys NHS Foundation Trust', 'england', 'foundation_trust', 'Darlington', 'DL2 2TS', array['TEWV']),
  ('RBV', 'RBV', 'The Christie NHS Foundation Trust', 'england', 'foundation_trust', 'Manchester', 'M20 4BX', '{}'),
  ('REN', 'REN', 'The Clatterbridge Cancer Centre NHS Foundation Trust', 'england', 'foundation_trust', 'Chester and Wirral', 'CH63 4JY', '{}'),
  ('RNA', 'RNA', 'The Dudley Group NHS Foundation Trust', 'england', 'foundation_trust', 'Dudley', 'DY1 2HQ', '{}'),
  ('RAS', 'RAS', 'The Hillingdon Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'West London', 'UB8 3NN', '{}'),
  ('RTD', 'RTD', 'The Newcastle upon Tyne Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Newcastle and Tyneside', 'NE7 7DN', array['Freeman', 'Royal Victoria Infirmary', 'RVI']),
  ('RQW', 'RQW', 'The Princess Alexandra Hospital NHS Trust', 'england', 'trust', 'Essex', 'CM20 1QX', '{}'),
  ('RL1', 'RL1', 'The Robert Jones and Agnes Hunt Orthopaedic Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Shrewsbury', 'SY10 7AG', '{}'),
  ('RFR', 'RFR', 'The Rotherham NHS Foundation Trust', 'england', 'foundation_trust', 'Sheffield and South Yorkshire', 'S60 2UD', '{}'),
  ('RPY', 'RPY', 'The Royal Marsden NHS Foundation Trust', 'england', 'foundation_trust', 'South West London', 'SW3 6JJ', '{}'),
  ('RRJ', 'RRJ', 'The Royal Orthopaedic Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Birmingham', 'B31 2AP', '{}'),
  ('RL4', 'RL4', 'The Royal Wolverhampton NHS Trust', 'england', 'trust', 'Wolverhampton', 'WV10 0QP', '{}'),
  ('RXW', 'RXW', 'The Shrewsbury and Telford Hospital NHS Trust', 'england', 'trust', 'Shrewsbury', 'SY3 8XQ', '{}'),
  ('RET', 'RET', 'The Walton Centre NHS Foundation Trust', 'england', 'foundation_trust', 'Liverpool', 'L9 7LJ', '{}'),
  ('RA9', 'RA9', 'Torbay and South Devon NHS Foundation Trust', 'england', 'foundation_trust', 'Torbay', 'TQ2 7AA', '{}'),
  ('RWD', 'RWD', 'United Lincolnshire Teaching Hospitals NHS Trust', 'england', 'trust', 'Lincoln', 'LN2 5QY', '{}'),
  ('RRV', 'RRV', 'University College London Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'North London', 'NW1 2PG', array['UCLH', 'UCH']),
  ('RHM', 'RHM', 'University Hospital Southampton NHS Foundation Trust', 'england', 'foundation_trust', 'Southampton', 'SO16 6YD', array['UHS', 'Southampton General']),
  ('RRK', 'RRK', 'University Hospitals Birmingham NHS Foundation Trust', 'england', 'foundation_trust', 'Birmingham', 'B15 2GW', array['UHB', 'Queen Elizabeth Birmingham', 'Heartlands', 'Good Hope']),
  ('RKB', 'RKB', 'University Hospitals Coventry and Warwickshire NHS Trust', 'england', 'trust', 'Coventry and Warwickshire', 'CV2 2DX', array['UHCW', 'Walsgrave']),
  ('R0D', 'R0D', 'University Hospitals Dorset NHS Foundation Trust', 'england', 'foundation_trust', 'Bournemouth and Poole', 'BH15 2JB', '{}'),
  ('RTG', 'RTG', 'University Hospitals of Derby and Burton NHS Foundation Trust', 'england', 'foundation_trust', 'Derby', 'DE22 3NE', array['UHDB', 'Royal Derby', 'Queen''s Hospital Burton']),
  ('RWE', 'RWE', 'University Hospitals of Leicester NHS Trust', 'england', 'trust', 'Leicester', 'LE1 5WW', array['UHL', 'Leicester Royal Infirmary', 'Glenfield']),
  ('RTX', 'RTX', 'University Hospitals of Morecambe Bay NHS Foundation Trust', 'england', 'foundation_trust', 'Kendal and Lancaster', 'LA9 7RG', '{}'),
  ('RJE', 'RJE', 'University Hospitals of North Midlands NHS Trust', 'england', 'trust', 'Stoke and Staffordshire', 'ST4 6QG', array['UHNM', 'Royal Stoke']),
  ('RK9', 'RK9', 'University Hospitals Plymouth NHS Trust', 'england', 'trust', 'Plymouth and Cornwall', 'PL6 8DH', array['Derriford']),
  ('RYR', 'RYR', 'University Hospitals Sussex NHS Foundation Trust', 'england', 'foundation_trust', 'Brighton and Sussex coast', 'BN11 2DH', array['Royal Sussex County', 'Worthing', 'St Richard''s', 'Western Sussex']),
  ('RBK', 'RBK', 'Walsall Healthcare NHS Trust', 'england', 'trust', 'Walsall', 'WS2 9PS', '{}'),
  ('RWG', 'RWG', 'West Hertfordshire Teaching Hospitals NHS Trust', 'england', 'trust', 'Watford', 'WD18 0HB', '{}'),
  ('RKL', 'RKL', 'West London NHS Trust', 'england', 'trust', 'West London', 'UB2 4SD', '{}'),
  ('RYA', 'RYA', 'West Midlands Ambulance Service University NHS Foundation Trust', 'england', 'ambulance_trust', 'Dudley', 'DY5 1LX', array['WMAS']),
  ('RGR', 'RGR', 'West Suffolk NHS Foundation Trust', 'england', 'foundation_trust', 'Suffolk', 'IP33 2QZ', '{}'),
  ('RKE', 'RKE', 'Whittington Health NHS Trust', 'england', 'trust', 'North London', 'N19 5NF', '{}'),
  ('RY7', 'RY7', 'Wirral Community Health and Care NHS Foundation Trust', 'england', 'foundation_trust', 'Chester and Wirral', 'CH42 0LQ', '{}'),
  ('RBL', 'RBL', 'Wirral University Teaching Hospital NHS Foundation Trust', 'england', 'foundation_trust', 'Chester and Wirral', 'CH49 5PE', '{}'),
  ('RWP', 'RWP', 'Worcestershire Acute Hospitals NHS Trust', 'england', 'trust', 'Worcester', 'WR5 1DD', '{}'),
  ('RRF', 'RRF', 'Wrightington, Wigan and Leigh Teaching Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'Wigan', 'WN1 2NN', '{}'),
  ('RLQ', 'RLQ', 'Wye Valley NHS Trust', 'england', 'trust', 'Hereford', 'HR1 2ER', '{}'),
  ('RCB', 'RCB', 'York and Scarborough Teaching Hospitals NHS Foundation Trust', 'england', 'foundation_trust', 'York', 'YO31 8HE', array['York Hospital', 'Scarborough']),
  ('RX8', 'RX8', 'Yorkshire Ambulance Service NHS Trust', 'england', 'ambulance_trust', 'Wakefield', 'WF2 0XQ', array['YAS']),
  ('QOX', 'QOX', 'NHS Bath and North East Somerset, Swindon and Wiltshire Integrated Care Board', 'england', 'icb', 'Swindon', 'SN15 1GG', array['BSW']),
  ('QHL', 'QHL', 'NHS Birmingham and Solihull Integrated Care Board', 'england', 'icb', 'Birmingham', 'B1 1TT', '{}'),
  ('QUA', 'QUA', 'NHS Black Country Integrated Care Board', 'england', 'icb', 'Wolverhampton', 'WV1 1SD', '{}'),
  ('QUY', 'QUY', 'NHS Bristol, North Somerset and South Gloucestershire Integrated Care Board', 'england', 'icb', 'Bristol', 'BS1 6AG', array['BNSSG']),
  ('S1Y5D', 'S1Y5D', 'NHS Central East Integrated Care Board', 'england', 'icb', 'Cambridge', 'CB7 4EA', array['Bedfordshire, Luton and Milton Keynes', 'BLMK', 'Cambridgeshire and Peterborough ICB', 'Hertfordshire and West Essex']),
  ('QYG', 'QYG', 'NHS Cheshire and Merseyside Integrated Care Board', 'england', 'icb', 'Warrington', 'WA1 1QY', '{}'),
  ('QT6', 'QT6', 'NHS Cornwall and the Isles of Scilly Integrated Care Board', 'england', 'icb', 'Plymouth and Cornwall', 'PL31 2FR', '{}'),
  ('QWU', 'QWU', 'NHS Coventry and Warwickshire Integrated Care Board', 'england', 'icb', 'Coventry and Warwickshire', 'CV34 4UL', '{}'),
  ('QJ2', 'QJ2', 'NHS Derby and Derbyshire Integrated Care Board', 'england', 'icb', 'Derby', 'DE1 2FS', '{}'),
  ('QJK', 'QJK', 'NHS Devon Integrated Care Board', 'england', 'icb', 'Exeter', 'EX2 5AZ', '{}'),
  ('QVV', 'QVV', 'NHS Dorset Integrated Care Board', 'england', 'icb', 'Dorchester', 'DT1 1TS', '{}'),
  ('D7T5G', 'D7T5G', 'NHS Essex Integrated Care Board', 'england', 'icb', 'Essex', 'CM1 1QH', array['Mid and South Essex ICB', 'Hertfordshire and West Essex', 'Suffolk and North East Essex']),
  ('QR1', 'QR1', 'NHS Gloucestershire Integrated Care Board', 'england', 'icb', 'Gloucestershire', 'GL1 2TG', '{}'),
  ('QOP', 'QOP', 'NHS Greater Manchester Integrated Care Board', 'england', 'icb', 'Manchester', 'M1 6EU', array['GM']),
  ('QRL', 'QRL', 'NHS Hampshire and Isle of Wight Integrated Care Board', 'england', 'icb', 'Southampton', 'SO50 5PB', '{}'),
  ('QGH', 'QGH', 'NHS Herefordshire and Worcestershire Integrated Care Board', 'england', 'icb', 'Worcester', 'WR3 7NS', '{}'),
  ('QOQ', 'QOQ', 'NHS Humber and North Yorkshire Integrated Care Board', 'england', 'icb', 'Hull', 'HU10 6DT', '{}'),
  ('QKS', 'QKS', 'NHS Kent and Medway Integrated Care Board', 'england', 'icb', 'Maidstone and Medway', 'ME15 6NB', '{}'),
  ('QE1', 'QE1', 'NHS Lancashire and South Cumbria Integrated Care Board', 'england', 'icb', 'Preston', 'PR1 8XB', '{}'),
  ('QK1', 'QK1', 'NHS Leicester, Leicestershire and Rutland Integrated Care Board', 'england', 'icb', 'Leicester', 'LE3 8TB', '{}'),
  ('QJM', 'QJM', 'NHS Lincolnshire Integrated Care Board', 'england', 'icb', 'Lincoln', 'LN5 7LH', '{}'),
  ('T6Y0W', 'T6Y0W', 'NHS Norfolk and Suffolk Integrated Care Board', 'england', 'icb', 'Norwich and Norfolk', 'NR1 2DH', array['Norfolk and Waveney', 'Suffolk and North East Essex']),
  ('QHM', 'QHM', 'NHS North East and North Cumbria Integrated Care Board', 'england', 'icb', 'Sunderland', 'SR5 3XB', array['NENC']),
  ('QMF', 'QMF', 'NHS North East London Integrated Care Board', 'england', 'icb', 'East London', 'E15 1DA', array['NEL']),
  ('QPM', 'QPM', 'NHS Northamptonshire Integrated Care Board', 'england', 'icb', 'Northamptonshire', 'NN15 6EY', '{}'),
  ('QT1', 'QT1', 'NHS Nottingham and Nottinghamshire Integrated Care Board', 'england', 'icb', 'Nottingham', 'NG5 6DA', '{}'),
  ('QOC', 'QOC', 'NHS Shropshire, Telford and Wrekin Integrated Care Board', 'england', 'icb', 'Telford', 'TF1 1LX', '{}'),
  ('QSL', 'QSL', 'NHS Somerset Integrated Care Board', 'england', 'icb', 'Somerset', 'TA6 4RN', '{}'),
  ('QKK', 'QKK', 'NHS South East London Integrated Care Board', 'england', 'icb', 'South London', 'SE1 2QH', array['SEL']),
  ('QWE', 'QWE', 'NHS South West London Integrated Care Board', 'england', 'icb', 'South West London', 'SW19 1RH', array['SWL']),
  ('QF7', 'QF7', 'NHS South Yorkshire Integrated Care Board', 'england', 'icb', 'Sheffield and South Yorkshire', 'S1 3FG', '{}'),
  ('QNC', 'QNC', 'NHS Staffordshire and Stoke-on-Trent Integrated Care Board', 'england', 'icb', 'Stoke and Staffordshire', 'ST16 2LP', '{}'),
  ('S9B9J', 'S9B9J', 'NHS Surrey and Sussex Integrated Care Board', 'england', 'icb', 'Brighton and Sussex coast', 'BN7 2FZ', array['Surrey Heartlands', 'Sussex ICB', 'Frimley ICB']),
  ('S0E4D', 'S0E4D', 'NHS Thames Valley Integrated Care Board', 'england', 'icb', 'Oxford', 'OX4 2PG', array['Buckinghamshire, Oxfordshire and Berkshire West', 'BOB', 'Frimley ICB']),
  ('Z9B2Z', 'Z9B2Z', 'NHS West and North London Integrated Care Board', 'england', 'icb', 'North London', 'NW1 5JD', array['North Central London', 'NCL', 'North West London', 'NWL']),
  ('QWO', 'QWO', 'NHS West Yorkshire Integrated Care Board', 'england', 'icb', 'Bradford', 'BD1 4AS', '{}'),
  ('X26', 'X26', 'NHS England', 'england', 'national_body', 'Leeds', 'LS1 4AP', array['NHS Digital', 'Health Education England']),
  ('X36', 'X36', 'UK Health Security Agency', 'england', 'national_body', 'East London', 'E14 5EA', array['UKHSA']),
  ('Z1E5K', 'Z1E5K', 'Health Services Safety Investigations Body', 'england', 'national_body', 'Reading and Berkshire', 'RG1 7EB', array['HSSIB']),
  ('ENG-NHS-BLOOD-AND-TRANSPLANT', null, 'NHS Blood and Transplant', 'england', 'national_body', null, null, array['NHSBT']),
  ('ENG-NHS-BUSINESS-SERVICES-AUTHORITY', null, 'NHS Business Services Authority', 'england', 'national_body', null, null, array['NHSBSA']),
  ('ENG-NHS-COUNTER-FRAUD-AUTHORITY', null, 'NHS Counter Fraud Authority', 'england', 'national_body', null, null, array['NHSCFA']),
  ('ENG-NHS-RESOLUTION', null, 'NHS Resolution', 'england', 'national_body', null, null, array['NHS Litigation Authority']),
  ('SCT-AYRSHIRE-AND-ARRAN', null, 'NHS Ayrshire and Arran', 'scotland', 'health_board', null, null, array['Crosshouse']),
  ('SCT-BORDERS', null, 'NHS Borders', 'scotland', 'health_board', null, null, '{}'),
  ('SCT-DUMFRIES-AND-GALLOWAY', null, 'NHS Dumfries and Galloway', 'scotland', 'health_board', null, null, '{}'),
  ('SCT-FIFE', null, 'NHS Fife', 'scotland', 'health_board', null, null, array['Victoria Hospital']),
  ('SCT-FORTH-VALLEY', null, 'NHS Forth Valley', 'scotland', 'health_board', null, null, array['Larbert']),
  ('SCT-GRAMPIAN', null, 'NHS Grampian', 'scotland', 'health_board', null, null, array['Aberdeen Royal Infirmary']),
  ('SCT-GREATER-GLASGOW-AND-CLYDE', null, 'NHS Greater Glasgow and Clyde', 'scotland', 'health_board', null, null, array['NHSGGC', 'GGC', 'Queen Elizabeth University Hospital', 'QEUH']),
  ('SCT-HIGHLAND', null, 'NHS Highland', 'scotland', 'health_board', null, null, array['Raigmore']),
  ('SCT-LANARKSHIRE', null, 'NHS Lanarkshire', 'scotland', 'health_board', null, null, array['Wishaw', 'Monklands', 'Hairmyres']),
  ('SCT-LOTHIAN', null, 'NHS Lothian', 'scotland', 'health_board', null, null, array['Edinburgh Royal Infirmary', 'Western General']),
  ('SCT-ORKNEY', null, 'NHS Orkney', 'scotland', 'health_board', null, null, '{}'),
  ('SCT-SHETLAND', null, 'NHS Shetland', 'scotland', 'health_board', null, null, '{}'),
  ('SCT-TAYSIDE', null, 'NHS Tayside', 'scotland', 'health_board', null, null, array['Ninewells', 'Perth Royal Infirmary', 'Dundee']),
  ('SCT-WESTERN-ISLES', null, 'NHS Western Isles', 'scotland', 'health_board', null, null, array['Eilean Siar']),
  ('SCT-PUBLIC-HEALTH-SCOTLAND', null, 'Public Health Scotland', 'scotland', 'national_body', null, null, array['PHS']),
  ('SCT-HEALTHCARE-IMPROVEMENT-SCOTLAND', null, 'Healthcare Improvement Scotland', 'scotland', 'national_body', null, null, array['HIS']),
  ('SCT-NHS-NATIONAL-WAITING-TIMES-CENTRE', null, 'NHS National Waiting Times Centre', 'scotland', 'national_body', null, null, array['Golden Jubilee']),
  ('SCT-NHS-24', null, 'NHS 24', 'scotland', 'national_body', null, null, '{}'),
  ('SCT-PUBLIC-SERVICES-DELIVERY-SCOTLAND', null, 'Public Services Delivery Scotland', 'scotland', 'national_body', null, null, array['NHS National Services Scotland', 'NSS', 'NHS Education for Scotland', 'NES', 'NHS Delivery']),
  ('SCT-SCOTTISH-AMBULANCE-SERVICE', null, 'Scottish Ambulance Service', 'scotland', 'national_body', null, null, array['SAS']),
  ('SCT-THE-STATE-HOSPITALS-BOARD-FOR-SCOTLAND', null, 'The State Hospitals Board for Scotland', 'scotland', 'national_body', null, null, array['Carstairs']),
  ('WAL-ANEURIN-BEVAN', null, 'Aneurin Bevan University Health Board', 'wales', 'health_board', null, null, array['ABUHB', 'Grange', 'Newport']),
  ('WAL-BETSI-CADWALADR', null, 'Betsi Cadwaladr University Health Board', 'wales', 'health_board', null, null, array['BCUHB', 'North Wales', 'Bangor', 'Wrexham']),
  ('WAL-CARDIFF-AND-VALE', null, 'Cardiff and Vale University Health Board', 'wales', 'health_board', null, null, array['CAVUHB', 'University Hospital of Wales']),
  ('WAL-CWM-TAF-MORGANNWG', null, 'Cwm Taf Morgannwg University Health Board', 'wales', 'health_board', null, null, array['CTMUHB', 'Prince Charles', 'Royal Glamorgan']),
  ('WAL-HYWEL-DDA', null, 'Hywel Dda University Health Board', 'wales', 'health_board', null, null, array['Carmarthen', 'Withybush', 'Bronglais']),
  ('WAL-POWYS', null, 'Powys Teaching Health Board', 'wales', 'health_board', null, null, array['PTHB']),
  ('WAL-SWANSEA-BAY', null, 'Swansea Bay University Health Board', 'wales', 'health_board', null, null, array['SBUHB', 'Morriston', 'Singleton']),
  ('RQF', 'RQF', 'Velindre University NHS Trust', 'wales', 'trust', null, null, array['Welsh Blood Service', 'Shared Services']),
  ('RT4', 'RT4', 'Welsh Ambulance Services University NHS Trust', 'wales', 'trust', null, null, array['WAST']),
  ('RYT', 'RYT', 'Public Health Wales NHS Trust', 'wales', 'trust', null, null, array['PHW']),
  ('WAL-DIGITAL-HEALTH-AND-CARE-WALES', null, 'Digital Health and Care Wales', 'wales', 'national_body', null, null, array['DHCW', 'NWIS']),
  ('WAL-HEALTH-EDUCATION-AND-IMPROVEMENT-WALES', null, 'Health Education and Improvement Wales', 'wales', 'national_body', null, null, array['HEIW']),
  ('NIR-BELFAST', null, 'Belfast Health and Social Care Trust', 'northern_ireland', 'hsc_trust', null, null, array['Royal Victoria', 'Mater']),
  ('NIR-NORTHERN', null, 'Northern Health and Social Care Trust', 'northern_ireland', 'hsc_trust', null, null, array['Antrim', 'Causeway']),
  ('NIR-SOUTH-EASTERN', null, 'South Eastern Health and Social Care Trust', 'northern_ireland', 'hsc_trust', null, null, array['Ulster Hospital']),
  ('NIR-SOUTHERN', null, 'Southern Health and Social Care Trust', 'northern_ireland', 'hsc_trust', null, null, array['Craigavon', 'Daisy Hill']),
  ('NIR-WESTERN', null, 'Western Health and Social Care Trust', 'northern_ireland', 'hsc_trust', null, null, array['Altnagelvin', 'Derry']),
  ('NIR-AMBULANCE', null, 'Northern Ireland Ambulance Service', 'northern_ireland', 'ambulance_trust', null, null, array['NIAS']);

-- 2. NHS email addresses ------------------------------------------------------------------------------
-- An address counts when its domain is one of these or below it (leedsth.nhs.uk is below nhs.uk;
-- evilnhs.net is not below nhs.net).
create table private.nhs_email_domains (
  domain text primary key check (domain = lower(domain) and domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  note text
);
alter table private.nhs_email_domains enable row level security;
revoke all on private.nhs_email_domains from public, anon, authenticated;
insert into private.nhs_email_domains (domain, note) values
  ('nhs.net', 'Shared mail, England'),
  ('nhs.uk', 'Trusts'' own domains, and wales.nhs.uk and scot.nhs.uk'),
  ('nhs.scot', 'NHS Scotland'),
  ('nhs.wales', 'NHS Wales'),
  ('hscni.net', 'Health and Social Care Northern Ireland'),
  ('phs.scot', 'Public Health Scotland'),
  ('ukhsa.gov.uk', 'UK Health Security Agency');

create function private.caller_has_nhs_email()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
    and exists (
      select 1 from private.auth_email() e
      join private.nhs_email_domains d
        on private.email_domain(e.email) = d.domain
        or right(private.email_domain(e.email), length(d.domain) + 1) = '.' || d.domain
      where e.confirmed
    );
$$;
revoke execute on function private.caller_has_nhs_email() from public, anon, authenticated;

create function private.assert_nhs_email()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if not private.caller_has_nhs_email() then
    raise exception 'Use your NHS email address for this, so colleagues know the request is genuine. Or ask a colleague on ORMO to invite you.'
      using errcode = 'P0001', hint = 'nhs_email_required';
  end if;
end;
$$;
revoke execute on function private.assert_nhs_email() from public, anon, authenticated;

-- 3. Which ORMO organisation is which NHS organisation ------------------------------------------------
create table private.nhs_claims (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete cascade,
  nhs_key text not null references private.nhs_directory (key),
  status text not null default 'unconfirmed' check (status in ('unconfirmed', 'confirmed', 'released')),
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index nhs_claims_one_per_nhs_organisation on private.nhs_claims (nhs_key) where status <> 'released';
create unique index nhs_claims_one_per_organisation on private.nhs_claims (organisation_id) where status <> 'released';
create index nhs_claims_organisation_idx on private.nhs_claims (organisation_id);
create index nhs_claims_nhs_key_idx on private.nhs_claims (nhs_key);
create index nhs_claims_claimed_by_idx on private.nhs_claims (claimed_by);
alter table private.nhs_claims enable row level security;
revoke all on private.nhs_claims from public, anon, authenticated;
comment on table private.nhs_claims is
  'GL-34: the ORMO organisation for each NHS organisation, one each. Written by create_nhs_organisation; confirmed or released by Chris (GL-36). Released rows are kept.';

-- The organisation behind a directory entry, when it is on ORMO.
create function private.nhs_organisation(p_key text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.organisation_id from private.nhs_claims c
  join public.organisations o on o.id = c.organisation_id and not o.is_demo
  where c.nhs_key = p_key and c.status <> 'released';
$$;
revoke execute on function private.nhs_organisation(text) from public, anon, authenticated;

-- Taking requests: switched on, and not read-only (lapsed, or being deleted).
create function private.nhs_takes_requests(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.organisation_is_writable(p_org)
     and exists (select 1 from public.organisation_join_settings s
                 where s.organisation_id = p_org and s.requests_enabled);
$$;
revoke execute on function private.nhs_takes_requests(uuid) from public, anon, authenticated;

-- 4. The list for the sign-up screen ------------------------------------------------------------------
-- Everything after also_known_as is null without an NHS email (D2: who is on ORMO isn't public).
create function public.nhs_directory_list()
returns table (key text, name text, nation text, kind text, area text, also_known_as text[],
               on_ormo boolean, takes_requests boolean, confirmed boolean, is_member boolean, request_status text)
language sql
stable
security definer
set search_path = ''
as $$
  with me as materialized (
    select (select auth.uid()) as uid, private.caller_has_nhs_email() as nhs,
           not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) as real_account
  )
  select d.key, d.name, d.nation, d.kind, d.area, d.also_known_as,
         case when me.nhs then o.id is not null end,
         case when me.nhs and o.id is not null then private.nhs_takes_requests(o.id) end,
         case when me.nhs and o.id is not null then c.status = 'confirmed' end,
         case when me.nhs and o.id is not null then exists (
           select 1 from public.organisation_members m where m.organisation_id = o.id and m.profile_id = me.uid) end,
         case when me.nhs and o.id is not null then (
           select r.status from public.organisation_join_requests r
           where r.organisation_id = o.id and r.profile_id = me.uid order by r.created_at desc limit 1) end
  from me
  join private.nhs_directory d on d.status = 'open'
  left join private.nhs_claims c on c.nhs_key = d.key and c.status <> 'released'
  left join public.organisations o on o.id = c.organisation_id and not o.is_demo
  where me.uid is not null and me.real_account
  order by d.name;
$$;
revoke execute on function public.nhs_directory_list() from public, anon;
grant execute on function public.nhs_directory_list() to authenticated;

-- 5. Being the first ----------------------------------------------------------------------------------
-- Everything the setup wizard does for an NHS organisation, in one transaction: April year, GBP, UK,
-- the NHS pack, the NHS 5x5 register, requests to join on, and the terms accepted.
create function public.create_nhs_organisation(p_key text, p_first_workspace text, p_terms_version text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_dir private.nhs_directory;
  v_workspace text := nullif(btrim(regexp_replace(coalesce(p_first_workspace, ''), '\s+', ' ', 'g')), '');
  v_org uuid;
begin
  perform private.assert_nhs_email();
  if v_workspace is null or length(v_workspace) not between 2 and 80 then
    raise exception 'Name the directorate or team you''re starting with, in 2 to 80 characters'
      using errcode = '22023', hint = 'workspace_name_length';
  end if;
  -- The lock makes a second person wait, then see that the first got there.
  select * into v_dir from private.nhs_directory d where d.key = p_key and d.status = 'open' for update;
  if not found then
    raise exception 'That NHS organisation isn''t in the list' using errcode = 'P0002', hint = 'nhs_org_unknown';
  end if;
  if exists (select 1 from private.nhs_claims c where c.nhs_key = v_dir.key and c.status <> 'released') then
    raise exception '% is already on ORMO PMO. Ask to join it instead.', v_dir.name
      using errcode = 'P0001', hint = 'nhs_org_exists';
  end if;
  -- One person at a time, so two calls together can't pass the limit.
  perform pg_advisory_xact_lock(hashtextextended('nhs_claim:' || v_uid::text, 0));
  if (select count(*) from private.nhs_claims c where c.claimed_by = v_uid and c.status = 'unconfirmed') >= 2 then
    raise exception 'You''ve set up two NHS organisations that are still being checked. Wait for those first.'
      using errcode = 'P0001', hint = 'nhs_claim_limit';
  end if;

  v_org := public.create_organisation(p_name => v_dir.name, p_sector => 'public_sector', p_region => 'uk',
                                      p_currency => 'GBP', p_fy_start_month => 4, p_workspace_name => v_workspace);
  insert into private.nhs_claims (organisation_id, nhs_key, claimed_by) values (v_org, v_dir.key, v_uid);
  perform public.accept_terms(v_org, p_terms_version, 'organisation_setup');
  perform public.apply_sector_pack(v_org, 'nhs');
  perform public.set_register_risk_matrix(v_org, 'nhs_5x5');
  perform public.set_join_requests_enabled(v_org, true);
  perform private.write_audit(v_org, 'update', 'organisations', v_org,
                              jsonb_build_object('event', 'nhs.claimed', 'nhs_key', v_dir.key));
  return v_org;
end;
$$;
revoke execute on function public.create_nhs_organisation(text, text, text) from public, anon;
grant execute on function public.create_nhs_organisation(text, text, text) to authenticated;

-- 6. Asking to join -----------------------------------------------------------------------------------
-- The NHS email domain is what lets them ask, so matched_by stays 'email_domain'; nhs_key says they
-- found the organisation through the directory.
alter table public.organisation_join_requests add column nhs_key text;
comment on column public.organisation_join_requests.nhs_key is
  'GL-34: asked through the NHS directory (private.nhs_directory.key), so the address is an NHS one but doesn''t show which organisation they work for.';

-- GL-32's request_to_join_team from its checks on the team onwards, unchanged; callers decide who may ask.
create function private.make_join_request(p_organisation_id uuid, p_matched_by text, p_nhs_key text,
                                          p_message text, p_workspace_id uuid, p_new_workspace_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_name text;
  v_id uuid;
begin
  if p_workspace_id is not null and nullif(btrim(coalesce(p_new_workspace_name, '')), '') is not null then
    raise exception 'Choose an existing workspace or a new one, not both' using errcode = '22023', hint = 'workspace_choice';
  end if;
  if p_workspace_id is not null and not exists (
    select 1 from public.workspaces w
    where w.id = p_workspace_id and w.organisation_id = p_organisation_id and w.archived_at is null
  ) then
    raise exception 'That workspace isn''t available' using errcode = '22023', hint = 'workspace_unavailable';
  end if;
  if nullif(btrim(coalesce(p_new_workspace_name, '')), '') is not null then
    v_name := private.assert_new_workspace_name(p_organisation_id, p_new_workspace_name);
  end if;
  if exists (select 1 from public.organisation_join_requests r
             where r.organisation_id = p_organisation_id and r.profile_id = v_uid and r.status = 'pending') then
    raise exception 'Your request is already waiting for an admin' using errcode = 'P0001', hint = 'join_request_pending';
  end if;
  if exists (select 1 from public.organisation_join_requests r
             where r.organisation_id = p_organisation_id and r.profile_id = v_uid and r.status = 'declined'
               and r.decided_at > now() - interval '7 days') then
    raise exception 'Your last request was declined. You can ask again 7 days after that.'
      using errcode = 'P0001', hint = 'join_request_cooldown';
  end if;
  if (select count(*) from public.organisation_join_requests r
      where r.profile_id = v_uid and r.created_at > now() - interval '1 day') >= 5 then
    raise exception 'You can send 5 join requests a day. Try again tomorrow.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;
  if length(p_message) > 500 then
    raise exception 'Keep the message under 500 characters' using errcode = '22023';
  end if;
  select e.email into v_email from private.auth_email() e;
  insert into public.organisation_join_requests
    (organisation_id, profile_id, email, matched_by, nhs_key, message, workspace_id, new_workspace_name)
  values (p_organisation_id, v_uid, v_email, p_matched_by, p_nhs_key, nullif(btrim(p_message), ''), p_workspace_id, v_name)
  returning id into v_id;
  perform private.write_audit(p_organisation_id, 'join_request.created', 'organisation_join_requests', v_id,
                              jsonb_strip_nulls(jsonb_build_object(
                                'email', v_email, 'matched_by', p_matched_by, 'nhs_key', p_nhs_key,
                                'workspace_id', p_workspace_id, 'new_workspace_name', v_name)));
  return v_id;
end;
$$;
revoke execute on function private.make_join_request(uuid, text, text, text, uuid, text) from public, anon, authenticated;

create or replace function public.request_to_join_team(p_organisation_id uuid, p_message text default null,
                                                       p_workspace_id uuid default null,
                                                       p_new_workspace_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_matched text;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  select f.matched_by into v_matched from public.find_joinable_organisations() f
  where f.organisation_id = p_organisation_id;
  if v_matched is null then
    raise exception 'You can''t request to join this organisation' using errcode = '42501';
  end if;
  return private.make_join_request(p_organisation_id, v_matched, null, p_message, p_workspace_id, p_new_workspace_name);
end;
$$;

-- The teams (workspaces) of an NHS organisation that takes requests.
create function public.nhs_joinable_workspaces(p_key text)
returns table (workspace_id uuid, name text, description text)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.name, w.description
  from public.workspaces w
  where private.caller_has_nhs_email()
    and w.organisation_id = private.nhs_organisation(p_key)
    and private.nhs_takes_requests(w.organisation_id)
    and w.archived_at is null
  order by lower(w.name);
$$;
revoke execute on function public.nhs_joinable_workspaces(text) from public, anon;
grant execute on function public.nhs_joinable_workspaces(text) to authenticated;

create function public.request_to_join_nhs(p_key text, p_message text default null, p_workspace_id uuid default null,
                                           p_new_workspace_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_org uuid;
begin
  perform private.assert_nhs_email();
  v_org := private.nhs_organisation(p_key);
  if v_org is null then
    raise exception 'That NHS organisation isn''t on ORMO PMO yet' using errcode = 'P0002', hint = 'nhs_org_not_on_ormo';
  end if;
  if exists (select 1 from public.organisation_members m where m.organisation_id = v_org and m.profile_id = v_uid) then
    raise exception 'You''re already a member of this organisation' using errcode = 'P0001', hint = 'already_member';
  end if;
  if not private.nhs_takes_requests(v_org) then
    raise exception 'This organisation isn''t taking requests. Ask a colleague there to invite you.'
      using errcode = 'P0001', hint = 'nhs_requests_off';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('nhs_join:' || v_uid::text, 0));
  if (select count(*) from public.organisation_join_requests r
      where r.profile_id = v_uid and r.status = 'pending' and r.nhs_key is not null and r.organisation_id <> v_org) >= 3 then
    raise exception 'You already have three requests waiting. Withdraw one first.'
      using errcode = 'P0001', hint = 'nhs_request_limit';
  end if;
  return private.make_join_request(v_org, 'email_domain', p_key, p_message, p_workspace_id, p_new_workspace_name);
end;
$$;
revoke execute on function public.request_to_join_nhs(text, text, uuid, text) from public, anon;
grant execute on function public.request_to_join_nhs(text, text, uuid, text) to authenticated;

-- 7. The admins' email can say how the person found them (used from GL-35).
create or replace function public.claim_join_request_notification(p_request_id uuid, p_requester uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.organisation_join_requests;
begin
  update public.organisation_join_requests r set notified_at = now()
  where r.id = p_request_id and r.profile_id = p_requester and r.status = 'pending' and r.notified_at is null
  returning * into v_req;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'organisation_id', v_req.organisation_id,
    'organisation_name', (select o.name from public.organisations o where o.id = v_req.organisation_id),
    'requester_name', (select p.display_name from public.profiles p where p.id = v_req.profile_id),
    'requester_email', v_req.email,
    'matched_by', v_req.matched_by,
    'message', v_req.message,
    'via_nhs_directory', v_req.nhs_key is not null,  -- GL-34
    'workspace_name', (select w.name from public.workspaces w where w.id = v_req.workspace_id),
    'new_workspace_name', v_req.new_workspace_name,
    'admin_emails', coalesce((
      select jsonb_agg(distinct u.email)
      from auth.users u
      where u.email_confirmed_at is not null
        and (u.id in (select m.profile_id from public.organisation_members m
                      where m.organisation_id = v_req.organisation_id and m.role = 'admin')
             or (v_req.workspace_id is not null
                 and exists (select 1 from public.organisation_join_settings s
                             where s.organisation_id = v_req.organisation_id and s.team_admins_add_people)
                 and u.id in (select wm.profile_id from public.workspace_members wm
                              join public.organisation_members om
                                on om.organisation_id = wm.organisation_id and om.profile_id = wm.profile_id
                              where wm.workspace_id = v_req.workspace_id and wm.role = 'admin')))
    ), '[]'::jsonb));
end;
$$;

-- Record it in the migration history, as the repo's file.
insert into supabase_migrations.schema_migrations (version, name)
values ('20261226200000', 'gl_34_nhs_directory')
on conflict (version) do nothing;

commit;

-- After it commits, run this check.
select 'NHS organisations' as check, count(*)::text as result from private.nhs_directory
union all select 'English trusts', count(*)::text from private.nhs_directory
 where nation = 'england' and kind in ('trust', 'foundation_trust', 'ambulance_trust')
union all select 'claims', count(*)::text from private.nhs_claims
union all select 'new public functions', count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('nhs_directory_list', 'create_nhs_organisation', 'nhs_joinable_workspaces', 'request_to_join_nhs')
union all select 'anon can run any of them', bool_or(has_function_privilege('anon', p.oid, 'execute'))::text
 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('nhs_directory_list', 'create_nhs_organisation', 'nhs_joinable_workspaces', 'request_to_join_nhs')
union all select 'history row', count(*)::text from supabase_migrations.schema_migrations where version = '20261226200000';
-- Expected: NHS organisations 284, English trusts 202, claims 0, new public functions 4, anon false,
-- history row 1.
