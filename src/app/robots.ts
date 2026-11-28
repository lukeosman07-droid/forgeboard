import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/account";

// Public marketing and help pages are crawlable; the app, links that carry a
// secret token and the API are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/w/", "/r/", "/invite/", "/api/", "/auth/", "/checkout/", "/welcome", "/dashboard"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
