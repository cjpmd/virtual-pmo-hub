import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteCtaBand, SiteFooter, SitePage } from "@/components/marketing/site-chrome";
import { siteHead } from "@/components/marketing/site-head";
import { SiteHero, SiteSectionHeading } from "@/components/marketing/site-page-parts";

// NHS-8: the public NHS overview. Describes the NHS modules as they are built (NHS-0 to NHS-7) and
// claims no accreditation, certification or assurance the product doesn't hold. Every NHS default
// (matrices, categories, sign-off routes) is described as an editable starting point.
export const Route = createFileRoute("/nhs")({
  head: () =>
    siteHead(
      "ORMO PMO for the NHS",
      "Cost improvement tracking with QIA sign-off, a Board Assurance Framework, Five Case Model business cases, clinical safety hazard logs and ICS programmes, in one PMO platform.",
    ),
  component: NhsPage,
});

const modules: { id: string; title: string; intro: string; points: string[] }[] = [
  {
    id: "cip",
    title: "Cost Improvement Programme (CIP)",
    intro:
      "Replace the CIP spreadsheet with schemes that carry their own phasing, evidence and sign-off.",
    points: [
      "A pipeline from idea to delivered, with the rules for each stage checked by the system",
      "Monthly plan, forecast and actual by financial year, split into recurrent and non-recurrent",
      "Planning confidence and risk-adjusted values, against directorate and trust targets",
      "Finance validation of actuals, and CSV or Excel import to start from your existing list",
      "A dashboard and committee pack blocks: gap to target, by directorate and category, schemes at risk",
    ],
  },
  {
    id: "qia",
    title: "Quality and equality impact assessments (QIA / EqIA)",
    intro: "No scheme or service change goes ahead without a signed-off assessment.",
    points: [
      "Screening across quality domains, with a full assessment when the risk is high enough",
      "The nine protected characteristics, plus health inequalities and deprivation",
      "Sign-off by named roles, such as Medical Director and Chief Nurse, with conditions recorded",
      "A delivery gate the system enforces, and a list of work that started before the gate existed",
    ],
  },
  {
    id: "baf",
    title: "Board Assurance Framework",
    intro: "Strategic risks, their controls and the three lines of assurance, ready for the board.",
    points: [
      "A strategic risk register on the NHS 5×5, with appetite, target scores and score history",
      "Assurance ratings (substantial, reasonable, limited, no assurance) for risks and programmes",
      "Programme and project risks linked to the BAF risks they contribute to",
      "Committee pack templates for the Trust Board, Finance & Performance, Quality and Audit & Risk",
    ],
  },
  {
    id: "five-case",
    title: "Five Case Model business cases",
    intro: "Business cases written the Green Book way, stage by stage.",
    points: [
      "Strategic, Economic, Commercial, Financial and Management cases, with guidance for each section",
      "SOC, OBC and FBC stages, each approved before the next starts",
      "An options appraisal aid with discounting and optimism bias, labelled as an aid for finance review",
      "Export to Word and PDF for board papers",
    ],
  },
  {
    id: "clinical-safety",
    title: "Clinical safety (DCB0129 / DCB0160)",
    intro: "A hazard log and safety case workflow for digital projects.",
    points: [
      "A hazard log on a clinical risk matrix, with controls, evidence and the full history of every change",
      "Versioned Clinical Risk Management Plans, Safety Case Reports and hazard log issues",
      "Sign-off by your Clinical Safety Officer, recorded with each version",
      "A go-live gate until the safety case is approved and no open hazard is above the level you accept",
      "Export of the hazard log to Excel and PDF for suppliers and assurance teams",
    ],
  },
  {
    id: "ics",
    title: "ICS and partner programmes",
    intro: "Run one programme across partner organisations, each keeping its own data.",
    points: [
      "A host organisation shares a programme; partners contribute their own projects to it",
      "A read-only roll-up of health, milestones and risks that each partner is entitled to",
      "A system-level programme board pack showing contributions by organisation",
    ],
  },
  {
    id: "benefits",
    title: "NHS benefit categories",
    intro: "Benefits that speak the NHS's language and never mix cash with non-cash value.",
    points: [
      "Categories such as bed days saved, staff time released, waiting list and patient safety",
      "Cash-releasing and non-cash-releasing totals shown separately on every screen and report",
      "Notional values per unit, clearly labelled as non-cash",
    ],
  },
];

function NhsPage() {
  return (
    <SitePage>
      <SiteHero eyebrow="For the NHS" title="A PMO built for trusts, ICBs and ICSs.">
        CIP tracking with built-in QIA sign-off, a Board Assurance Framework and board-ready packs,
        alongside the portfolio, programme and project management every PMO needs.
      </SiteHero>

      <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-14 px-4 py-16 sm:px-8 sm:py-20">
        <section className="grid gap-6 rounded-[18px] border border-site-line bg-site-surface p-8 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:p-9">
          <SiteSectionHeading title="Modules you switch on">
            Choose NHS when you set up your organisation, or switch modules on one at a time later.
            Switching one on never changes your existing records.
          </SiteSectionHeading>
          <ul className="m-0 flex list-disc flex-col gap-2.5 pl-5 text-[15px] leading-[1.65] text-site-text-soft marker:text-site-violet">
            <li>
              NHS language throughout: CIP, QIA, directorates, Medical Director and Chief Nurse
            </li>
            <li>
              Starting defaults (matrices, categories, sign-off routes, starter directorates) that
              each organisation can change, because practice varies between trusts
            </li>
            <li>Rules such as stage gates enforced by the system, not only by the screens</li>
            <li>A sample NHS trust you can add to explore every module, and remove in one step</li>
          </ul>
        </section>

        <nav aria-label="On this page" className="flex flex-wrap gap-2">
          {modules.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="inline-flex min-h-10 items-center rounded-full border border-site-line bg-site-surface px-4 text-[14px] font-semibold text-site-text-muted no-underline hover:border-site-accent-strong hover:text-site-accent-strong"
            >
              {item.title}
            </a>
          ))}
        </nav>

        {modules.map((item) => (
          <section
            key={item.id}
            id={item.id}
            className="grid scroll-mt-4 gap-6 rounded-[18px] border border-site-line bg-site-surface p-8 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:p-9"
          >
            <SiteSectionHeading title={item.title}>{item.intro}</SiteSectionHeading>
            <ul className="m-0 flex list-disc flex-col gap-2.5 pl-5 text-[15px] leading-[1.65] text-site-text-soft marker:text-site-violet">
              {item.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}

        <section
          aria-labelledby="nhs-what-it-is-not"
          className="rounded-[18px] border border-site-line bg-site-surface p-8 text-[15px] leading-[1.65] text-site-text-soft md:p-9"
        >
          <h2 id="nhs-what-it-is-not" className="m-0 mb-3 text-[20px] font-bold text-site-text">
            What it isn't
          </h2>
          <p className="m-0">
            ORMO PMO is project and portfolio management software. It isn't a medical device and
            doesn't hold patient records: screens that could invite patient details ask you not to
            enter them. It supports your Clinical Safety Officer, finance and quality leads; it
            doesn't replace their judgement. The NHS matrices, templates and categories are starting
            points to check against current NHS England guidance and your own policies. See{" "}
            <Link to="/security" className="text-site-accent-strong">
              Security
            </Link>{" "}
            for where data is hosted and who processes it.
          </p>
        </section>

        <SiteCtaBand title="See it with a sample NHS trust." primaryLabel="Start free trial">
          Start a free trial, choose NHS at set-up, then add the sample trust from Settings › Data.
        </SiteCtaBand>
      </main>

      <SiteFooter />
    </SitePage>
  );
}
