// Fetch live prices from AWS, Azure and Google Cloud and write public/prices.json.
//
//   GCP_API_KEY=AIza... npm run refresh     # fetch + write the file
//   GCP_API_KEY=AIza... npm run check       # fetch + report only, writes nothing
//
// Needs Node 18+. AWS and Azure need no key; Google Cloud needs a free API key.
// Runs daily in GitHub Actions (.github/workflows/refresh-prices.yml).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPriceSnapshot, mergeWithPrevious } from "../src/prices.js";
import { METERS } from "../public/catalog.js";

const CHECK_ONLY = process.argv.includes("--check");
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "prices.json");

let prev = null;
try { prev = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch {}

const t0 = Date.now();
const fresh = await buildPriceSnapshot({ gcpApiKey: process.env.GCP_API_KEY, log: (m) => console.log("  " + m) });
const snap = mergeWithPrevious(fresh, prev);
console.log(`\nFetched in ${((Date.now() - t0) / 1000).toFixed(0)} s · exchange rates for ${Object.keys(snap.fx || {}).length} currencies (Azure reference): ${Object.entries(snap.fx || {}).map(([c, r]) => `${c} ${r}`).join(", ")}\n`);

let failed = 0, warned = 0;
const cell = (p) => {
  if (p.stale) { failed++; return `↺ ${p.sku}: kept cached $${p.price} (live fetch failed: ${p.error})`; }
  if (!p.ok) { failed++; return `✗ ${p.sku}: ${p.error}`; }
  if (p.matches) warned++;
  return `${p.sku}  $${+p.price.toPrecision(6)}${p.unit ? ` per ${p.unit}` : ""}${p.matches ? `  ⚠ ${p.matches} different prices matched, first used` : ""}`;
};

console.log("== VM model ==");
for (const row of [...snap.compute, snap.storage]) {
  console.log(`${row.label}  (per ${row.unit})`);
  for (const p of ["aws", "azure", "gcp"]) console.log(`   ${p.padEnd(6)} ${cell(row.providers[p])}`);
}
console.log("\n== Serverless meters ==");
for (const m of METERS) {
  if (!m.live) { console.log(`   ${m.id.padEnd(22)} no live source → ${m.ref ? `reference $${m.ref.price}` : "user enters a price"}`); continue; }
  if (m.live.source === "vm-compute") { console.log(`   ${m.id.padEnd(22)} uses the VM tab server prices`); continue; }
  const s = snap.meters[m.id];
  console.log(`   ${m.id.padEnd(22)} ${cell(s)}  [meter expects per ${m.unit}]${s.detail && s.ok && !s.stale ? `\n${" ".repeat(26)}↳ ${s.detail}` : ""}`);
}

console.log(`\n${failed} failed · ${warned} ambiguous.` + (failed ? " Failed items keep their last good price if one exists; otherwise the app uses a reference rate or asks for a price." : ""));
if (!process.env.GCP_API_KEY) console.log("Note: GCP_API_KEY is not set, so Google Cloud prices could not be fetched.");

if (CHECK_ONLY) {
  console.log("\n(check only: public/prices.json not changed)");
} else {
  fs.writeFileSync(OUT, JSON.stringify(snap, null, 1) + "\n");
  console.log(`\nWrote ${path.relative(process.cwd(), OUT)}`);
}
