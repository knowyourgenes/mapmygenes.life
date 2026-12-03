import type { Metadata } from "next";
import { Suspense } from "react";
import LibraryFromUrl from "../../components/libraryFromUrl";
import LibraryView from "../../components/libraryView";
import { getHomepageData } from "../../sanity/fetch";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "The library · mapmygenes.life",
  description:
    "Every read, organised by the rhythm of your week. Each one is self-contained, shareable, and written for South Asian biology.",
};

// No searchParams here: reading them would render this page on every request.
// ?theme= is read and applied in the browser by LibraryFromUrl instead.
export default async function LibraryPage() {
  const { reads, themes } = await getHomepageData();

  return (
    <Suspense fallback={<LibraryView reads={reads} themes={themes} activeThemeSlug={null} />}>
      <LibraryFromUrl reads={reads} themes={themes} />
    </Suspense>
  );
}
