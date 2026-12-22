import {
  REGIONS, COMPUTE_TIERS, STORAGE, AZURE_FX_PROBE_SKU, CURRENCIES,
  awsEc2Spec, AWS_S3_STANDARD, gcpCoreSpec, gcpRamSpec, gcsStandardSpec,
} from "./config.js";
import { METERS } from "../public/catalog.js";
import {
  azureQuery, pickAzureLinuxOnDemand, pickAzureBlobHot, pickAzureMeter, azureVmFilter, azureBlobFilter,
} from "./sources/azure.js";
import { awsResolve } from "./sources/aws.js";
import { gcpResolve } from "./sources/gcp.js";

const ok = (sku, price, extra = {}) => ({ sku, price, ok: true, ...extra });
const fail = (sku, error) => ({ sku, price: null, ok: false, error });

async function settle(promise) {
  try { return { value: await promise }; } catch (e) { return { error: e.message || String(e) }; }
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
 * Fetch every price the app needs (VM model + serverless model) straight from
 * the three providers and return one normalized snapshot.
 * A failure on one item never fails the snapshot; it is recorded on that item.
 */
export async function buildPriceSnapshot({ gcpApiKey, fetchImpl = fetch, log = () => {} } = {}) {
  const az = REGIONS.azure.code, awsRegion = REGIONS.aws.code, gcpRegion = REGIONS.gcp.code;

  /* ---------------- Azure ---------------- */
  log("Azure: fetching…");
  const azureVm = Promise.all(COMPUTE_TIERS.map((t) =>
    settle(azureQuery(azureVmFilter(az, t.azure), { fetchImpl }).then(pickAzureLinuxOnDemand))));
  const azureBlob = settle(azureQuery(azureBlobFilter(az), { fetchImpl }).then(pickAzureBlobHot));
  const azureFx = Promise.all(CURRENCIES.map((c) => settle(azureQuery(azureVmFilter(az, AZURE_FX_PROBE_SKU), { currency: c, fetchImpl }).then(pickAzureLinuxOnDemand))));
  const byFilter = new Map();
  for (const m of METERS.filter((m) => m.live?.source === "azure")) {
    if (!byFilter.has(m.live.filter)) byFilter.set(m.live.filter, settle(azureQuery(m.live.filter, { fetchImpl })));
  }

  /* ---------------- AWS: group specs by price file ---------------- */
  const awsFiles = new Map(); // "Service|region" → { service, region, specs }
  const addAws = (service, region, id, spec) => {
    const k = `${service}|${region || ""}`;
    if (!awsFiles.has(k)) awsFiles.set(k, { service, region, specs: {} });
    awsFiles.get(k).specs[id] = spec;
  };
  COMPUTE_TIERS.forEach((t) => addAws("AmazonEC2", awsRegion, `vm:${t.id}`, awsEc2Spec(t.aws)));
  addAws("AmazonS3", awsRegion, "vm:storage", AWS_S3_STANDARD);
  for (const m of METERS.filter((m) => m.live?.source === "aws")) addAws(m.live.service, m.live.region, m.id, m.live.spec);

  const awsResults = {};
  // Sequential on purpose: the EC2 file is large; one stream at a time keeps memory low.
  for (const { service, region, specs } of awsFiles.values()) {
    log(`AWS: ${service}${region ? ` (${region})` : ""}…`);
    const r = await settle(awsResolve(service, region, specs, { fetchImpl }));
    for (const id of Object.keys(specs)) awsResults[id] = r.error ? { error: r.error } : r.value[id];
  }

  /* ---------------- Google Cloud ---------------- */
  log("Google Cloud: fetching…");
  const gcpSpecs = {};
  for (const fam of new Set(COMPUTE_TIERS.map((t) => t.gcp.family))) {
    gcpSpecs[`vm:core:${fam}`] = gcpCoreSpec(fam, gcpRegion);
    gcpSpecs[`vm:ram:${fam}`] = gcpRamSpec(fam, gcpRegion);
  }
  gcpSpecs["vm:storage"] = gcsStandardSpec(gcpRegion);
  for (const m of METERS.filter((m) => m.live?.source === "gcp")) gcpSpecs[m.id] = m.live.spec;
  const g = await settle(gcpResolve(gcpSpecs, gcpApiKey, { fetchImpl }));
  const gcpResults = Object.fromEntries(Object.keys(gcpSpecs).map((id) => [id, g.error ? { error: g.error } : g.value[id]]));

  const [vmRes, blobRes, fxRes] = await Promise.all([azureVm, azureBlob, azureFx]);
  const fromAzure = (res, sku) => {
    if (res.error) return fail(sku, res.error);
    if (!res.value) return fail(sku, "No matching price found");
    return item(sku, res.value);
  };

  /* ---------------- VM model ---------------- */
  const gcpVm = (t) => {
    const core = gcpResults[`vm:core:${t.gcp.family}`], ram = gcpResults[`vm:ram:${t.gcp.family}`];
    if (!core || core.error) return fail(t.gcp.name, core?.error || "No core price");
    if (!ram || ram.error) return fail(t.gcp.name, ram?.error || "No RAM price");
    return ok(t.gcp.name, t.gcp.vcpu * core.price + t.gcp.ramGb * ram.price,
      { detail: `${t.gcp.vcpu} × ${core.detail} + ${t.gcp.ramGb} GiB × ${ram.detail}` });
  };
  const compute = COMPUTE_TIERS.map((t, i) => ({
    id: t.id, label: t.label, vcpu: t.vcpu, ramGb: t.ramGb, unit: "hour",
    providers: {
      aws: item(t.aws, awsResults[`vm:${t.id}`]),
      azure: fromAzure(vmRes[i], t.azure),
      gcp: gcpVm(t),
    },
  }));
  const storage = {
    id: STORAGE.id, label: STORAGE.label, unit: "GB-month",
    providers: {
      aws: item(STORAGE.aws, awsResults["vm:storage"]),
      azure: fromAzure(blobRes, STORAGE.azure),
      gcp: item(STORAGE.gcp, gcpResults["vm:storage"]),
    },
  };

  /* ---------------- Serverless meters ---------------- */
  const meters = {};
  for (const m of METERS) {
    const src = m.live?.source;
    if (src === "aws") meters[m.id] = item(m.label, awsResults[m.id]);
    else if (src === "gcp") {
      const r = gcpResults[m.id];
      // e.g. Pub/Sub is priced per TiB but the estimator counts GiB
      meters[m.id] = item(m.label, m.live.divide && r && !r.error && r.price != null ? { ...r, price: r.price / m.live.divide } : r);
    }
    else if (src === "azure") {
      const res = await byFilter.get(m.live.filter);
      meters[m.id] = res.error ? fail(m.label, res.error) : fromAzure({ value: pickAzureMeter(res.value, m.live.pick) }, m.label);
    } else if (src === "vm-storage") meters[m.id] = { ...storage.providers[m.provider], sku: m.label };
    else if (src === "vm-compute") { meters[m.id] = { sku: m.label, price: null, ok: false, fromCompute: true, note: "Uses the server prices from the Virtual machines tab" }; continue; }
    else meters[m.id] = { sku: m.label, price: null, ok: false, error: "No live source; using reference or your entry" };
    meters[m.id].live = !!src;
  }

  // Exchange rates: the same Azure VM priced in USD and in each currency.
  const fx = { USD: 1 };
  const usdProbe = compute.find((c) => c.providers.azure.sku === AZURE_FX_PROBE_SKU)?.providers.azure;
  CURRENCIES.forEach((c, i) => {
    const r = fxRes[i];
    if (!r.error && r.value && usdProbe?.ok && r.value.price > 0) fx[c] = +(r.value.price / usdProbe.price).toPrecision(6);
  });
  const usdToInr = fx.INR != null ? Math.round(fx.INR * 100) / 100 : null;

  return {
    version: 3,
    fetchedAt: new Date().toISOString(),
    currency: "USD",
    usdToInr,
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
 * If an item failed this run but the previous snapshot had a good price,
 * keep the old price and mark it stale, so one bad fetch doesn't blank the app.
 */
export function mergeWithPrevious(fresh, prev) {
  const carry = (now, old) => {
    if (!now.ok && old?.price != null && old.sku === now.sku) {
      return { ...old, ok: true, stale: true, staleSince: old.asOf || prev.fetchedAt, error: now.error };
    }
    if (now.ok) now.asOf = fresh.fetchedAt;
    return now;
  };
  for (const c of fresh.compute) {
    const pc = prev?.compute?.find((x) => x.id === c.id);
    for (const p of Object.keys(c.providers)) c.providers[p] = carry(c.providers[p], pc?.providers?.[p]);
  }
  for (const p of Object.keys(fresh.storage.providers)) {
    fresh.storage.providers[p] = carry(fresh.storage.providers[p], prev?.storage?.providers?.[p]);
  }
  for (const id of Object.keys(fresh.meters || {})) {
    if (!fresh.meters[id].live) continue;
    fresh.meters[id] = carry(fresh.meters[id], prev?.meters?.[id]);
  }
  if (fresh.usdToInr == null && prev?.usdToInr != null) fresh.usdToInr = prev.usdToInr;
  fresh.fx = { ...(prev?.fx || {}), ...(prev?.usdToInr && !prev?.fx ? { INR: prev.usdToInr } : {}), ...(fresh.fx || {}) };
  return fresh;
}
