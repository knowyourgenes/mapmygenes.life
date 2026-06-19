// Canonical site identity. Reused by sitemap, robots, and the llms.txt routes
// so the production URL/name live in exactly one place.
export const siteConfig = {
  siteUrl: "https://mapmygenes.life",
  siteName: "mapmygenes.life",
  description:
    "Daily, plain-language wellness reads grounded in your genes. Five minutes. One fact. " +
    "One thing to do about it. Written for South Asian biology - a daily morning read and " +
    "a searchable library of gene-based answers to the questions you actually ask.",
} as const;
