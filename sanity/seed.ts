/**
 * Push seed-data.ts into the configured Sanity dataset.
 *
 * Required env vars (in .env.local):
 *   NEXT_PUBLIC_SANITY_PROJECT_ID
 *   NEXT_PUBLIC_SANITY_DATASET
 *   SANITY_API_TOKEN     (must have Editor permissions - used for both reads and writes)
 *
 * Run:  pnpm seed
 */

import { createClient } from "@sanity/client";
import { categoryChips, homepageContent, reads, themes } from "./seed-data";

function loadDotEnv() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require("fs");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require("path");
    const candidates = [".env.local", ".env"];
    for (const file of candidates) {
      const p = path.join(process.cwd(), file);
      if (!fs.existsSync(p)) continue;
      const lines = fs.readFileSync(p, "utf8").split(/\r?\n/);
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq === -1) continue;
        const key = line.slice(0, eq).trim();
        let val = line.slice(eq + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = val;
      }
    }
  } catch {
    // best-effort
  }
}

loadDotEnv();

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;
const token = process.env.SANITY_API_TOKEN;

if (!projectId || !dataset || !token) {
  console.error(
    "Missing env vars. Set NEXT_PUBLIC_SANITY_PROJECT_ID, NEXT_PUBLIC_SANITY_DATASET, SANITY_API_TOKEN in .env.local",
  );
  process.exit(1);
}

const client = createClient({
  projectId,
  dataset,
  token,
  apiVersion: "2024-10-01",
  useCdn: false,
});

function paragraphsToBlocks(paragraphs: string[]) {
  return paragraphs.map((text, i) => ({
    _type: "block",
    _key: `b${i}`,
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: `s${i}`, text, marks: [] }],
  }));
}

// ---------------------------------------------------------------------------
// SAFETY GUARD
// This script DELETES every existing content document before recreating it
// from the seed data. Without these checks a single `pnpm seed` pointed at a
// live dataset destroys all editorial work, with no undo.
//   --dry-run            show the target and exit without writing anything
//   --force-production   required to run against the "production" dataset
// ---------------------------------------------------------------------------
const seedArgv = process.argv.slice(2);
const DRY_RUN = seedArgv.includes("--dry-run");
const FORCE_PRODUCTION = seedArgv.includes("--force-production");

async function confirmDestructive(): Promise<void> {
  const ds = String(dataset);
  console.log("");
  console.log("  ***  DESTRUCTIVE OPERATION  ***");
  console.log("  project : " + String(projectId));
  console.log("  dataset : " + ds);
  console.log("  This deletes ALL existing content documents in that dataset,");
  console.log("  then recreates them from seed-data. Editorial changes are lost.");
  console.log("");

  if (DRY_RUN) {
    console.log("  --dry-run given: nothing will be written. Exiting.");
    process.exit(0);
  }

  if (ds === "production" && !FORCE_PRODUCTION) {
    console.error("  REFUSING to run against the \"production\" dataset.");
    console.error("  Back up first:  npx sanity dataset export " + ds + " backup.tar.gz");
    console.error("  Then re-run with --force-production if you really mean it.");
    process.exit(1);
  }

  if (!process.stdin.isTTY) {
    console.error("  No interactive terminal, so no confirmation is possible.");
    console.error("  Re-run from a terminal, or use --dry-run to preview.");
    process.exit(1);
  }

  const readline = await import("node:readline/promises");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question('  Type the dataset name ("' + ds + '") to continue: ');
  rl.close();
  if (answer.trim() !== ds) {
    console.error("  Confirmation did not match. Aborted.");
    process.exit(1);
  }
}

async function run() {
  await confirmDestructive();

  console.log(`Seeding project=${projectId} dataset=${dataset}`);

  // Wipe existing dailyRead docs so renamed slugs don't linger.
  const oldReadIds = await client.fetch<string[]>(`*[_type == "dailyRead"]._id`);
  if (oldReadIds.length > 0) {
    console.log(`Deleting ${oldReadIds.length} existing dailyRead docs.`);
  }

  const tx = client.transaction();
  for (const id of oldReadIds) tx.delete(id);

  // Homepage singleton - stable ID so re-runs replace cleanly.
  tx.createOrReplace({
    _id: "homepage.singleton",
    _type: "homepage",
    ...homepageContent,
  });

  // Themes
  for (const t of themes) {
    tx.createOrReplace({
      _id: `theme.${t.slug}`,
      _type: "theme",
      name: t.name,
      slug: { _type: "slug", current: t.slug },
      day: t.day,
      shortDay: t.shortDay,
      tagline: t.tagline,
      accentColor: t.accentColor,
      icon: t.icon,
      order: t.order,
    });
  }

  // Category chips
  for (const c of categoryChips) {
    tx.createOrReplace({
      _id: `chip.${c.slug}`,
      _type: "categoryChip",
      label: c.label,
      slug: { _type: "slug", current: c.slug },
      themeSlug: c.themeSlug ?? undefined,
      order: c.order,
    });
  }

  // Daily reads
  reads.forEach((r) => {
    tx.createOrReplace({
      _id: `dailyRead.${r.slug}`,
      _type: "dailyRead",
      title: r.title,
      slug: { _type: "slug", current: r.slug },
      theme: { _type: "reference", _ref: `theme.${r.themeSlug}` },
      week: r.week,
      shortAnswer: r.shortAnswer,
      body: paragraphsToBlocks(r.body),
      genesInPlay: r.genesInPlay,
      doThisToday: r.doThisToday,
      readTimeMinutes: r.readTimeMinutes,
      publishedAt: r.publishedAt,
      featured: r.featured,
    });
  });

  const result = await tx.commit();
  console.log(`Seeded ${result.results.length} documents.`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
