import {
  REGIONS, COMPUTE_TIERS, STORAGE, AZURE_FX_PROBE_SKU, CURRENCIES,
  awsEc2Spec, AWS_S3_STANDARD, gcpCoreSpec, gcpRamSpec, gcsStandardSpec,
} from "./config.js";
import { METERS } from "../public/catalog.js";
import { REGION_LIST, DEFAULT_REGIONS, regionInfo, retarget } from "../public/regions.js";
import {
  azureQuery, pickAzureLinuxOnDemand, pickAzureBlobHot, pickAzureMeter, azureVmFilter, azureBlobFilter,
} from "./sources/azure.js";
import { awsResolve } from "./sources/aws.js";
import { gcpResolve } from "./sources/gcp.js";

const PROVIDERS = ["aws", "azure", "gcp"];
const ok = (sku, price, extra = {}) => ({ sku, price, ok: true, ...extra });
const fail = (sku, error) => ({ sku, price: null, ok: false, error });

async function settle(promise) {
  try { return { value: await promise }; } catch (e) { return { error: e.message || String(e) }; }
}

// Run async jobs with at most `n` in flight (keeps API rate limits and memory in check).
async function pool(n, jobs) {
  const out = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => {
    while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); }
  }));
  return out;
}

// Turn a resolver result ({price, unit, detail, matches} | {error}) into a snapshot item.
function item(sku, r) {
  if (!r) return fail(sku, "No result");
  if (r.error) return fail(sku, r.error);
  return ok(sku, r.price, {
    ...(r.unit ? { unit: r.unit } : {}), ...(r.detail ? { detail: r.detail } : {}), ...(r.matches > 1 ? { matches: r.matches } : {}),
  });
}

/**
 * Fetch every price the app needs for the given regions of each cloud, in one pass:
 * each AWS price file is downloaded once (all regions' specs resolved together), each
 * distinct Azure query runs once, and Google's catalogue is read once per service.
 *
 * regions: { aws: ["ap-south-1", ...], azure: [...], gcp: [...] }
 * → { aws: { [code]: part }, azure: {...}, gcp: {...}, fx }
 *   where part = { compute: { [tierId]: item }, storage: item, meters: { [meterId]: item } }
 * A failure on one item never fails the run; it is recorded on that item.
 */
export async function fetchRegions({ regions, gcpApiKey, fetchImpl = fetch, log = () => {}, withFx = false, awsConcurrency = 2, azureConcurrency = 6 }) {
  const info = (p, code) => regionInfo(p, code) || { code };
  const out = { aws: {}, azure: {}, gcp: {} };

  /* ---------------- AWS: group every region's specs by price file ---------------- */
  const awsFiles = new Map(); // "Service|region" → { service, region, specs }
  const addAws = (service, region, id, spec) => {
    const k = `${service}|${region || ""}`;
    if (!awsFiles.has(k)) awsFiles.set(k, { service, region, specs: {} });
    awsFiles.get(k).specs[id] = spec;
  };
  for (const code of regions.aws || []) {
    const reg = info("aws", code);
    COMPUTE_TIERS.forEach((t) => addAws("AmazonEC2", code, `${code}|vm:${t.id}`, awsEc2Spec(t.aws)));
    addAws("AmazonS3", code, `${code}|vm:storage`, AWS_S3_STANDARD);
    for (const m of METERS.filter((m) => m.live?.source === "aws")) {
      const live = retarget("aws", m.live, reg);
      addAws(live.service, live.region, `${code}|${m.id}`, live.spec);
    }
  }
  const awsResults = {};
  const awsJobs = [...awsFiles.values()].map(({ service, region, specs }) => async () => {
    log(`AWS: ${service}${region ? ` (${region})` : ""}…`);
    const r = await settle(awsResolve(service, region, specs, { fetchImpl }));
    for (const id of Object.keys(specs)) awsResults[id] = r.error ? { error: r.error } : r.value[id];
  });

  /* ---------------- Azure: each distinct query once ---------------- */
  const azCache = new Map();
  const azQ = (filter, currency = "USD") => {
    const k = `${currency}|${filter}`;
    if (!azCache.has(k)) azCache.set(k, () => settle(azureQuery(filter, { currency, fetchImpl })));
    return k;
  };
  const azPlan = {};
  for (const code of regions.azure || []) {
    const reg = info("azure", code);
    azPlan[code] = {
      vm: COMPUTE_TIERS.map((t) => azQ(azureVmFilter(code, t.azure))),
      blob: azQ(azureBlobFilter(code)),
      meters: Object.fromEntries(METERS.filter((m) => m.live?.source === "azure").map((m) => [m.id, { key: azQ(retarget("azure", m.live, reg).filter), pick: m.live.pick }])),
    };
  }
  const fxKeys = withFx ? CURRENCIES.map((c) => azQ(azureVmFilter(DEFAULT_REGIONS.azure, AZURE_FX_PROBE_SKU), c)) : [];
  const azResults = {};
  const azJobs = [...azCache.entries()].map(([k, run]) => async () => { azResults[k] = await run(); });

  /* ---------------- Google Cloud: one catalogue read, all regions ---------------- */
  const gcpSpecs = {};
  for (const code of regions.gcp || []) {
    const reg = info("gcp", code);
    for (const fam of new Set(COMPUTE_TIERS.map((t) => t.gcp.family))) {
      gcpSpecs[`${code}|vm:core:${fam}`] = gcpCoreSpec(fam, code);
      gcpSpecs[`${code}|vm:ram:${fam}`] = gcpRamSpec(fam, code);
    }
    gcpSpecs[`${code}|vm:storage`] = gcsStandardSpec(code);
    for (const m of METERS.filter((m) => m.live?.source === "gcp")) gcpSpecs[`${code}|${m.id}`] = retarget("gcp", m.live, reg).spec;
  }

  log(`Fetching: ${awsFiles.size} AWS price files, ${azCache.size} Azure queries, ${Object.keys(gcpSpecs).length} Google Cloud prices…`);
  const gcpRun = Object.keys(gcpSpecs).length ? settle(gcpResolve(gcpSpecs, gcpApiKey, { fetchImpl })) : Promise.resolve({ value: {} });
  const [g] = await Promise.all([gcpRun, pool(awsConcurrency, awsJobs), pool(azureConcurrency, azJobs)]);
  const gcpResults = Object.fromEntries(Object.keys(gcpSpecs).map((id) => [id, g.error ? { error: g.error } : g.value[id]]));

  const fromAzure = (res, sku, pick) => {
    if (!res) return fail(sku, "Not fetched");
    if (res.error) return fail(sku, res.error);
    const v = pick(res.value);
    return v ? item(sku, v) : fail(sku, "No matching price found");
  };

  /* ---------------- assemble one part per region ---------------- */
  const meterItems = (p, code, resolve) => {
    const meters = {};
    for (const m of METERS.filter((m) => m.provider === p)) {
      const src = m.live?.source;
      if (src === p) meters[m.id] = resolve(m);
      else if (src === "vm-compute") { meters[m.id] = { sku: m.label, price: null, ok: false, fromCompute: true }; continue; }
      else if (src === "vm-storage") meters[m.id] = null; // filled from storage below
      else meters[m.id] = { sku: m.label, price: null, ok: false, error: "No live source; using reference or your entry" };
      if (meters[m.id]) meters[m.id].live = !!src;
    }
    return meters;
  };
  const finishStorage = (meters, p, storage) => {
    for (const m of METERS.filter((m) => m.provider === p && m.live?.source === "vm-storage")) meters[m.id] = { ...storage, sku: m.label, live: true };
  };

  for (const code of regions.aws || []) {
    const compute = Object.fromEntries(COMPUTE_TIERS.map((t) => [t.id, item(t.aws, awsResults[`${code}|vm:${t.id}`])]));
    const storage = item(STORAGE.aws, awsResults[`${code}|vm:storage`]);
    const meters = meterItems("aws", code, (m) => item(m.label, awsResults[`${code}|${m.id}`]));
    finishStorage(meters, "aws", storage);
    out.aws[code] = { compute, storage, meters };
  }
  for (const code of regions.azure || []) {
    const plan = azPlan[code];
    const compute = Object.fromEntries(COMPUTE_TIERS.map((t, i) => [t.id, fromAzure(azResults[plan.vm[i]], t.azure, pickAzureLinuxOnDemand)]));
    const storage = fromAzure(azResults[plan.blob], STORAGE.azure, pickAzureBlobHot);
    const meters = meterItems("azure", code, (m) => fromAzure(azResults[plan.meters[m.id].key], m.label, (items) => pickAzureMeter(items, plan.meters[m.id].pick)));
    finishStorage(meters, "azure", storage);
    out.azure[code] = { compute, storage, meters };
  }
  for (const code of regions.gcp || []) {
    const compute = Object.fromEntries(COMPUTE_TIERS.map((t) => {
      const core = gcpResults[`${code}|vm:core:${t.gcp.family}`], ram = gcpResults[`${code}|vm:ram:${t.gcp.family}`];
      if (!core || core.error) return [t.id, fail(t.gcp.name, core?.error || "No core price")];
      if (!ram || ram.error) return [t.id, fail(t.gcp.name, ram?.error || "No RAM price")];
      return [t.id, ok(t.gcp.name, t.gcp.vcpu * core.price + t.gcp.ramGb * ram.price,
        { detail: `${t.gcp.vcpu} × ${core.detail} + ${t.gcp.ramGb} GiB × ${ram.detail}` })];
    }));
    const storage = item(STORAGE.gcp, gcpResults[`${code}|vm:storage`]);
    const meters = meterItems("gcp", code, (m) => {
      const r = gcpResults[`${code}|${m.id}`];
      // e.g. Pub/Sub is priced per TiB but the estimator counts GiB
      return item(m.label, m.live.divide && r && !r.error && r.price != null ? { ...r, price: r.price / m.live.divide } : r);
    });
    finishStorage(meters, "gcp", storage);
    out.gcp[code] = { compute, storage, meters };
  }

  // Exchange rates: the same Azure VM priced in USD and in each currency.
  if (withFx) {
    const fx = { USD: 1 };
    const usd = out.azure[DEFAULT_REGIONS.azure]?.compute[COMPUTE_TIERS.find((t) => t.azure === AZURE_FX_PROBE_SKU)?.id];
    CURRENCIES.forEach((c, i) => {
      const res = azResults[fxKeys[i]];
      const v = res && !res.error ? pickAzureLinuxOnDemand(res.value) : null;
      if (v && usd?.ok && v.price > 0) fx[c] = +(v.price / usd.price).toPrecision(6);
    });
    out.fx = fx;
  }
  return out;
}

/** Build the classic single-region snapshot (public/prices.json) from one region per cloud. */
export function snapshotFrom(parts, codes = DEFAULT_REGIONS, fx = { USD: 1 }) {
  const P = Object.fromEntries(PROVIDERS.map((p) => [p, parts[p][codes[p]]]));
  const compute = COMPUTE_TIERS.map((t) => ({
    id: t.id, label: t.label, vcpu: t.vcpu, ramGb: t.ramGb, unit: "hour",
    providers: Object.fromEntries(PROVIDERS.map((p) => [p, P[p].compute[t.id]])),
  }));
  const storage = { id: STORAGE.id, label: STORAGE.label, unit: "GB-month", providers: Object.fromEntries(PROVIDERS.map((p) => [p, P[p].storage])) };
  const meters = {};
  for (const m of METERS) meters[m.id] = P[m.provider].meters[m.id] || { sku: m.label, price: null, ok: false, error: "Not fetched" };
  return {
    version: 3,
    fetchedAt: new Date().toISOString(),
    currency: "USD",
    usdToInr: fx.INR != null ? Math.round(fx.INR * 100) / 100 : null,
    fx,
    fxSource: "Azure Retail Prices API (same VM priced in each currency)",
    pricing: "On-demand / pay-as-you-go list prices",
    sources: {
      aws: "AWS Price List Bulk files (public)",
      azure: "Azure Retail Prices API (public)",
      gcp: "Google Cloud Billing Catalog API",
    },
    regions: REGIONS,
    compute,
    storage,
    meters,
  };
}

/**
 * Default (India) snapshot only: what the tests and `npm run check` use.
 * The daily job uses fetchRegions() for every region (see scripts/refresh.mjs).
 */
export async function buildPriceSnapshot({ gcpApiKey, fetchImpl = fetch, log = () => {} } = {}) {
  const regions = Object.fromEntries(PROVIDERS.map((p) => [p, [DEFAULT_REGIONS[p]]]));
  const parts = await fetchRegions({ regions, gcpApiKey, fetchImpl, log, withFx: true });
  return snapshotFrom(parts, DEFAULT_REGIONS, parts.fx);
}

export const allRegionCodes = () => Object.fromEntries(PROVIDERS.map((p) => [p, REGION_LIST[p].map((x) => x.code)]));

/**
 * If an item failed this run but the previous run had a good price,
 * keep the old price and mark it stale, so one bad fetch doesn't blank the app.
 */
export function carryItem(now, old, fetchedAt, prevFetchedAt) {
  if (!now) return now;
  if (!now.ok && old?.price != null && old.sku === now.sku) {
    return { ...old, ok: true, stale: true, staleSince: old.asOf || prevFetchedAt, error: now.error };
  }
  if (now.ok) now.asOf = fetchedAt;
  return now;
}
export function mergePart(fresh, prev, fetchedAt, prevFetchedAt) {
  for (const id of Object.keys(fresh.compute)) fresh.compute[id] = carryItem(fresh.compute[id], prev?.compute?.[id], fetchedAt, prevFetchedAt);
  fresh.storage = carryItem(fresh.storage, prev?.storage, fetchedAt, prevFetchedAt);
  for (const id of Object.keys(fresh.meters)) if (fresh.meters[id]?.live) fresh.meters[id] = carryItem(fresh.meters[id], prev?.meters?.[id], fetchedAt, prevFetchedAt);
  return fresh;
}
export function mergeWithPrevious(fresh, prev) {
  const c = (now, old) => carryItem(now, old, fresh.fetchedAt, prev?.fetchedAt);
  for (const row of fresh.compute) {
    const pc = prev?.compute?.find((x) => x.id === row.id);
    for (const p of Object.keys(row.providers)) row.providers[p] = c(row.providers[p], pc?.providers?.[p]);
  }
  for (const p of Object.keys(fresh.storage.providers)) fresh.storage.providers[p] = c(fresh.storage.providers[p], prev?.storage?.providers?.[p]);
  for (const id of Object.keys(fresh.meters || {})) if (fresh.meters[id].live) fresh.meters[id] = c(fresh.meters[id], prev?.meters?.[id]);
  if (fresh.usdToInr == null && prev?.usdToInr != null) fresh.usdToInr = prev.usdToInr;
  fresh.fx = { ...(prev?.fx || {}), ...(prev?.usdToInr && !prev?.fx ? { INR: prev.usdToInr } : {}), ...(fresh.fx || {}) };
  return fresh;
}
