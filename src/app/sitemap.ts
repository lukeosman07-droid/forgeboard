import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/account";
import { HELP_ARTICLES } from "@/lib/help";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const pages: [string, number][] = [
    ["", 1],
    ["/pricing", 0.9],
    ["/help", 0.7],
    ["/security", 0.6],
    ["/contact", 0.5],
    ["/signup", 0.5],
    ["/terms", 0.3],
    ["/privacy", 0.3],
  ];
  return [
    ...pages.map(([path, priority]) => ({ url: `${base}${path}`, priority })),
    ...HELP_ARTICLES.map((a) => ({ url: `${base}/help/${a.slug}`, priority: 0.5 })),
  ];
}
