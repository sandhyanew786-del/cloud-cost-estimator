// Pure cost maths, shared by the page and the tests.

export const PROVIDERS = ["aws", "azure", "gcp"];
export const HOURS_PER_MONTH = 730;

export function findResource(snapshot, id) {
  if (snapshot.storage?.id === id) return { kind: "storage", ...snapshot.storage };
  const c = snapshot.compute?.find((x) => x.id === id);
  return c ? { kind: "compute", ...c } : null;
}

// One line item → { aws: {cost, sku, missing}, azure: ..., gcp: ... } in USD/month.
export function lineCost(snapshot, line) {
  const res = findResource(snapshot, line.resourceId);
  const out = {};
  for (const p of PROVIDERS) {
    const pr = res?.providers?.[p];
    if (!res || !pr || pr.price == null) { out[p] = { cost: null, sku: pr?.sku, missing: true }; continue; }
    const qty = Math.max(0, Number(line.qty) || 0);
    const amount = Math.max(0, Number(line.amount) || 0); // hours/month or GB
    out[p] = { cost: pr.price * qty * amount, sku: pr.sku, stale: !!pr.stale, missing: false };
  }
  return out;
}

export function totals(snapshot, lines) {
  const t = {};
  for (const p of PROVIDERS) t[p] = { cost: 0, incomplete: false };
  for (const line of lines) {
    const lc = lineCost(snapshot, line);
    for (const p of PROVIDERS) {
      if (lc[p].missing) t[p].incomplete = true;
      else t[p].cost += lc[p].cost;
    }
  }
  const complete = PROVIDERS.filter((p) => !t[p].incomplete);
  const cheapest = complete.length && lines.length
    ? complete.reduce((a, b) => (t[a].cost <= t[b].cost ? a : b))
    : null;
  return { byProvider: t, cheapest };
}
