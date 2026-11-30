import { createFileRoute } from "@tanstack/react-router";
import { ClinicalSafetyRegister } from "@/components/clinical-safety/clinical-safety-register";

// NHS-6: the clinical safety register. Shown in navigation only while the 'clinical_safety' module
// is on (lib/modules.ts navPaths); the page itself says when it's off.
const title = "Clinical safety — ORMO PMO",
  description =
    "Hazard logs, safety documents, Clinical Safety Officer sign-off and go-live readiness of digital projects.";
export const Route = createFileRoute("/governance/clinical-safety")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ClinicalSafetyRegister,
});
