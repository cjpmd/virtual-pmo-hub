import { describe, expect, it } from "vitest";
import { joinRequestEmail } from "./email-templates";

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
      "They asked to start a new team, Corporate <PMO>, which they would manage.",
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
});
