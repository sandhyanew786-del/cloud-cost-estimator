// VM model: what gets priced. Edit to add instance sizes or change regions.
// Every compute tier maps to a comparable instance on each cloud.

export const REGIONS = {
  aws:   { code: "ap-south-1",   label: "Asia Pacific (Mumbai)" },
  azure: { code: "centralindia", label: "Central India (Pune)" },
  gcp:   { code: "asia-south1",  label: "Mumbai" },
};

// gcp: Google prices VMs per vCPU-hour + per GiB-hour of RAM for each machine
// family, so an instance price = billed vCPUs × core price + RAM × RAM price.
// (e2-medium is a shared-core type billed as 1 vCPU.)
export const COMPUTE_TIERS = [
  { id: "burst-2-4", label: "Burstable · 2 vCPU / 4 GB", vcpu: 2, ramGb: 4,
    aws: "t3.medium", azure: "Standard_B2s", gcp: { name: "e2-medium", family: "E2", vcpu: 1, ramGb: 4 } },
  { id: "gp-2-8", label: "General purpose · 2 vCPU / 8 GB", vcpu: 2, ramGb: 8,
    aws: "m6i.large", azure: "Standard_D2s_v5", gcp: { name: "n2-standard-2", family: "N2", vcpu: 2, ramGb: 8 } },
  { id: "gp-4-16", label: "General purpose · 4 vCPU / 16 GB", vcpu: 4, ramGb: 16,
    aws: "m6i.xlarge", azure: "Standard_D4s_v5", gcp: { name: "n2-standard-4", family: "N2", vcpu: 4, ramGb: 16 } },
  { id: "gp-8-32", label: "General purpose · 8 vCPU / 32 GB", vcpu: 8, ramGb: 32,
    aws: "m6i.2xlarge", azure: "Standard_D8s_v5", gcp: { name: "n2-standard-8", family: "N2", vcpu: 8, ramGb: 32 } },
];

export const STORAGE = {
  id: "object-std",
  label: "Object storage · standard tier",
  aws: "S3 Standard",
  azure: "Blob Hot LRS",
  gcp: "Cloud Storage Standard",
};

export const AZURE_FX_PROBE_SKU = "Standard_D2s_v5";

// Currencies the Azure Retail Prices API publishes. Exchange rates are worked out by
// comparing the same VM's price in USD and in each currency (no key, no paid feed).
export const CURRENCIES = ["INR", "EUR", "GBP", "AUD", "CAD", "JPY", "CHF", "CNY", "DKK", "NOK", "SEK", "NZD", "KRW", "BRL", "TWD", "RUB"];

// ---- live lookup specs for the VM model ----
export const awsEc2Spec = (instanceType) => ({
  productFamily: "Compute Instance",
  attrs: [
    { key: "instanceType", value: instanceType },
    { key: "tenancy", value: "Shared" },
    { key: "operatingSystem", value: "Linux" },
    { key: "preInstalledSw", value: "NA" },
    { key: "licenseModel", value: "No License required" },
    { key: "capacitystatus", value: "Used" },
  ],
});
export const AWS_S3_STANDARD = {
  productFamily: "Storage",
  attrs: [{ key: "volumeType", value: "Standard" }, { key: "storageClass", value: "General Purpose" }],
};
export const gcpCoreSpec = (family, region) => ({
  service: "Compute Engine", region, usageType: "OnDemand",
  description: `/^${family} Instance Core running in/`, notDescription: "/Custom|Sole Tenancy|Spot|Preemptible|Commit/i",
});
export const gcpRamSpec = (family, region) => ({
  service: "Compute Engine", region, usageType: "OnDemand",
  description: `/^${family} Instance Ram running in/`, notDescription: "/Custom|Sole Tenancy|Spot|Preemptible|Commit|Extended/i",
});
export const gcsStandardSpec = (region) => ({
  service: "Cloud Storage", region, usageType: "OnDemand",
  description: "/^Standard Storage/", notDescription: "/Dual-region|Multi-region|Early Delete/i",
});
