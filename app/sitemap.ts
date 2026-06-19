import type { MetadataRoute } from "next";
import { siteConfig } from "../lib/siteConfig";
import { getHomepageData } from "../sanity/fetch";

const BASE = siteConfig.siteUrl;

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${BASE}/library`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
  ];

  // CMS-driven routes. Wrapped so the static routes still emit if Sanity is down.
  let readRoutes: MetadataRoute.Sitemap = [];
  try {
    const { reads } = await getHomepageData();
    readRoutes = reads.map((r) => {
      const published = r.publishedAt ? new Date(r.publishedAt) : null;
      const lastModified = published && !Number.isNaN(published.getTime()) ? published : now;
      return {
        url: `${BASE}/reads/${r.slug}`,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.9,
      };
    });
  } catch (err) {
    console.warn("[sitemap] CMS fetch failed, emitting static routes only:", err);
  }

  // Dedupe by URL.
  const seen = new Set<string>();
  return [...staticRoutes, ...readRoutes].filter((entry) => {
    if (seen.has(entry.url)) return false;
    seen.add(entry.url);
    return true;
  });
}
