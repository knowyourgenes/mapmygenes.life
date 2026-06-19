// Shared generators for /llms.txt and /llms-full.txt (see https://llmstxt.org).
//
// buildLlmsTxt()      -> concise markdown index of the whole site.
// buildLlmsFullTxt()  -> same structure but with full read bodies inlined.
//
// Both build absolute URLs from siteConfig.siteUrl and pull content from the
// existing Sanity-backed fetch layer (which exposes reads with their body
// paragraphs already flattened to plain strings).

import { siteConfig } from "./siteConfig";
import { getHomepageData } from "../sanity/fetch";

// ---------- URL + text helpers ----------

/** Absolute URL from a site-root path. */
function abs(path: string): string {
  const base = siteConfig.siteUrl.replace(/\/$/, "");
  return path.startsWith("/") ? `${base}${path}` : `${base}/${path}`;
}

/** Strip a trailing " | Brand" / " - Brand" / " · Brand" suffix off meta titles. */
export function cleanTitle(title: string): string {
  return title.replace(/\s+[|·\-–—]\s+[^|·\-–—]*$/, "").trim() || title.trim();
}

// ---------- Portable Text -> markdown ----------
// Generic serializer for Sanity Portable Text. Handles headings, lists,
// blockquotes and paragraphs with bold/italic marks; images and embeds are
// skipped. `headingOffset` demotes body headings so they nest under the
// article title (pass 2 to push h1->h3, h2->h4, ...).

type PTSpan = { _type?: string; text?: string; marks?: string[] };
type PTBlock = {
  _type?: string;
  style?: string;
  listItem?: string;
  level?: number;
  children?: PTSpan[];
};

function serializeSpans(children: PTSpan[] | undefined): string {
  if (!Array.isArray(children)) return "";
  return children
    .map((span) => {
      let text = span?.text ?? "";
      if (!text) return "";
      const marks = span.marks ?? [];
      if (marks.includes("strong")) text = `**${text}**`;
      if (marks.includes("em")) text = `*${text}*`;
      return text;
    })
    .join("");
}

export function portableTextToMarkdown(blocks: unknown, headingOffset = 0): string {
  if (!Array.isArray(blocks)) return "";
  const out: string[] = [];

  for (const block of blocks as PTBlock[]) {
    if (!block || block._type !== "block") continue; // skip images/embeds/etc.
    const text = serializeSpans(block.children).trim();
    if (!text) continue;

    const style = block.style ?? "normal";

    if (/^h[1-6]$/.test(style)) {
      const level = Math.min(6, parseInt(style.slice(1), 10) + headingOffset);
      out.push(`${"#".repeat(level)} ${text}`);
    } else if (style === "blockquote") {
      out.push(`> ${text}`);
    } else if (block.listItem === "bullet") {
      out.push(`- ${text}`);
    } else if (block.listItem === "number") {
      out.push(`1. ${text}`);
    } else {
      out.push(text);
    }
  }

  return out.join("\n\n");
}

// ---------- date helper ----------

const monthLongFmt = new Intl.DateTimeFormat("en-GB", { month: "long" });

function formatPublishedDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} ${monthLongFmt.format(d)} ${d.getFullYear()}`;
}

// ---------- llms.txt (concise index) ----------

export async function buildLlmsTxt(): Promise<string> {
  const { homepage, reads } = await getHomepageData();

  const summary =
    homepage?.footerMission?.trim() || homepage?.heroSubhead?.trim() || siteConfig.description;

  const lines: string[] = [];
  lines.push(`# ${siteConfig.siteName}`);
  lines.push("");
  lines.push(`> ${summary}`);
  lines.push("");

  lines.push("## Key Pages");
  lines.push(`- [Home](${abs("/")}): The daily morning read - one gene-based wellness fact a day.`);
  lines.push(
    `- [The library](${abs("/library")}): Every read, organised by the rhythm of your week.`,
  );
  lines.push("");

  if (reads.length) {
    lines.push("## Reads");
    for (const r of reads) {
      lines.push(`- [${cleanTitle(r.title)}](${abs(`/reads/${r.slug}`)}): ${r.shortAnswer}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}

// ---------- llms-full.txt (full content inlined) ----------

export async function buildLlmsFullTxt(): Promise<string> {
  const { homepage, reads } = await getHomepageData();

  const summary =
    homepage?.footerMission?.trim() || homepage?.heroSubhead?.trim() || siteConfig.description;

  const lines: string[] = [];
  lines.push(`# ${siteConfig.siteName}`);
  lines.push("");
  lines.push(`> ${summary}`);
  lines.push("");

  lines.push("## Key Pages");
  lines.push(`- [Home](${abs("/")})`);
  lines.push(`- [The library](${abs("/library")})`);
  lines.push("");

  // Full read bodies. The fetch layer flattens each read's Portable Text body
  // into plain paragraphs, so the full text is inlined directly here.
  if (reads.length) {
    lines.push("## Reads");
    lines.push("");
    for (const r of reads) {
      lines.push(`### ${cleanTitle(r.title)}`);
      lines.push(`URL: ${abs(`/reads/${r.slug}`)}`);
      if (r.themeName) lines.push(`Theme: ${r.themeName}`);
      if (r.genesInPlay?.length) lines.push(`Genes in play: ${r.genesInPlay.join(", ")}`);
      const published = formatPublishedDate(r.publishedAt);
      if (published) lines.push(`Published: ${published}`);
      lines.push("");
      if (r.shortAnswer) {
        lines.push(r.shortAnswer);
        lines.push("");
      }
      if (r.body.length) {
        lines.push(r.body.join("\n\n"));
        lines.push("");
      }
      if (r.doThisToday) {
        lines.push(`Do this today: ${r.doThisToday}`);
        lines.push("");
      }
    }
  }

  return lines.join("\n").trim() + "\n";
}
