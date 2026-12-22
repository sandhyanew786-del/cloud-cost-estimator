// Fetch live prices from AWS, Azure and Google Cloud and write the price files.
//
//   GCP_API_KEY=AIza... npm run refresh                 # India only: public/prices.json (quick, ~2 min)
//   GCP_API_KEY=AIza... npm run refresh -- --all-regions # every region: also public/regions/** (30-60 min)
//   GCP_API_KEY=AIza... npm run check                   # India only, report, writes nothing
//
// Needs Node 18+. AWS and Azure need no key; Google Cloud needs a free API key.
// Runs daily in GitHub Actions with --all-regions (.github/workflows/refresh-prices.yml).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchRegions, snapshotFrom, mergeWithPrevious, mergePart, allRegionCodes } from "../src/prices.js";
import { METERS } from "../public/catalog.js";
import { REGION_LIST, DEFAULT_REGIONS } from "../public/regions.js";

const CHECK_ONLY = process.argv.includes("--check");
const ALL = process.argv.includes("--all-regions");
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const OUT = path.join(ROOT, "prices.json");
const PROVIDERS = ["aws", "azure", "gcp"];
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };

const prev = readJson(OUT);
const t0 = Date.now();
const regions = ALL ? allRegionCodes() : Object.fromEntries(PROVIDERS.map((p) => [p, [DEFAULT_REGIONS[p]]]));
console.log(ALL ? `Pricing every region: ${regions.aws.length} AWS, ${regions.azure.length} Azure, ${regions.gcp.length} Google Cloud` : "Pricing India regions only (add --all-regions for every region)");
const parts = await fetchRegions({ regions, gcpApiKey: process.env.GCP_API_KEY, log: (m) => console.log("  " + m), withFx: true });
const fetchedAt = new Date().toISOString();

// India snapshot (public/prices.json): the page's default and what the Claude skill reads.
const snap = mergeWithPrevious(snapshotFrom(parts, DEFAULT_REGIONS, parts.fx), prev);
console.log(`\nFetched in ${((Date.now() - t0) / 60000).toFixed(1)} min · exchange rates for ${Object.keys(snap.fx || {}).length} currencies: ${Object.entries(snap.fx || {}).map(([c, r]) => `${c} ${r}`).join(", ")}\n`);

let failed = 0, warned = 0;
const cell = (p) => {
  if (p.stale) { failed++; return `↺ ${p.sku}: kept cached $${p.price} (live fetch failed: ${p.error})`; }
  if (!p.ok) { failed++; return `✗ ${p.sku}: ${p.error}`; }
  if (p.matches) warned++;
  return `${p.sku}  $${+p.price.toPrecision(6)}${p.unit ? ` per ${p.unit}` : ""}${p.matches ? `  ⚠ ${p.matches} different prices matched, first used` : ""}`;
};
console.log("== India: VM model ==");
for (const row of [...snap.compute, snap.storage]) {
  console.log(`${row.label}  (per ${row.unit})`);
  for (const p of PROVIDERS) console.log(`   ${p.padEnd(6)} ${cell(row.providers[p])}`);
}
console.log("\n== India: serverless meters ==");
for (const m of METERS) {
  if (!m.live) { console.log(`   ${m.id.padEnd(22)} no live source → ${m.ref ? `reference $${m.ref.price}` : "user enters a price"}`); continue; }
  if (m.live.source === "vm-compute") { console.log(`   ${m.id.padEnd(22)} uses the VM tab server prices`); continue; }
  const s = snap.meters[m.id];
  console.log(`   ${m.id.padEnd(22)} ${cell(s)}  [meter expects per ${m.unit}]${s.detail && s.ok && !s.stale ? `\n${" ".repeat(26)}↳ ${s.detail}` : ""}`);
}
console.log(`\nIndia: ${failed} failed · ${warned} ambiguous.`);
if (!process.env.GCP_API_KEY) console.log("Note: GCP_API_KEY is not set, so Google Cloud prices could not be fetched.");

// Every region: one small file per cloud region + an index the page reads for its region picker.
let index = null;
if (ALL) {
  index = { fetchedAt, default: DEFAULT_REGIONS, aws: [], azure: [], gcp: [] };
  console.log("\n== Every region: prices found ==");
  for (const p of PROVIDERS) {
    const rows = [];
    for (const reg of REGION_LIST[p]) {
      const file = path.join(ROOT, "regions", p, `${reg.code}.json`);
      const part = mergePart(parts[p][reg.code], readJson(file), fetchedAt, readJson(file)?.fetchedAt);
      const items = [...Object.values(part.compute), part.storage, ...Object.values(part.meters).filter((x) => x && x.live)];
      const good = items.filter((x) => x?.ok).length;
      const { lat, lon, city, country, geo, code } = reg;
      // A region is offered on the page only if its server prices and most others were found.
      const usable = Object.values(part.compute).some((x) => x.ok) && good >= items.length * 0.6;
      rows.push({ code, city, country, geo, lat, lon, found: good, total: items.length, usable });
      if (!CHECK_ONLY) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify({ provider: p, region: code, fetchedAt, ...part }) + "\n"); }
    }
    index[p] = rows;
    console.log(`${p.padEnd(6)} ${rows.filter((r) => r.usable).length}/${rows.length} regions usable · ` + rows.filter((r) => !r.usable).map((r) => `${r.code} (${r.found}/${r.total})`).join(", "));
  }
}

if (CHECK_ONLY) {
  console.log("\n(check only: no files changed)");
} else {
  fs.writeFileSync(OUT, JSON.stringify(snap, null, 1) + "\n");
  if (index) fs.writeFileSync(path.join(ROOT, "regions", "index.json"), JSON.stringify(index) + "\n");
  console.log(`\nWrote public/prices.json${index ? " and public/regions/ (index + one file per region)" : ""}`);
}
