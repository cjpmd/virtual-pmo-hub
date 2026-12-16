import { createFileRoute } from "@tanstack/react-router";
import { siteFontLinks } from "@/components/marketing/site-fonts";
import { HomepageLanding } from "@/components/homepage-landing";
import { supabase } from "@/integrations/supabase/client";
import {
  homepagePresentationScript,
  homepageSessionKey,
  homepageScreenshot,
} from "@/lib/homepage-presentation";

const title = "ORMO PMO — know which projects are really on track";
const description =
  "Portfolios, programmes and projects in one place, with health calculated from delivery data and every status report checked against the evidence.";

/** Public homepage. Signed-in users go straight to their portfolio. */
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      ...siteFontLinks,
      { rel: "preload", as: "image", href: homepageScreenshot, fetchPriority: "high" },
    ],
    scripts: [
      { children: homepagePresentationScript(homepageSessionKey(supabase.realtime.endPoint)) },
    ],
  }),
  component: HomepageLanding,
});
