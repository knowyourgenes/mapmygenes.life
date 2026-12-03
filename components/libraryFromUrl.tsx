"use client";

import { useSearchParams } from "next/navigation";
import type { DailyReadSummary, Theme } from "../sanity/fetch";
import LibraryView from "./libraryView";

// Reads ?theme= in the browser and filters the full list of reads here,
// instead of re-querying Sanity on the server for every request. That lets
// /library be prerendered once and served as a static file (per-request
// rendering is what used up the Vercel Hobby CPU allowance).
// The page wraps this in <Suspense> with an unfiltered <LibraryView> fallback,
// so the prerendered HTML still lists every read for crawlers.
export default function LibraryFromUrl({
  reads,
  themes,
}: {
  reads: DailyReadSummary[];
  themes: Theme[];
}) {
  const activeThemeSlug = useSearchParams().get("theme") || null;
  const visible = activeThemeSlug ? reads.filter((r) => r.themeSlug === activeThemeSlug) : reads;

  return <LibraryView reads={visible} themes={themes} activeThemeSlug={activeThemeSlug} />;
}
