// Fake AWS / Azure / Google responses for offline tests and previews.
// Every number here is a SAMPLE value, not a real price.

/* ------------------------------ AWS bulk files ------------------------------ */
let n = 0;
const prod = (productFamily, attributes) => ({ sku: `SKU${++n}`, productFamily, attributes });
const tiers = (unit, list) => Object.fromEntries(list.map(([begin, usd], i) => [`R${i}`,
  { unit, beginRange: String(begin), endRange: "Inf", pricePerUnit: { USD: String(usd) }, description: `${unit} from ${begin}` }]));
function offer(rows) {
  const products = {}, OnDemand = {};
  for (const [p, unit, list] of rows) {
    products[p.sku] = p;
    OnDemand[p.sku] = { [`${p.sku}.T`]: { offerTermCode: "T", sku: p.sku, priceDimensions: tiers(unit, list) } };
  }
  return { formatVersion: "v1.0", products, terms: { OnDemand, Reserved: {} } };
}
const ec2 = (type, os = "Linux") => prod("Compute Instance", {
  instanceType: type, tenancy: "Shared", operatingSystem: os, preInstalledSw: "NA", licenseModel: "No License required", capacitystatus: "Used" });

export const AWS_FILES = {
  "AmazonEC2/ap-south-1": offer([
    [ec2("t3.medium"), "Hrs", [[0, 0.0448]]], [ec2("m6i.large"), "Hrs", [[0, 0.101]]],
    [ec2("m6i.xlarge"), "Hrs", [[0, 0.202]]], [ec2("m6i.2xlarge"), "Hrs", [[0, 0.404]]],
    [ec2("m6i.large", "Windows"), "Hrs", [[0, 0.193]]],
  ]),
  "AmazonS3/ap-south-1": offer([
    [prod("Storage", { volumeType: "Standard", storageClass: "General Purpose" }), "GB-Mo", [[0, 0.025], [51200, 0.024]]],
    [prod("Storage", { volumeType: "Standard - Infrequent Access", storageClass: "Infrequent Access" }), "GB-Mo", [[0, 0.019]]],
  ]),
  "AmazonCloudFront": offer([
    [prod("Data Transfer", { fromLocation: "India", transferType: "CloudFront Outbound" }), "GB", [[0, 0.109], [10240, 0.085]]],
    [prod("Data Transfer", { fromLocation: "United States", transferType: "CloudFront Outbound" }), "GB", [[0, 0.085]]],
    [prod("Request", { usagetype: "IN-Requests-Tier2-HTTPS" }), "Requests", [[0, 0.0000012]]],
  ]),
  "AmazonApiGateway/ap-south-1": offer([
    [prod("API Calls", { usagetype: "APS3-ApiGatewayHttpRequest" }), "Requests", [[0, 0.0000011], [300e6, 0.000001]]],
    [prod("API Calls", { usagetype: "APS3-ApiGatewayRequest" }), "Requests", [[0, 0.0000035]]],
  ]),
  "AWSLambda/ap-south-1": offer([
    [prod("Serverless", { group: "AWS-Lambda-Requests" }), "Requests", [[0, 0.0000002]]],
    [prod("Serverless", { group: "AWS-Lambda-Duration" }), "Lambda-GB-Second", [[0, 0.0000166667], [6e9, 0.000015]]],
    [prod("Serverless", { group: "AWS-Lambda-Duration-ARM" }), "Lambda-GB-Second", [[0, 0.0000133334]]],
  ]),
  "AmazonDynamoDB/ap-south-1": offer([
    [prod("Amazon DynamoDB PayPerRequest Throughput", { usagetype: "APS3-ReadRequestUnits" }), "ReadRequestUnits", [[0, 0.000000285]]],
    [prod("Amazon DynamoDB PayPerRequest Throughput", { usagetype: "APS3-IA-ReadRequestUnits" }), "ReadRequestUnits", [[0, 0.000000356]]],
    [prod("Amazon DynamoDB PayPerRequest Throughput", { usagetype: "APS3-WriteRequestUnits" }), "WriteRequestUnits", [[0, 0.00000142]]],
    [prod("Database Storage", { usagetype: "APS3-TimedStorage-ByteHrs" }), "GB-Mo", [[0, 0], [25, 0.285]]],
  ]),
  "AmazonECS/ap-south-1": offer([
    [prod("Compute", { usagetype: "APS3-Fargate-vCPU-Hours:perCPU" }), "hours", [[0, 0.04256]]],
    [prod("Compute", { usagetype: "APS3-Fargate-ARM-vCPU-Hours:perCPU" }), "hours", [[0, 0.03405]]],
    [prod("Compute", { usagetype: "APS3-Fargate-GB-Hours" }), "hours", [[0, 0.00467]]],
    [prod("Compute", { usagetype: "APS3-Fargate-Windows-GB-Hours" }), "hours", [[0, 0.00511]]],
  ]),
  "AmazonRDS/ap-south-1": offer([
    [prod("Database Instance", { instanceType: "db.t4g.small", databaseEngine: "PostgreSQL", deploymentOption: "Single-AZ" }), "Hrs", [[0, 0.051]]],
    [prod("Database Instance", { instanceType: "db.t4g.small", databaseEngine: "PostgreSQL", deploymentOption: "Multi-AZ" }), "Hrs", [[0, 0.102]]],
    [prod("Database Instance", { instanceType: "db.t4g.small", databaseEngine: "MySQL", deploymentOption: "Single-AZ" }), "Hrs", [[0, 0.048]]],
    [prod("Database Storage", { volumeType: "General Purpose-GP3", databaseEngine: "PostgreSQL", deploymentOption: "Single-AZ" }), "GB-Mo", [[0, 0.131]]],
    [prod("Database Storage", { volumeType: "General Purpose", databaseEngine: "PostgreSQL", deploymentOption: "Single-AZ" }), "GB-Mo", [[0, 0.131]]],
  ]),
  "AmazonCloudWatch/ap-south-1": offer([
    [prod("Data Payload", { usagetype: "APS3-DataProcessing-Bytes" }), "GB", [[0, 0.67]]],
    [prod("Data Payload", { usagetype: "APS3-DataProcessingIA-Bytes" }), "GB", [[0, 0.34]]],
  ]),
  "AWSQueueService/ap-south-1": offer([
    [prod("API Request", { queueType: "Standard" }), "Requests", [[0, 0.0000004], [100e9, 0.0000003]]],
    [prod("API Request", { queueType: "FIFO (first-in, first-out)" }), "Requests", [[0, 0.0000005]]],
  ]),
};

/* ------------------------------ Google catalog ------------------------------ */
const money = (usd) => ({ units: String(Math.floor(usd)), nanos: Math.round((usd % 1) * 1e9) });
const sku = (description, unit, rates, { region = "asia-south1", usageType = "OnDemand" } = {}) => ({
  description, serviceRegions: [region], category: { usageType },
  pricingInfo: [{ pricingExpression: { usageUnit: unit, tieredRates: rates.map(([s, p]) => ({ startUsageAmount: s, unitPrice: money(p) })) } }],
});
export const GCP_SERVICES = [
  { name: "services/CE", displayName: "Compute Engine" },
  { name: "services/GCS", displayName: "Cloud Storage" },
  { name: "services/RUN", displayName: "Cloud Run" },
  { name: "services/FS", displayName: "Cloud Firestore" },
  { name: "services/SQL", displayName: "Cloud SQL" },
  { name: "services/LOG", displayName: "Cloud Logging" },
  { name: "services/PS", displayName: "Cloud Pub/Sub" },
];
export const GCP_SKUS = {
  "services/CE": [
    sku("N2 Custom Instance Core running in Mumbai", "h", [[0, 0.04]]),
    sku("N2 Instance Core running in Mumbai", "h", [[0, 0.0379]]),
    sku("N2 Instance Ram running in Mumbai", "GiBy.h", [[0, 0.0051]]),
    sku("Spot Preemptible N2 Instance Core running in Mumbai", "h", [[0, 0.01]], { usageType: "Preemptible" }),
    sku("E2 Instance Core running in Mumbai", "h", [[0, 0.0261]]),
    sku("E2 Instance Ram running in Mumbai", "GiBy.h", [[0, 0.0035]]),
    sku("N2 Instance Core running in Americas", "h", [[0, 0.0316]], { region: "us-central1" }),
  ],
  "services/GCS": [
    sku("Dual-region Standard Storage India", "GiBy.mo", [[0, 0.044]]),
    sku("Standard Storage Mumbai", "GiBy.mo", [[0, 0.023]]),
    sku("Nearline Storage Mumbai", "GiBy.mo", [[0, 0.016]]),
    sku("Nearline Storage Early Delete Mumbai", "GiBy.mo", [[0, 0.016]]),
  ],
  "services/SQL": [
    sku("Cloud SQL for PostgreSQL: Zonal - vCPU in Mumbai", "h", [[0, 0.0413]]),
    sku("Cloud SQL for PostgreSQL: Regional - vCPU in Mumbai", "h", [[0, 0.0826]]),
    sku("Cloud SQL for PostgreSQL: Zonal - RAM in Mumbai", "GiBy.h", [[0, 0.007]]),
    sku("Cloud SQL for PostgreSQL: Zonal - Standard storage in Mumbai", "GiBy.mo", [[0, 0.204]]),
    sku("Cloud SQL for PostgreSQL: Zonal - vCPU in Americas", "h", [[0, 0.0413]], { region: "us-central1" }),
    sku("Commitment v1: Cloud SQL database vCPU in Mumbai for 1 Year", "h", [[0, 0.03]]),
  ],
  "services/LOG": [
    sku("Log Storage cost", "GiBy", [[0, 0], [50, 0.5]], { region: "global" }),
  ],
  "services/PS": [
    sku("Message Delivery Basic", "TiBy", [[0, 0], [0.009765625, 40]], { region: "global" }),
  ],
  "services/RUN": [
    sku("Services CPU (Instance-based billing) in asia-south1", "s", [[0, 0.000018]]),
    sku("Services Memory (Instance-based billing) in asia-south1", "GiBy.s", [[0, 0.000002]]),
    sku("Services Min Instance CPU (Instance-based billing)", "s", [[0, 0.000003]]),
    sku("Services CPU (Request-based billing)", "s", [[0, 0], [180000, 0.000024]], { region: "us-central1" }),
    sku("Services CPU Tier 2 (Request-based billing)", "s", [[0, 0], [180000, 0.0000336]], { region: "asia-south1" }),
    sku("Services Min Instance CPU Tier 2 (Request-based billing)", "s", [[0, 0.0000035]], { region: "asia-south1" }),
    sku("Services Memory (Request-based billing)", "GiBy.s", [[0, 0], [360000, 0.0000025]], { region: "us-central1" }),
    sku("Services Memory Tier 2 (Request-based billing)", "GiBy.s", [[0, 0], [360000, 0.0000035]], { region: "asia-south1" }),
    sku("Requests", "count", [[0, 0], [2000000, 0.0000004]], { region: "global" }),
  ],
  "services/FS": [
    sku("Cloud Firestore Read Ops Finland", "count", [[0, 0], [50000, 0.00000033]], { region: "global" }),
    sku("Cloud Firestore Entity Writes Europe 3 (with free tier)", "count", [[0, 0], [20000, 0.0000018]], { region: "global" }),
    sku("Cloud Firestore Read Ops Mumbai", "count", [[0, 0], [50000, 0.0000003]], { region: "asia-south1" }),
    sku("Cloud Firestore Write Ops Mumbai", "count", [[0, 0], [20000, 0.0000009]], { region: "asia-south1" }),
    sku("Cloud Firestore Storage Sao Paulo", "GiBy.mo", [[0, 0], [1, 0.27]], { region: "global" }),
    sku("Cloud Firestore Stored Data Mumbai", "GiBy.mo", [[0, 0], [1, 0.18]], { region: "global" }),
  ],
};

/* ------------------------------ Azure ------------------------------ */
const AZ_VM = { Standard_B2s: 0.0496, Standard_D2s_v5: 0.096, Standard_D4s_v5: 0.192, Standard_D8s_v5: 0.384 };
function azureItems(u, k) {
  const items = [];
  if (u.includes("'Virtual Machines'")) {
    const s = u.match(/armSkuName eq '([^']+)'/)[1], p = AZ_VM[s];
    items.push(
      { type: "Consumption", unitOfMeasure: "1 Hour", productName: "Virtual Machines Dsv5 Series", skuName: s, retailPrice: p * k, isPrimaryMeterRegion: true },
      { type: "Consumption", unitOfMeasure: "1 Hour", productName: "Virtual Machines Dsv5 Series Windows", skuName: s, retailPrice: p * 2 * k },
      { type: "Consumption", unitOfMeasure: "1 Hour", productName: "Virtual Machines Dsv5 Series", skuName: `${s} Spot`, retailPrice: p / 5 * k });
  } else if (u.includes("'Storage'") && u.includes("Cool LRS")) {
    items.push({ type: "Consumption", meterName: "Cool LRS Data Stored", unitOfMeasure: "1 GB/Month", tierMinimumUnits: 0, productName: "General Block Blob v2", skuName: "Cool LRS", retailPrice: 0.0109 });
  } else if (u.includes("'Storage'")) {
    items.push({ type: "Consumption", meterName: "Hot LRS Data Stored", unitOfMeasure: "1 GB/Month", tierMinimumUnits: 0, productName: "General Block Blob v2", retailPrice: 0.0196 });
  } else if (u.includes("'Functions'")) {
    items.push(
      { type: "Consumption", productName: "Functions Flex Consumption", meterName: "On Demand Execution Time", unitOfMeasure: "1 GB Second", tierMinimumUnits: 0, retailPrice: 0.000026 },
      { type: "Consumption", productName: "Functions Flex Consumption", meterName: "On Demand Total Executions", unitOfMeasure: "10", tierMinimumUnits: 0, retailPrice: 0.000004 },
      { type: "Consumption", productName: "Functions", meterName: "Standard Execution Time", unitOfMeasure: "1 GB Second", tierMinimumUnits: 0, retailPrice: 0.000016 });
  } else if (u.includes("'Azure Cosmos DB'")) {
    items.push(
      { type: "Consumption", productName: "Azure Cosmos DB serverless", skuName: "RUs", meterName: "1M RUs", unitOfMeasure: "1M", tierMinimumUnits: 0, retailPrice: 0.25 },
      { type: "Consumption", productName: "Azure Cosmos DB", meterName: "Data Stored", unitOfMeasure: "1 GB/Month", tierMinimumUnits: 0, retailPrice: 0.25 },
      { type: "Consumption", productName: "Azure Cosmos DB - Analytical Storage", meterName: "Analytical Data Stored", unitOfMeasure: "1 GB/Month", tierMinimumUnits: 0, retailPrice: 0.03 });
  } else if (u.includes("'Bandwidth'")) {
    items.push(
      { type: "Consumption", productName: "Rtn Preference: MGN", meterName: "Standard Data Transfer Out", unitOfMeasure: "1 GB", tierMinimumUnits: 0, retailPrice: 0 },
      { type: "Consumption", productName: "Rtn Preference: MGN", meterName: "Standard Data Transfer Out", unitOfMeasure: "1 GB", tierMinimumUnits: 100, retailPrice: 0.12 },
      { type: "Consumption", productName: "Rtn Preference: MGN", meterName: "Standard Data Transfer Out", unitOfMeasure: "1 GB", tierMinimumUnits: 10240, retailPrice: 0.085 });
  }
  else if (u.includes("'Microsoft Entra'")) {
    items.push(
      { type: "Consumption", productName: "Microsoft Entra External ID", meterName: "Core Monthly Active Users", unitOfMeasure: "1/Month", tierMinimumUnits: 0, retailPrice: 0 },
      { type: "Consumption", productName: "Microsoft Entra External ID", meterName: "Core Monthly Active Users", unitOfMeasure: "1/Month", tierMinimumUnits: 50000, retailPrice: 0.01625 },
      { type: "Consumption", productName: "Microsoft Entra External ID", meterName: "Basic Monthly Active Users", unitOfMeasure: "1/Month", tierMinimumUnits: 50000, retailPrice: 0.03 });
  } else if (u.includes("'Azure Container Apps'")) {
    items.push(
      { type: "Consumption", productName: "Azure Container Apps", meterName: "Standard vCPU Active Usage", unitOfMeasure: "1 Hour", tierMinimumUnits: 0, retailPrice: 0.0864 },
      { type: "Consumption", productName: "Azure Container Apps", meterName: "Standard vCPU Idle Usage", unitOfMeasure: "1 Hour", tierMinimumUnits: 0, retailPrice: 0.0108 },
      { type: "Consumption", productName: "Azure Container Apps", meterName: "Standard Memory Active Usage", unitOfMeasure: "1 GiB Hour", tierMinimumUnits: 0, retailPrice: 0.0108 },
      { type: "Consumption", productName: "Azure Container Apps", meterName: "Standard Requests", unitOfMeasure: "1M", tierMinimumUnits: 0, retailPrice: 0.40 },
      { type: "Consumption", productName: "Azure Container Apps", meterName: "Dedicated vCPU Usage", unitOfMeasure: "1 Hour", tierMinimumUnits: 0, retailPrice: 0.09 });
  } else if (u.includes("'Azure Database for PostgreSQL'")) {
    items.push(
      { type: "Consumption", productName: "Azure Database for PostgreSQL Flexible Server Burstable BS Series Compute", meterName: "B1MS", unitOfMeasure: "1 Hour", tierMinimumUnits: 0, retailPrice: 0.0207 },
      { type: "Consumption", productName: "Azure Database for PostgreSQL Flexible Server Burstable BS Series Compute", meterName: "B2S", unitOfMeasure: "1 Hour", tierMinimumUnits: 0, retailPrice: 0.0828 },
      { type: "Consumption", productName: "Azure Database for PostgreSQL Flex Server Storage", meterName: "Storage Data Stored", unitOfMeasure: "1 GB/Month", tierMinimumUnits: 0, retailPrice: 0.13 },
      { type: "Consumption", productName: "Azure Database for PostgreSQL Flexible Server Backup Storage", meterName: "Backup Storage LRS Data Stored", unitOfMeasure: "1 GB/Month", tierMinimumUnits: 0, retailPrice: 0.1 });
  } else if (u.includes("'Log Analytics'")) {
    items.push(
      { type: "Consumption", productName: "Log Analytics", meterName: "Analytics Logs Data Ingestion", unitOfMeasure: "1 GB", tierMinimumUnits: 0, retailPrice: 2.99 },
      { type: "Consumption", productName: "Log Analytics", meterName: "Basic Logs Data Ingestion", unitOfMeasure: "1 GB", tierMinimumUnits: 0, retailPrice: 0.6 },
      { type: "Consumption", productName: "Log Analytics", meterName: "100 GB Commitment Tier Capacity Reservation", unitOfMeasure: "1/Day", tierMinimumUnits: 0, retailPrice: 196 });
  } else if (u.includes("'Service Bus'")) {
    items.push(
      { type: "Consumption", productName: "Service Bus", skuName: "Basic", meterName: "Basic Messaging Operations", unitOfMeasure: "1M", tierMinimumUnits: 0, retailPrice: 0.05 },
      { type: "Consumption", productName: "Service Bus", skuName: "Standard", meterName: "Standard Messaging Operations", unitOfMeasure: "1M", tierMinimumUnits: 13, retailPrice: 0.8 });
  }
  return items;
}

/* ------------------------------ fetch ------------------------------ */
export function mockFetch({ fail = [], fx = 86.5, gcpKey = "test-gcp" } = {}) {
  return async (url) => {
    const u = decodeURIComponent(String(url));
    const failing = fail.find((f) => u.includes(f));
    if (failing) return new Response("unavailable", { status: 503 });
    if (u.startsWith("https://prices.azure.com")) {
      const cur = (u.match(/currencyCode='([A-Z]{3})'/) || [])[1] || "USD";
      const rates = { USD: 1, INR: fx, EUR: 0.92, GBP: 0.79, JPY: 150 };
      return Response.json({ Items: rates[cur] == null ? [] : azureItems(u, rates[cur]) });
    }
    if (u.startsWith("https://pricing.us-east-1.amazonaws.com")) {
      const m = u.match(/aws\/([^/]+)\/current\/(?:([^/]+)\/)?index\.json/);
      const key = m[2] ? `${m[1]}/${m[2]}` : m[1];
      const file = AWS_FILES[key];
      if (!file) return new Response("not found", { status: 404 });
      // stream it in small chunks, like a real large download
      const text = JSON.stringify(file, null, 1);
      const chunks = text.match(/[\s\S]{1,97}/g);
      return new Response(new ReadableStream({ start(c) { for (const ch of chunks) c.enqueue(new TextEncoder().encode(ch)); c.close(); } }));
    }
    if (u.startsWith("https://cloudbilling.googleapis.com")) {
      if (!u.includes(`key=${gcpKey}`)) return Response.json({ error: { message: "API key not valid." } }, { status: 400 });
      if (/\/v1\/services\?/.test(u)) return Response.json({ services: GCP_SERVICES });
      const svc = u.match(/\/v1\/(services\/[^/]+)\/skus/)[1];
      // paginate: 3 SKUs per page to exercise nextPageToken
      const all = GCP_SKUS[svc] || [];
      const start = Number((u.match(/pageToken=(\d+)/) || [])[1] || 0);
      const page = all.slice(start, start + 3);
      return Response.json({ skus: page, ...(start + 3 < all.length ? { nextPageToken: String(start + 3) } : {}) });
    }
    throw new Error("unexpected URL " + u);
  };
}
