// Serverless cost engine: workload + snapshot (+ user overrides) → costs.
import { METERS, COMPONENTS, derive, chosenOption, isActive } from "./catalog.js";

export const PROVIDERS = ["aws", "azure", "gcp"];

/**
 * Resolve the unit price for a meter. Order: user override → live/cached → reference.
 * Returns { price, source: "override"|"live"|"cached"|"reference"|"missing", note }
 */
export function resolvePrice(meter, snapshot, overrides = {}, workload = {}) {
  const o = overrides[meter.id];
  if (o != null && o !== "" && Number.isFinite(Number(o))) return { price: Number(o), source: "override" };
  if (meter.live?.source === "vm-compute") {
    // The "virtual server" backend reuses the VM tab's hourly price for the chosen size.
    const tier = snapshot?.compute?.find((c) => c.id === (workload.serverSize || "burst-2-4"));
    const c = tier?.providers?.[meter.provider];
    if (c?.ok && c.price != null) return { price: c.price, source: c.stale ? "cached" : "live", detail: `${c.sku} · ${tier.label}`, asOf: c.asOf };
    return { price: null, source: "missing", error: c?.error || "No server price yet" };
  }
  const s = snapshot?.meters?.[meter.id];
  if (s?.ok && s.price != null) return { price: s.price, source: s.stale ? "cached" : "live", detail: s.detail, asOf: s.asOf };
  if (meter.ref) return { price: meter.ref.price, source: "reference", note: meter.ref.note, error: s?.error };
  return { price: null, source: "missing", error: s?.error };
}

// Only the price lines for the services picked in the service picker.
export function activeMeters(workload) {
  return METERS.filter((m) => isActive(m.component, workload) && (!m.option || m.option === chosenOption(m.component, workload).id));
}

export function meterLines(workload, snapshot, { applyFree = true, overrides = {} } = {}) {
  const d = derive(workload);
  return activeMeters(workload).map((m) => {
    const qty = Math.max(0, m.usage(workload, d) || 0);
    const free = applyFree ? m.free(workload, d) : 0;
    const billable = Math.max(0, qty - free);
    const pr = resolvePrice(m, snapshot, overrides, workload);
    // A meter with nothing billable costs 0 even if its price is unknown.
    const cost = billable === 0 ? 0 : pr.price == null ? null : billable * pr.price;
    return { meter: m, qty, free, billable, ...pr, cost };
  });
}

export function serverlessTotals(workload, snapshot, opts = {}) {
  const lines = meterLines(workload, snapshot, opts);
  const byProvider = {};
  for (const p of PROVIDERS) {
    const comp = Object.fromEntries(COMPONENTS.map((c) => [c.id, 0]));
    let total = 0, incomplete = false, usesReference = false;
    const missing = {};
    for (const l of lines.filter((l) => l.meter.provider === p)) {
      if (l.cost == null) { incomplete = true; missing[l.meter.component] = true; continue; }
      comp[l.meter.component] += l.cost;
      total += l.cost;
      if (l.source === "reference" && l.billable > 0) usesReference = true;
    }
    byProvider[p] = { total, byComponent: comp, missing, incomplete, usesReference };
  }
  const complete = PROVIDERS.filter((p) => !byProvider[p].incomplete);
  const cheapest = complete.length ? complete.reduce((a, b) => (byProvider[a].total <= byProvider[b].total ? a : b)) : null;
  return { lines, byProvider, cheapest, derived: derive(workload) };
}
