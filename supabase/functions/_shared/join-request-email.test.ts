import { describe, expect, it } from "vitest";
import { joinApprovedEmail, joinRequestEmail } from "./email-templates";

const base = {
  organisationName: "University of Dundee",
  requesterName: "Jo Smith",
  requesterEmail: "j.smith@dundee.ac.uk",
  matchedBy: "email_domain",
  message: null,
  link: "https://pmo.example.org/settings/members#requests",
};

describe("joinRequestEmail (GL-32)", () => {
  it("names a new team the person asked to start", () => {
    const email = joinRequestEmail({ ...base, newWorkspaceName: "Corporate <PMO>" });
    expect(email.text).toContain(
      "They asked to start a new team, Corporate <PMO>, which they would run as its admin.",
    );
    expect(email.html).toContain("<strong>Corporate &lt;PMO&gt;</strong>");
  });

  it("names the existing workspace they asked to join", () => {
    const email = joinRequestEmail({ ...base, workspaceName: "DTS" });
    expect(email.text).toContain("They asked to join the DTS workspace.");
  });

  it("says nothing about a team when none was chosen", () => {
    const email = joinRequestEmail(base);
    expect(email.text).not.toContain("team");
    expect(email.text).not.toContain("workspace.");
  });

  it("warns that an NHS address doesn't show where someone works (GL-35)", () => {
    const email = joinRequestEmail({ ...base, viaNhsDirectory: true });
    for (const body of [email.text, email.html]) {
      expect(body).toContain("chose your organisation from the NHS list");
      expect(body).toContain("check you know them before you approve");
      expect(body).not.toContain("one of your organisation's domains");
    }
  });
});

describe("joinApprovedEmail (GL-32)", () => {
  const approved = {
    organisationName: "University of Dundee",
    requesterName: "Jo Smith",
    role: "viewer",
    approvedBy: "Chris McDonald",
    newWorkspaceName: null,
    workspaceNames: [] as string[],
    link: "https://pmo.example.org/login?next=%2Fportfolio",
  };

  it("names the new team they manage, and any other teams", () => {
    const email = joinApprovedEmail({
      ...approved,
      newWorkspaceName: "Corporate PMO",
      workspaceNames: ["Corporate PMO", "DTS"],
    });
    expect(email.subject).toBe("You've joined University of Dundee on ORMO PMO");
    expect(email.text).toContain(
      "Chris McDonald approved your request to join University of Dundee",
    );
    expect(email.text).toContain(
      "Your new team, Corporate PMO, has been set up and you're its admin",
    );
    expect(email.text).toContain("You're also in DTS.");
    expect(email.text).not.toContain("Your role is");
    expect(email.text).toContain(approved.link);
  });

  it("lists the existing teams they joined", () => {
    const email = joinApprovedEmail({ ...approved, workspaceNames: ["DTS", "Estates", "Library"] });
    expect(email.text).toContain("You're in DTS, Estates and Library.");
    expect(email.text).toContain("Your role is Viewer");
  });

  it("escapes names in the HTML", () => {
    const email = joinApprovedEmail({ ...approved, organisationName: "A & <B>" });
    expect(email.html).toContain("A &amp; &lt;B&gt;");
  });
});
