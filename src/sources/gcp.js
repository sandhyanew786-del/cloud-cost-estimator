// Google Cloud prices from the Cloud Billing Catalog API (needs a free API key).
//   GET https://cloudbilling.googleapis.com/v1/services?key=KEY
//   GET https://cloudbilling.googleapis.com/v1/services/<id>/skus?key=KEY&currencyCode=USD

const API = "https://cloudbilling.googleapis.com/v1";

async function getAll(url, field, fetchImpl) {
  const items = [];
  let token = "";
  for (let page = 0; page < 50; page++) {
    const res = await fetchImpl(url + (token ? `&pageToken=${encodeURIComponent(token)}` : ""));
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try { msg += `: ${(await res.json()).error?.message || ""}`; } catch {}
      throw new Error(`Google Cloud Billing API ${msg}`);
    }
    const json = await res.json();
    items.push(...(json[field] || []));
    token = json.nextPageToken;
    if (!token) break;
  }
  return items;
}

const rx = (s) => new RegExp(s.replace(/^\/|\/[a-z]*$/g, ""), /\/i$/.test(s) ? "i" : "");
const money = (p) => Number(p?.units || 0) + Number(p?.nanos || 0) / 1e9;

export function skuMatches(sku, spec) {
  if (spec.usageType && sku.category?.usageType !== spec.usageType) return false;
  if (spec.description && !rx(spec.description).test(sku.description || "")) return false;
  if (spec.notDescription && rx(spec.notDescription).test(sku.description || "")) return false;
  return true;
}

// Region choice: SKUs listed for the exact region win. Only if there are none,
// fall back to "global" SKUs (whose description names the region, if regionName is set).
export function pickRegional(skus, spec) {
  if (!spec.region) return skus;
  const exact = skus.filter((s) => (s.serviceRegions || []).includes(spec.region));
  if (exact.length) return exact;
  const global = skus.filter((s) => (s.serviceRegions || []).includes("global"));
  if (!spec.regionName) return global;
  const named = (list) => list.filter((s) => new RegExp(`\\b(${spec.regionName}|${spec.region})\\b`, "i").test(s.description || ""));
  // Prefer global SKUs that name the region; otherwise any SKU that names it (Google sometimes files
  // regional SKUs under a multi-region list).
  const g = named(global);
  return g.length ? g : named(skus);
}

export function skuPrice(sku) {
  const expr = sku.pricingInfo?.[0]?.pricingExpression;
  const tiers = (expr?.tieredRates || []).map((t) => ({ start: Number(t.startUsageAmount || 0), usd: money(t.unitPrice) }))
    .filter((t) => t.usd > 0).sort((a, b) => a.start - b.start);
  return tiers.length ? { usd: tiers[0].usd, unit: expr.usageUnit } : null;
}

/**
 * specs: { id: { service: "Cloud Run", region, description, notDescription?, usageType? } }
 * → { id: { price, unit, detail, matches? } | { error } }
 */
export async function gcpResolve(specs, apiKey, { fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error("GCP_API_KEY is not set");
  const services = await getAll(`${API}/services?key=${apiKey}&pageSize=5000`, "services", fetchImpl);
  const byName = Object.fromEntries(services.map((s) => [s.displayName, s.name]));
  const skuCache = {};
  const out = {};
  for (const [id, spec] of Object.entries(specs)) {
    try {
      const names = [].concat(spec.service);
      const svc = names.map((n) => byName[n]).find(Boolean);
      if (!svc) { out[id] = { error: `Service "${names.join(" / ")}" not found in catalog` }; continue; }
      skuCache[svc] ??= getAll(`${API}/${svc}/skus?key=${apiKey}&currencyCode=USD&pageSize=5000`, "skus", fetchImpl);
      const skus = pickRegional((await skuCache[svc]).filter((s) => skuMatches(s, spec)), spec);
      const priced = skus.map((s) => ({ s, p: skuPrice(s) })).filter((x) => x.p);
      if (!priced.length) { out[id] = { error: skus.length ? "Matched SKUs have no paid price" : "No matching SKU" }; continue; }
      const distinct = new Set(priced.map((x) => x.p.usd)).size;
      out[id] = { price: priced[0].p.usd, unit: priced[0].p.unit, detail: priced[0].s.description, ...(distinct > 1 ? { matches: distinct } : {}) };
    } catch (e) {
      out[id] = { error: e.message };
    }
  }
  return out;
}
