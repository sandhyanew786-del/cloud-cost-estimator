// Offline tests with mocked AWS / Azure / Google responses:  npm test
import assert from "node:assert/strict";
import { buildPriceSnapshot, mergeWithPrevious, fetchRegions, mergePart } from "../src/prices.js";
import { REGION_LIST, nearestRegion, retarget, regionInfo } from "../public/regions.js";
import { pickAzureLinuxOnDemand, pickAzureMeter, azureUnitDivisor } from "../src/sources/azure.js";
import { productMatches } from "../src/sources/aws.js";
import { skuMatches, skuPrice, pickRegional } from "../src/sources/gcp.js";
import { totals, lineCost } from "../public/estimate.js";
import { DEFAULT_WORKLOAD, METERS, derive, scaleWorkload } from "../public/catalog.js";
import { serverlessTotals, resolvePrice } from "../public/serverless.js";
import { mockFetch } from "./mock-apis.mjs";

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log("✓", name); };
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const snapOf = (opts = {}) => buildPriceSnapshot({ gcpApiKey: opts.gcpApiKey ?? "test-gcp", fetchImpl: mockFetch(opts) });

/* ---------------- source helpers ---------------- */
await test("Azure: Linux on-demand picker, unit divisors, meter picker", () => {
  near(pickAzureLinuxOnDemand([
    { type: "Consumption", unitOfMeasure: "1 Hour", productName: "VM", skuName: "D2s v5", retailPrice: 0.1 },
    { type: "Consumption", unitOfMeasure: "1 Hour", productName: "VM Windows", skuName: "D2s v5", retailPrice: 0.2 },
  ]).price, 0.1);
  assert.equal(azureUnitDivisor("1M"), 1e6);
  assert.equal(azureUnitDivisor("10"), 10);
  assert.equal(azureUnitDivisor("1 GiB Hour", { perSecond: true }), 3600);
  near(pickAzureMeter([
    { type: "Consumption", meterName: "Standard Data Transfer Out", unitOfMeasure: "1 GB", tierMinimumUnits: 0, retailPrice: 0 },
    { type: "Consumption", meterName: "Standard Data Transfer Out", unitOfMeasure: "1 GB", tierMinimumUnits: 100, retailPrice: 0.12 },
  ], { meterName: ["Data Transfer Out"], paidTier: true }).price, 0.12);
});

await test("AWS: attribute matching with values and regexes", () => {
  const p = { productFamily: "Amazon DynamoDB PayPerRequest Throughput", attributes: { usagetype: "APS3-IA-ReadRequestUnits" } };
  const spec = METERS.find((m) => m.id === "aws.ddb.reads").live.spec;
  assert.equal(productMatches(p, spec), false);   // IA table class excluded
  assert.equal(productMatches({ ...p, attributes: { usagetype: "APS3-ReadRequestUnits" } }, spec), true);
});

await test("Google: SKU names, tiers, region choice", () => {
  const mk = (description, regions, rates) => ({ description, serviceRegions: regions,
    pricingInfo: [{ pricingExpression: { usageUnit: "s", tieredRates: rates.map(([a, p]) => ({ startUsageAmount: a, unitPrice: { units: "0", nanos: Math.round(p * 1e9) } })) } }] });
  const spec = METERS.find((m) => m.id === "gcp.run.cpu").live.spec;
  assert.equal(skuMatches(mk("Services CPU Tier 2 (Request-based billing)", [], []), spec), true);
  assert.equal(skuMatches(mk("Services CPU (Instance-based billing) in asia-south1", [], []), spec), false);
  assert.equal(skuMatches(mk("Services Min Instance CPU (Request-based billing)", [], []), spec), false);
  near(skuPrice(mk("x", [], [[0, 0], [180000, 0.000024]])).usd, 0.000024);
  // exact region beats global; global falls back by region name
  const a = mk("Read Ops Mumbai", ["asia-south1"], []), b = mk("Read Ops Finland", ["global"], []), c = mk("Stored Data Mumbai", ["global"], []);
  assert.deepEqual(pickRegional([a, b], { region: "asia-south1", regionName: "Mumbai" }), [a]);
  assert.deepEqual(pickRegional([b, c], { region: "asia-south1", regionName: "Mumbai" }), [c]);
});

/* ---------------- snapshot ---------------- */
await test("snapshot: every VM price and live meter resolves from all three sources", async () => {
  const s = await snapOf();
  for (const c of [...s.compute, s.storage]) for (const p of ["aws", "azure", "gcp"]) assert.equal(c.providers[p].ok, true, `${c.id}/${p}: ${c.providers[p].error}`);
  for (const m of METERS.filter((m) => m.live && m.live.source !== "vm-compute")) assert.equal(s.meters[m.id].ok, true, `${m.id}: ${s.meters[m.id].error}`);
  assert.equal(s.usdToInr, 86.5);
  assert.equal(s.fx.EUR, 0.92);
  assert.equal(s.fx.USD, 1);
  assert.equal(s.fx.AUD, undefined); // a currency the API doesn't return is left out, not guessed
});

await test("snapshot picks the right product among decoys", async () => {
  const s = await snapOf();
  near(s.compute[1].providers.aws.price, 0.101);                 // Linux, not Windows
  near(s.compute[1].providers.gcp.price, 2 * 0.0379 + 8 * 0.0051); // N2 core+ram, not custom/spot
  near(s.compute[0].providers.gcp.price, 1 * 0.0261 + 4 * 0.0035); // e2-medium billed as 1 vCPU
  near(s.storage.providers.aws.price, 0.025);                    // S3 Standard first tier
  near(s.storage.providers.gcp.price, 0.023);                    // regional, not dual-region
  near(s.meters["aws.lambda.gbs"].price, 0.0000166667);          // x86, not ARM
  near(s.meters["aws.apigw.requests"].price, 0.0000011);         // HTTP API, not REST
  near(s.meters["aws.ddb.storage"].price, 0.285);                // first PAID tier after 25 GB
  near(s.meters["aws.cf.transfer"].price, 0.109);                // India
  near(s.meters["gcp.run.cpu"].price, 0.0000336);                // Mumbai's tier, request-based, paid tier
  near(s.meters["gcp.run.memory"].price, 0.0000035);
  near(s.meters["gcp.fs.writes"].price, 0.0000009);              // Mumbai, not "Europe 3"
  near(s.meters["gcp.fs.storage"].price, 0.18);                  // global SKU named Mumbai
  near(s.meters["gcp.fs.reads"].price, 0.0000003);
  near(s.meters["azure.func.executions"].price, 0.4e-6);         // "10" unit → per execution
  near(s.meters["azure.cosmos.ru"].price, 0.25e-6);
  near(s.meters["azure.bandwidth"].price, 0.12);
});

await test("missing Google key fails only Google items; Azure + AWS still live", async () => {
  const s = await snapOf({ gcpApiKey: "" });
  assert.equal(s.compute[0].providers.gcp.ok, false);
  assert.match(s.compute[0].providers.gcp.error, /GCP_API_KEY/);
  assert.equal(s.compute[0].providers.aws.ok, true);
  assert.equal(s.meters["azure.func.gbs"].ok, true);
});

await test("one AWS file down: other files still resolve; merge keeps cached prices", async () => {
  const good = mergeWithPrevious(await snapOf(), null);
  const bad = await snapOf({ fail: ["AmazonEC2"] });
  assert.equal(bad.compute[0].providers.aws.ok, false);
  assert.equal(bad.meters["aws.lambda.gbs"].ok, true);
  const merged = mergeWithPrevious(bad, JSON.parse(JSON.stringify(good)));
  assert.equal(merged.compute[0].providers.aws.stale, true);
  near(merged.compute[0].providers.aws.price, 0.0448);
});

/* ---------------- cost maths ---------------- */
await test("baseline workload matches deck slide 5", () => {
  const d = derive(DEFAULT_WORKLOAD);
  assert.deepEqual([d.requests, d.reads, d.writes], [20000, 100000, 20000]);
});

await test("price resolution order: override → live → reference → missing", async () => {
  const s = await snapOf({ fail: ["AWSLambda", "AmazonDynamoDB"] });
  const get = (id) => METERS.find((m) => m.id === id);
  assert.equal(resolvePrice(get("aws.lambda.gbs"), s).source, "reference");
  assert.equal(resolvePrice(get("aws.ddb.reads"), s).source, "missing");
  assert.equal(resolvePrice(get("aws.ddb.reads"), s, { "aws.ddb.reads": 1e-6 }).source, "override");
  assert.equal(resolvePrice(get("aws.apigw.requests"), s).source, "live");
});

await test("baseline totals with free allowances", async () => {
  const s = await snapOf();
  const t = serverlessTotals(DEFAULT_WORKLOAD, s, { applyFree: true });
  near(t.byProvider.aws.total, 20000 * 0.0000011 + 100000 * 0.000000285 + 20000 * 0.00000142 + 5 * 0.025);
  near(t.byProvider.gcp.total, 5 * 0.023);
  near(t.byProvider.azure.total, 220000 * 0.25e-6 + 1 * 0.25 + 5 * 0.0196);
});

await test("growth presets scale; Entra is priced above 50k MAU", async () => {
  const s = await snapOf();
  const w = scaleWorkload(DEFAULT_WORKLOAD, 10000);
  assert.equal(derive(w).requests, 2_000_000);
  assert.equal(serverlessTotals(w, s).byProvider.azure.incomplete, false);
  const big = scaleWorkload(DEFAULT_WORKLOAD, 60000);
  const az = serverlessTotals(big, s).byProvider.azure;
  assert.equal(az.incomplete, false);
  near(az.byComponent.auth, 10000 * 0.01625);
});

await test("VM model totals", async () => {
  const s = await snapOf();
  const t = totals(s, [{ resourceId: "gp-2-8", qty: 2, amount: 730 }, { resourceId: "object-std", qty: 1, amount: 500 }]);
  near(t.byProvider.azure.cost, 2 * 730 * 0.096 + 500 * 0.0196);
  near(t.byProvider.gcp.cost, 2 * 730 * (2 * 0.0379 + 8 * 0.0051) + 500 * 0.023);
  assert.equal(lineCost(s, { resourceId: "gp-2-8", qty: -3, amount: 730 }).aws.cost, 0);
});


/* ---------------- service picker ---------------- */
await test("service picker: new services pick the right product among decoys", async () => {
  const s = await snapOf();
  const M = s.meters;
  near(M["aws.fargate.vcpu"].price, 0.04256);       // x86 Linux, not ARM
  near(M["aws.fargate.mem"].price, 0.00467);        // Linux, not Windows
  near(M["aws.rds.instance"].price, 0.051);         // PostgreSQL Single-AZ
  near(M["aws.rds.storage"].price, 0.131);
  near(M["aws.s3ia.storage"].price, 0.019);
  near(M["aws.cwlogs"].price, 0.67);                // standard logs, not IA class
  near(M["aws.sqs"].price, 0.0000004);              // standard, not FIFO
  near(M["azure.aca.vcpu"].price, 0.0864 / 3600);   // active, per second
  near(M["azure.aca.mem"].price, 0.0108 / 3600);
  near(M["azure.aca.requests"].price, 0.40 / 1e6);
  near(M["azure.pg.instance"].price, 0.0207);       // B1ms, not B2s
  near(M["azure.pg.storage"].price, 0.13);          // not backup
  near(M["azure.blobcool.storage"].price, 0.0109);
  near(M["azure.logs"].price, 2.99);                // Analytics, not Basic or commitment
  near(M["azure.servicebus"].price, 0.05 / 1e6);    // Basic tier
  near(M["gcp.sql.cpu"].price, 0.0413);             // zonal Mumbai, not regional/commitment
  near(M["gcp.sql.ram"].price, 0.007);
  near(M["gcp.sql.storage"].price, 0.204);
  near(M["gcp.nearline.storage"].price, 0.016);
  near(M["gcp.logging"].price, 0.5);
  near(M["gcp.pubsub"].price, 40 / 1024);           // $40 per TiB → per GiB
});

await test("service picker: only the chosen services are costed", async () => {
  const s = await snapOf();
  const { serverlessTotals, activeMeters } = await import("../public/serverless.js");
  const { DEFAULT_WORKLOAD } = await import("../public/catalog.js");
  const base = { ...DEFAULT_WORKLOAD, choices: { ...DEFAULT_WORKLOAD.choices } };
  const ids = (w) => activeMeters(w).map((m) => m.id);
  assert.ok(ids(base).includes("aws.lambda.gbs") && !ids(base).includes("aws.fargate.vcpu") && !ids(base).includes("aws.sqs"));
  const w = { ...base, choices: { ...base.choices, api: "server", database: "sql", storage: "infrequent", monitoring: "on", queue: "on" } };
  const list = ids(w);
  for (const id of ["aws.server", "aws.rds.instance", "aws.s3ia.storage", "aws.cwlogs", "aws.sqs", "gcp.pubsub"]) assert.ok(list.includes(id), id);
  for (const id of ["aws.lambda.gbs", "aws.ddb.reads", "aws.s3.storage"]) assert.ok(!list.includes(id), id);
  // virtual server reuses the VM tab price for the chosen size
  const t = serverlessTotals({ ...w, serverSize: "gp-2-8", serverCount: 2 }, s, { applyFree: true });
  const line = t.lines.find((l) => l.meter.id === "aws.server");
  near(line.price, 0.101); near(line.cost, 0.101 * 730 * 2);
  // RDS bills at least 20 GB
  near(t.lines.find((l) => l.meter.id === "aws.rds.storage").qty, 20);
  assert.ok(t.byProvider.aws.byComponent.monitoring >= 0 && t.byProvider.aws.byComponent.queue >= 0);
  assert.equal(t.byProvider.aws.incomplete, false);
});
await test("Azure: reads every page of results", async () => {
  const { azureQuery } = await import("../src/sources/azure.js");
  const pages = { 1: { Items: [{ n: 1 }], NextPageLink: "https://prices.azure.com/api/retail/prices?page=2" },
                  2: { Items: [{ n: 2 }], NextPageLink: "https://prices.azure.com/api/retail/prices?page=3" },
                  3: { Items: [{ n: 3 }], NextPageLink: null } };
  const fake = async (u) => Response.json(pages[Number((String(u).match(/page=(\d)/) || [])[1] || 1)]);
  const items = await azureQuery("x", { fetchImpl: fake });
  assert.deepEqual(items.map((i) => i.n), [1, 2, 3]);
});

await test("Entra External ID: Core tier price above 50,000 users", async () => {
  const s = await snapOf();
  near(s.meters["azure.entra.mau"].price, 0.01625);
});

await test("Google Cloud Run (instance-based) and Cloud SQL fall back to published rates", async () => {
  const s = await snapOf();
  for (const k of ["gcp.sql.cpu", "gcp.sql.ram", "gcp.sql.storage", "gcp.runinst.cpu", "gcp.runinst.mem"]) s.meters[k] = { ok: false, price: null, error: "No matching SKU" };
  const { resolvePrice } = await import("../public/serverless.js");
  const { METERS } = await import("../public/catalog.js");
  for (const k of ["gcp.sql.cpu", "gcp.runinst.cpu"]) {
    const r = resolvePrice(METERS.find((m) => m.id === k), s);
    assert.equal(r.source, "reference", k);
  }
  assert.equal(METERS.find((m) => m.id === "gcp.runinst.cpu").free(), 240000);
});

/* ---------------- every region ---------------- */
await test("regions: one run prices several regions, each AWS file once, queries target the right region", async () => {
  const base = mockFetch({}), seen = [];
  // The mock only has India data, so answer other regions with it, but record what was asked for.
  const fetchImpl = (url) => {
    const u = decodeURIComponent(String(url)); seen.push(u);
    return base(u.replace(/\/current\/(eu-west-1|us-east-1)\//, "/current/ap-south-1/").replace(/'westeurope'/g, "'centralindia'"));
  };
  const parts = await fetchRegions({ regions: { aws: ["ap-south-1", "eu-west-1"], azure: ["centralindia", "westeurope"], gcp: ["asia-south1", "europe-west1"] }, gcpApiKey: "test-gcp", fetchImpl });
  for (const code of ["ap-south-1", "eu-west-1"]) {
    for (const [id, it] of Object.entries(parts.aws[code].compute)) assert.equal(it.ok, true, `aws ${code} ${id}: ${it.error}`);
    assert.equal(parts.aws[code].meters["aws.lambda.requests"].ok, true);
  }
  assert.ok(seen.some((u) => u.includes("/AmazonEC2/current/eu-west-1/")), "EU EC2 file requested");
  assert.equal(seen.filter((u) => u.includes("/AmazonEC2/current/ap-south-1/")).length, 1, "each AWS file fetched once");
  assert.equal(seen.filter((u) => /AmazonCloudFront\/current\/index\.json/.test(u)).length, 1, "global CloudFront file fetched once for all regions");
  assert.ok(seen.some((u) => u.includes("armRegionName eq 'westeurope'")), "Azure queried for West Europe");
  assert.equal(parts.azure.westeurope.meters["azure.func.executions"].ok, true);
  assert.equal(parts.azure.westeurope.meters["azure.entra.mau"].ok, true, "global Entra price shared by every region");
  // Google has no Belgium SKUs in the mock: those prices are missing, nothing crashes, Mumbai still fine.
  assert.equal(parts.gcp["asia-south1"].meters["gcp.run.requests"].ok, true);
  assert.equal(parts.gcp["europe-west1"].meters["gcp.run.requests"].ok, true, "worldwide SKU applies to every region");
  assert.equal(parts.gcp["europe-west1"].meters["gcp.fs.reads"].ok, false, "a Mumbai-only SKU is not used for Belgium");
});

await test("regions: retarget swaps region codes, CloudFront zone and Google place name", () => {
  const cf = METERS.find((m) => m.id === "aws.cf.transfer").live;
  assert.match(JSON.stringify(retarget("aws", cf, regionInfo("aws", "eu-west-2"))), /"value":"Europe"/);
  const cfr = METERS.find((m) => m.id === "aws.cf.requests").live;
  assert.match(JSON.stringify(retarget("aws", cfr, regionInfo("aws", "ap-northeast-1"))), /\^JP-Requests/);
  const lam = METERS.find((m) => m.id === "aws.lambda.requests").live;
  assert.equal(retarget("aws", lam, regionInfo("aws", "us-east-1")).region, "us-east-1");
  const fn = METERS.find((m) => m.id === "azure.func.executions").live;
  assert.match(retarget("azure", fn, regionInfo("azure", "japaneast")).filter, /armRegionName eq 'japaneast'/);
  const fs = METERS.find((m) => m.id === "gcp.fs.reads").live;
  const g = retarget("gcp", fs, regionInfo("gcp", "europe-west3"));
  assert.equal(g.spec.region, "europe-west3"); assert.equal(g.spec.regionName, "Frankfurt");
});

await test("regions: nearest-region matching and a complete catalogue", () => {
  assert.equal(nearestRegion("azure", regionInfo("aws", "ap-south-1")).code, "westindia");
  assert.equal(nearestRegion("gcp", regionInfo("aws", "eu-central-1")).code, "europe-west3");
  assert.equal(nearestRegion("aws", regionInfo("gcp", "australia-southeast1")).code, "ap-southeast-2");
  for (const p of ["aws", "azure", "gcp"]) assert.equal(new Set(REGION_LIST[p].map((r) => r.code)).size, REGION_LIST[p].length, `${p}: no duplicate codes`);
  assert.ok(REGION_LIST.aws.length >= 30 && REGION_LIST.azure.length >= 50 && REGION_LIST.gcp.length >= 40);
});

await test("regions: a failed region keeps yesterday's prices", () => {
  const prev = { compute: { "gp-2-8": { sku: "m6i.large", price: 0.1, ok: true, asOf: "2026-12-20" } }, storage: { sku: "S3", price: 0.02, ok: true }, meters: {} };
  const fresh = { compute: { "gp-2-8": { sku: "m6i.large", price: null, ok: false, error: "HTTP 503" } }, storage: { sku: "S3", price: 0.023, ok: true }, meters: {} };
  const m = mergePart(fresh, prev, "2026-12-22", "2026-12-21");
  assert.equal(m.compute["gp-2-8"].price, 0.1); assert.equal(m.compute["gp-2-8"].stale, true);
  assert.equal(m.storage.price, 0.023);
});

console.log(`\n${passed} tests passed`);
