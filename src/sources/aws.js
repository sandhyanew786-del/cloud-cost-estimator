// AWS prices from the public Price List Bulk files (no account or key needed).
//   https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/<Service>/current/<region>/index.json
// Files can be large (EC2 is hundreds of MB), so they are streamed and only the
// products we need are kept in memory.

import { Readable } from "node:stream";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { parser } = require("stream-json");
const { pick } = require("stream-json/filters/Pick");
const { streamObject } = require("stream-json/streamers/StreamObject");

const BASE = "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws";

export function awsOfferUrl(service, region) {
  return region ? `${BASE}/${service}/current/${region}/index.json` : `${BASE}/${service}/current/index.json`;
}

// spec = { productFamily?, attrs: [{ key, value } | { key, regex }], notAttrs?: [...] }
export function productMatches(product, spec) {
  if (spec.productFamily && product.productFamily !== spec.productFamily) return false;
  const a = product.attributes || {};
  const test = (f) => (f.regex ? new RegExp(f.regex.replace(/^\/|\/[a-z]*$/g, ""), /\/i$/.test(f.regex) ? "i" : "").test(a[f.key] ?? "") : a[f.key] === f.value);
  return (spec.attrs || []).every(test) && !(spec.notAttrs || []).some(test);
}

/**
 * Stream one offer file and resolve several specs against it.
 * specs: { id: spec } → { id: { price, unit, matches, detail } | { error } }
 */
export async function awsResolve(service, region, specs, { fetchImpl = fetch } = {}) {
  const res = await fetchImpl(awsOfferUrl(service, region));
  if (!res.ok) throw new Error(`AWS price file ${service} returned HTTP ${res.status}`);
  const body = res.body && typeof res.body.getReader === "function" ? Readable.fromWeb(res.body) : Readable.from([await res.text()]);

  const wanted = new Map();   // sku → [spec ids]
  const products = new Map(); // sku → product
  const terms = new Map();    // sku → onDemand terms
  await new Promise((resolve, reject) => {
    body.on("error", reject)
      .pipe(parser()).on("error", reject)
      .pipe(pick({ filter: /^(products|terms\.OnDemand)$/ })).on("error", reject)
      .pipe(streamObject()).on("error", reject)
      .on("data", ({ key, value }) => {
        if (value && value.sku !== undefined) {           // a product
          const ids = Object.entries(specs).filter(([, s]) => productMatches(value, s)).map(([id]) => id);
          if (ids.length) { wanted.set(key, ids); products.set(key, value); }
        } else if (wanted.has(key)) {                      // its on-demand terms
          terms.set(key, value);
        }
      })
      .on("end", resolve);
  });

  const out = {};
  for (const id of Object.keys(specs)) {
    const skus = [...wanted.entries()].filter(([, ids]) => ids.includes(id)).map(([sku]) => sku);
    const dims = skus.flatMap((sku) => Object.values(terms.get(sku) || {})
      .flatMap((t) => Object.values(t.priceDimensions || {}))
      .map((d) => ({ sku, usd: Number(d.pricePerUnit?.USD), unit: d.unit, begin: Number(d.beginRange || 0), desc: d.description })))
      .filter((d) => Number.isFinite(d.usd));
    // Prefer the first PAID tier (tiers starting at 0 with price 0 are free allowances).
    const paid = dims.filter((d) => d.usd > 0).sort((a, b) => a.begin - b.begin);
    if (!paid.length) { out[id] = { error: skus.length ? "Matched products have no paid on-demand price" : "No matching product in AWS price file" }; continue; }
    const firstBegin = paid[0].begin;
    const sameTier = paid.filter((d) => d.begin === firstBegin);
    const best = sameTier[0];
    const distinct = new Set(sameTier.map((d) => d.usd)).size;
    out[id] = { price: best.usd, unit: best.unit, detail: best.desc, ...(distinct > 1 ? { matches: distinct } : {}) };
  }
  return out;
}
