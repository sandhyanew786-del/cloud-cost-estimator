// Azure prices from the public Azure Retail Prices API (no key needed).

const AZURE_URL = "https://prices.azure.com/api/retail/prices";

/* ----------------------------- Azure (no key) ----------------------------- */

export async function azureQuery(filter, { currency = "USD", fetchImpl = fetch, maxPages = 30, retryDelayMs = 1500 } = {}) {
  // Azure returns 100 items per page; follow NextPageLink so nothing on later pages is missed.
  let url = `${AZURE_URL}?currencyCode='${currency}'&$filter=${encodeURIComponent(filter)}`;
  const items = [];
  for (let page = 0; url && page < maxPages; page++) {
    let res;
    for (let attempt = 0; ; attempt++) {
      res = await fetchImpl(url);
      // Too many requests or a temporary server error: wait and try again (up to 4 times).
      if ((res.status === 429 || res.status >= 500) && attempt < 4) { await new Promise((r) => setTimeout(r, retryDelayMs * 2 ** attempt)); continue; }
      break;
    }
    if (!res.ok) throw new Error(`Azure API returned HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data.Items)) items.push(...data.Items);
    url = data.NextPageLink || null;
  }
  return items;
}

// From all meters for one VM size, keep the Linux, pay-as-you-go, per-hour price.
export function pickAzureLinuxOnDemand(items) {
  const matches = items.filter((i) =>
    i.type === "Consumption" &&
    i.unitOfMeasure === "1 Hour" &&
    !/windows/i.test(i.productName || "") &&
    !/(spot|low priority)/i.test(i.skuName || "") &&
    Number(i.retailPrice) > 0
  );
  if (!matches.length) return null;
  const best = matches.find((i) => i.isPrimaryMeterRegion) || matches[0];
  return { price: Number(best.retailPrice), matches: matches.length, detail: best.productName };
}

// Blob storage: Hot LRS "Data Stored", first (0 GB) tier.
export function pickAzureBlobHot(items) {
  const matches = items.filter((i) =>
    i.type === "Consumption" &&
    /data stored/i.test(i.meterName || "") &&
    /GB\/Month/i.test(i.unitOfMeasure || "") &&
    Number(i.tierMinimumUnits || 0) === 0 &&
    Number(i.retailPrice) > 0
  );
  if (!matches.length) return null;
  const best = matches.find((i) => /block blob v2/i.test(i.productName || "")) || matches[0];
  const perUnit = /^100 /.test(best.unitOfMeasure) ? Number(best.retailPrice) / 100 : Number(best.retailPrice);
  return { price: perUnit, matches: matches.length, detail: best.productName };
}

export function azureVmFilter(region, sku) {
  return `serviceName eq 'Virtual Machines' and armRegionName eq '${region}' and armSkuName eq '${sku}' and priceType eq 'Consumption'`;
}

export function azureBlobFilter(region) {
  return `serviceName eq 'Storage' and armRegionName eq '${region}' and skuName eq 'Hot LRS' and priceType eq 'Consumption'`;
}

// Azure prices are quoted per "unitOfMeasure" such as "1M", "10K", "100",
// "1 GB/Month", "1 GB Second" or "1 GiB Hour". Return how many base units
// the quoted price covers (hours → seconds when perSecond is set).
export function azureUnitDivisor(unit = "", { perSecond = false } = {}) {
  const m = String(unit).trim().match(/^([\d.]+)\s*([KM])?\b/i);
  let n = m ? Number(m[1]) : 1;
  if (m && m[2]) n *= m[2].toUpperCase() === "K" ? 1e3 : 1e6;
  if (perSecond && /hour/i.test(unit)) n *= 3600;
  return n || 1;
}

// Generic Azure meter picker driven by catalog `pick` options.
export function pickAzureMeter(items, pick = {}) {
  let pool = items.filter((i) => i.type === "Consumption" && Number(i.retailPrice) > 0);
  if (pick.notMeterName) pool = pool.filter((i) => !new RegExp(pick.notMeterName, "i").test(i.meterName || ""));
  if (pick.productName) pool = pool.filter((i) => new RegExp(pick.productName, "i").test(i.productName || ""));
  if (pick.skuName) pool = pool.filter((i) => new RegExp(pick.skuName, "i").test(i.skuName || ""));
  if (pick.notProductName) pool = pool.filter((i) => !new RegExp(pick.notProductName, "i").test(i.productName || ""));
  let matches = [];
  for (const rx of pick.meterName || [".*"]) {
    matches = pool.filter((i) => new RegExp(rx, "i").test(i.meterName || ""));
    if (matches.length) break;
  }
  if (!matches.length) return null;
  if (pick.paidTier) {
    const paid = matches.filter((i) => Number(i.tierMinimumUnits || 0) > 0)
      .sort((a, b) => a.tierMinimumUnits - b.tierMinimumUnits);
    if (paid.length) matches = [paid[0]];
  } else {
    const first = matches.filter((i) => Number(i.tierMinimumUnits || 0) === 0);
    if (first.length) matches = first;
  }
  const best = matches.find((i) => i.isPrimaryMeterRegion) || matches[0];
  const price = Number(best.retailPrice) / azureUnitDivisor(best.unitOfMeasure, pick);
  return { price, matches: matches.length, detail: `${best.productName} · ${best.meterName} (${best.unitOfMeasure})` };
}

