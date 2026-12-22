// Serverless meter catalog: one entry per billable meter, per provider.
// Shared by the refresh script (which reads `live` to fetch prices) and the page
// (which reads `usage`, `free` and `ref` to compute costs).
//
// Units: every price is per ONE base unit (one request, one GB-second,
// one GB-month, one read, one MAU…). Live fetchers convert to that.
//
// `ref` = documented fallback price, used only if the live lookup fails and
// no cached price exists. Shown in the app as "Reference — verify".
// `free` = monthly always-free allowance in base units (toggle in the app).

export const COMPONENTS = [
  { id: "frontend", label: "Frontend + CDN", plain: "Website delivery",
    what: "Stores your website's pages, images and scripts, and delivers them quickly to users' browsers from servers near them.",
    pays: "data sent to users and the number of file requests" },
  { id: "api", label: "API / backend", plain: "Backend code",
    what: "Runs your app's code when a user does something, like saving, searching or paying.",
    pays: "each request and each second of running time (by memory size)" },
  { id: "database", label: "Database", plain: "Database",
    what: "Stores your app's records, such as users, orders or messages, and answers questions about them.",
    pays: "each read, each write and each GB stored" },
  { id: "storage", label: "File storage", plain: "File storage",
    what: "Keeps uploaded files like photos, PDFs and backups, ready to download at any time.",
    pays: "each GB stored per month" },
  { id: "auth", label: "Authentication", plain: "Login and sign-up",
    what: "Handles user accounts, passwords and sign-in so you don't have to build it yourself.",
    pays: "each monthly active user, after a large free allowance" },
  { id: "monitoring", label: "Monitoring and logs", plain: "Monitoring and logs", optional: true,
    what: "Collects your app's logs and error messages so the team can see what happened and fix problems.",
    pays: "each GB of logs collected" },
  { id: "queue", label: "Message queue", plain: "Message queue", optional: true,
    what: "Passes jobs between parts of your app, so slow work like emails or reports happens in the background.",
    pays: "messages sent and received" },
];

// Words people meet on the page, explained in one line each.
export const GLOSSARY = [
  { term: "More per month than …", text: "On a card: how much more that cloud costs per month than the cheapest one, for the same workload." },
  { term: "Serverless", text: "You never manage a server; the cloud runs your code or data only when needed and bills per use." },
  { term: "Free allowance", text: "Usage each provider gives away every month, such as 1 million Lambda requests." },
  { term: "Region", text: "The data centre location prices are taken from. Pick it with the Regions button at the top; each cloud uses its own nearest region." },
  { term: "Request", text: "One call from the app to the backend, such as loading a page of results." },
  { term: "Read / write", text: "Fetching one record from the database, or saving one." },
  { term: "GB-month", text: "Storing 1 GB for a whole month." },
  { term: "MAU", text: "Monthly active user: someone who signs in at least once that month." },
];

// The service picker: for each part of the app, the types of service a user can
// choose. A choice applies to all three clouds, so the comparison stays like for like.
// `services` = the product used on each cloud; `notes` = one plain line on each.
export const OPTIONS = {
  frontend: [
    { id: "cdn", label: "Static hosting + CDN",
      services: { aws: "S3 + CloudFront", azure: "Static Web Apps", gcp: "Firebase Hosting" },
      notes: {
        aws: "S3 stores the website files; CloudFront is the delivery network that sends them fast worldwide.",
        azure: "Hosts the website and delivers it worldwide. The Free plan is used by default.",
        gcp: "Firebase hosts the website and delivers it through Google's network." } },
  ],
  api: [
    { id: "functions", label: "Serverless functions", pays: "each request and each second of running time (by memory size)",
      services: { aws: "API Gateway (HTTP) + Lambda", azure: "Functions (Flex Consumption)", gcp: "Cloud Run (request-based)" },
      notes: {
        aws: "API Gateway receives requests from the app; Lambda runs your code. HTTP is the simpler, cheaper gateway type.",
        azure: "Azure Functions runs your code. Flex Consumption is Azure's current pay-per-use plan.",
        gcp: "Cloud Run runs your code. Request-based means you pay only while a request is being handled." } },
    { id: "containers", label: "Containers, always on", pays: "every second the containers run, by vCPU and memory, busy or idle",
      services: { aws: "ECS on Fargate", azure: "Container Apps", gcp: "Cloud Run (instance-based)" },
      notes: {
        aws: "Runs your app as containers on AWS-managed machines, billed per vCPU-hour and GB-hour while running.",
        azure: "Serverless containers billed per second of vCPU and memory, with a monthly free grant.",
        gcp: "Cloud Run with CPU always allocated: you pay for every second an instance is running." } },
    { id: "server", label: "Virtual server, always on", pays: "every hour the servers run, busy or idle",
      services: { aws: "EC2 (Linux)", azure: "Virtual Machines (Linux)", gcp: "Compute Engine" },
      notes: {
        aws: "A rented Linux server, billed per hour whether busy or idle.",
        azure: "A rented Linux server, billed per hour whether busy or idle.",
        gcp: "A rented Linux server, billed per hour whether busy or idle." } },
  ],
  database: [
    { id: "nosql", label: "NoSQL, serverless", pays: "each read, each write and each GB stored",
      services: { aws: "DynamoDB on-demand", azure: "Cosmos DB serverless", gcp: "Firestore (Standard)" },
      notes: {
        aws: "On-demand: no capacity to buy up front, you pay per read and write.",
        azure: "Serverless mode: no capacity to buy, you pay per request unit (RU) used.",
        gcp: "Firestore's regular edition; you pay per document read, write and GB stored." } },
    { id: "sql", label: "SQL (PostgreSQL), small server", pays: "every hour the database server runs, plus each GB of storage",
      services: { aws: "RDS for PostgreSQL (db.t4g.small)", azure: "Database for PostgreSQL (B1ms)", gcp: "Cloud SQL for PostgreSQL (1 vCPU, 2 GB)" },
      notes: {
        aws: "Managed PostgreSQL on a small 2 vCPU / 2 GB server, single zone, billed per hour plus storage (minimum 20 GB).",
        azure: "Flexible Server, Burstable B1ms (1 vCPU / 2 GB), billed per hour plus storage (minimum 32 GB).",
        gcp: "Cloud SQL with 1 vCPU and 2 GB memory, single zone, billed per hour plus storage (minimum 10 GB)." } },
  ],
  storage: [
    { id: "standard", label: "Standard", pays: "each GB stored per month",
      services: { aws: "Amazon S3", azure: "Blob Storage (Hot LRS)", gcp: "Cloud Storage" },
      notes: {
        aws: "Amazon S3 (Simple Storage Service), Standard class.",
        azure: "Hot is the tier for files used often. LRS keeps 3 copies in one data centre, the cheapest option.",
        gcp: "Google Cloud Storage, Standard class, in the chosen region." } },
    { id: "infrequent", label: "Infrequent access", pays: "each GB stored per month (cheaper), plus a fee when files are read back",
      services: { aws: "S3 Standard-IA", azure: "Blob Storage (Cool LRS)", gcp: "Cloud Storage Nearline" },
      notes: {
        aws: "Cheaper storage for files read rarely; reading them back has a per-GB fee and files are billed for at least 30 days.",
        azure: "Cool tier: cheaper storage, higher read charges, meant for files kept at least 30 days.",
        gcp: "Nearline: cheaper storage for files read about once a month; minimum 30-day storage." } },
  ],
  auth: [
    { id: "login", label: "Managed login service",
      services: { aws: "Cognito Essentials", azure: "Entra External ID", gcp: "Firebase Authentication" },
      notes: {
        aws: "Cognito's standard tier for sign-up, sign-in and user accounts.",
        azure: "Microsoft's login service for customer-facing apps.",
        gcp: "Google's login service for apps, including email and social sign-in." } },
  ],
  monitoring: [
    { id: "off", label: "Not included" },
    { id: "on", label: "Included",
      services: { aws: "CloudWatch Logs", azure: "Azure Monitor Log Analytics", gcp: "Cloud Logging" },
      notes: {
        aws: "Stores and searches your app's logs. The first 5 GB a month are free.",
        azure: "Analytics Logs tier. The first 5 GB a month per billing account are free.",
        gcp: "Log storage and search. The first 50 GiB per project per month are free." } },
  ],
  queue: [
    { id: "off", label: "Not included" },
    { id: "on", label: "Included",
      services: { aws: "Amazon SQS (standard queue)", azure: "Service Bus (Basic)", gcp: "Pub/Sub" },
      notes: {
        aws: "Billed per request; one message is about 3 requests (send, receive, delete). 1 million requests a month free.",
        azure: "Basic tier billed per million operations; one message is about 3 operations.",
        gcp: "Billed by data volume; each message counts at least 1 KB, for publishing and for delivery. 10 GiB a month free." } },
  ],
};

export const defaultChoice = (part) => OPTIONS[part][0].id === "off" ? "off" : OPTIONS[part][0].id;
export function chosenOption(part, w) {
  const id = w?.choices?.[part] ?? defaultChoice(part);
  return OPTIONS[part].find((o) => o.id === id) || OPTIONS[part][0];
}
export const isActive = (part, w) => chosenOption(part, w).id !== "off";
export const serviceFor = (p, part, w) => chosenOption(part, w).services?.[p] ?? "";
export const noteFor = (p, part, w) => chosenOption(part, w).notes?.[p] ?? "";

// Defaults, kept for older code paths.
export const SERVICES = Object.fromEntries(["aws", "azure", "gcp"].map((p) =>
  [p, Object.fromEntries(Object.keys(OPTIONS).map((k) => [k, OPTIONS[k][0].services?.[p] ?? ""]))]));
export const SERVICE_NOTES = Object.fromEntries(["aws", "azure", "gcp"].map((p) =>
  [p, Object.fromEntries(Object.keys(OPTIONS).map((k) => [k, OPTIONS[k][0].notes?.[p] ?? ""]))]));

// Baseline workload = the deck's slide 5 assumptions.
export const DEFAULT_WORKLOAD = {
  users: 100,
  sessionsPerUser: 20,
  requestsPerSession: 10,      // → 20,000 API requests / month
  readsPerRequest: 5,          // → 100,000 DB reads
  writesPerRequest: 1,         // → 20,000 DB writes
  staticRequestsPerSession: 10,
  durationMs: 200,
  memoryMb: 512,
  dbStorageGb: 1,
  objectStorageGb: 5,
  transferGb: 10,
  // advanced assumptions
  cosmosRuPerRead: 1,          // ~1 RU for a 1 KB point read
  cosmosRuPerWrite: 6,         // ~5–6 RU for a 1 KB write with default indexing
  cloudRunVcpu: 1,
  swaPlan: "free",             // "free" | "standard"
  // service picker
  choices: { frontend: "cdn", api: "functions", database: "nosql", storage: "standard", auth: "login", monitoring: "off", queue: "off" },
  containerCount: 1,           // always-on container instances
  containerVcpu: 1,
  containerMemGb: 2,
  serverSize: "burst-2-4",     // a VM tier id from src/config.js
  serverCount: 1,
  logsGb: 5,                   // logs collected per month
  queueMessages: 100000,       // messages per month
  messageKb: 1,
};

// Growth path from slide 9: everything scales with users except per-user ratios.
export const PRESETS = [100, 500, 1000, 10000];
export function scaleWorkload(w, users) {
  const f = users / (w.users || 1);
  return {
    ...w, users,
    dbStorageGb: round(w.dbStorageGb * f, 2),
    objectStorageGb: round(w.objectStorageGb * f, 2),
    transferGb: round(w.transferGb * f, 2),
    logsGb: round((w.logsGb ?? 0) * f, 2),
    queueMessages: Math.round((w.queueMessages ?? 0) * f),
  };
}
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

// Derived monthly quantities used by the meters below.
export function derive(w) {
  const sessions = w.users * w.sessionsPerUser;
  const requests = sessions * w.requestsPerSession;
  const sec = w.durationMs / 1000;
  return {
    sessions,
    requests,
    reads: requests * w.readsPerRequest,
    writes: requests * w.writesPerRequest,
    staticRequests: sessions * w.staticRequestsPerSession,
    lambdaGbSeconds: requests * sec * (w.memoryMb / 1024),
    // Flex Consumption bills the instance memory size (512 / 2048 / 4096 MB)
    flexGbSeconds: requests * sec * (flexInstanceMb(w.memoryMb) / 1024),
    runVcpuSeconds: requests * sec * w.cloudRunVcpu,
    runGibSeconds: requests * sec * (Math.max(512, w.memoryMb) / 1024),
    // always-on choices: 730 hours = a full month
    containerVcpuHours: (w.containerCount ?? 1) * (w.containerVcpu ?? 1) * HOURS,
    containerGbHours: (w.containerCount ?? 1) * (w.containerMemGb ?? 2) * HOURS,
    containerVcpuSeconds: (w.containerCount ?? 1) * (w.containerVcpu ?? 1) * HOURS * 3600,
    containerGibSeconds: (w.containerCount ?? 1) * (w.containerMemGb ?? 2) * HOURS * 3600,
    serverHours: (w.serverCount ?? 1) * HOURS,
    sqlHours: HOURS,
    queueOps: (w.queueMessages ?? 0) * 3,
    pubsubGib: (w.queueMessages ?? 0) * Math.max(1, w.messageKb ?? 1) * 2 / 1048576,
  };
}
const HOURS = 730;
export function flexInstanceMb(mb) { return mb <= 512 ? 512 : mb <= 2048 ? 2048 : 4096; }

const DAYS = 30; // Firestore free quotas are daily; approximated as 30 days.

export const METERS = [
  /* ------------------------------- AWS ------------------------------- */
  { id: "aws.cf.transfer", provider: "aws", component: "frontend", label: "CloudFront data transfer out", unit: "GB",
    usage: (w) => w.transferGb, free: () => 1000,
    live: { source: "aws", service: "AmazonCloudFront", region: null,
      spec: { productFamily: "Data Transfer", attrs: [{ key: "fromLocation", value: "India" }, { key: "transferType", value: "CloudFront Outbound" }] } },
    ref: { price: 0.085, note: "$0.085 per GB, first 10 TB (United States and Europe rate, CloudFront pricing page)" }, note: "Always-free 1 TB/month (verify current CloudFront plan terms)." },
  { id: "aws.cf.requests", provider: "aws", component: "frontend", label: "CloudFront HTTPS requests", unit: "request",
    usage: (w, d) => d.staticRequests, free: () => 10_000_000,
    live: { source: "aws", service: "AmazonCloudFront", region: null,
      spec: { productFamily: "Request", attrs: [{ key: "usagetype", regex: "/^IN-Requests-Tier2-HTTPS$/" }] } },
    ref: { price: 0.000001, note: "$0.01 per 10,000 HTTPS requests (United States rate, CloudFront pricing page)" } },
  { id: "aws.apigw.requests", option: "functions", provider: "aws", component: "api", label: "API Gateway HTTP API requests", unit: "request",
    usage: (w, d) => d.requests, free: () => 0,
    live: { source: "aws", service: "AmazonApiGateway", region: "ap-south-1",
      spec: { productFamily: "API Calls", attrs: [{ key: "usagetype", regex: "/ApiGatewayHttpRequest/" }] } },
    ref: null, note: "HTTP API free tier is only for the first 12 months, so not applied." },
  { id: "aws.lambda.requests", option: "functions", provider: "aws", component: "api", label: "Lambda requests", unit: "request",
    usage: (w, d) => d.requests, free: () => 1_000_000,
    live: { source: "aws", service: "AWSLambda", region: "ap-south-1",
      spec: { attrs: [{ key: "group", value: "AWS-Lambda-Requests" }] } },
    ref: { price: 0.20 / 1e6, note: "$0.20 per million (AWS pricing page)" } },
  { id: "aws.lambda.gbs", option: "functions", provider: "aws", component: "api", label: "Lambda compute (x86)", unit: "GB-second",
    usage: (w, d) => d.lambdaGbSeconds, free: () => 400_000,
    live: { source: "aws", service: "AWSLambda", region: "ap-south-1",
      spec: { attrs: [{ key: "group", value: "AWS-Lambda-Duration" }] } },
    ref: { price: 0.0000166667, note: "$0.0000166667 per GB-s (AWS pricing page)" } },
  { id: "aws.ddb.reads", option: "nosql", provider: "aws", component: "database", label: "DynamoDB on-demand reads", unit: "read unit",
    usage: (w, d) => d.reads, free: () => 0,
    live: { source: "aws", service: "AmazonDynamoDB", region: "ap-south-1",
      spec: { productFamily: "Amazon DynamoDB PayPerRequest Throughput", attrs: [{ key: "usagetype", regex: "/^[A-Z0-9]+-ReadRequestUnits$/" }] } },
    ref: null, note: "Assumes ≤4 KB items, strongly consistent: 1 read unit per read." },
  { id: "aws.ddb.writes", option: "nosql", provider: "aws", component: "database", label: "DynamoDB on-demand writes", unit: "write unit",
    usage: (w, d) => d.writes, free: () => 0,
    live: { source: "aws", service: "AmazonDynamoDB", region: "ap-south-1",
      spec: { productFamily: "Amazon DynamoDB PayPerRequest Throughput", attrs: [{ key: "usagetype", regex: "/^[A-Z0-9]+-WriteRequestUnits$/" }] } },
    ref: null, note: "Assumes ≤1 KB items: 1 write unit per write." },
  { id: "aws.ddb.storage", option: "nosql", provider: "aws", component: "database", label: "DynamoDB storage", unit: "GB-month",
    usage: (w) => w.dbStorageGb, free: () => 25,
    live: { source: "aws", service: "AmazonDynamoDB", region: "ap-south-1",
      spec: { productFamily: "Database Storage", attrs: [{ key: "usagetype", regex: "/^[A-Z0-9]+-TimedStorage-ByteHrs$/" }] } },
    ref: null, note: "Always-free 25 GB." },
  { id: "aws.s3.storage", option: "standard", provider: "aws", component: "storage", label: "S3 Standard storage", unit: "GB-month",
    usage: (w) => w.objectStorageGb, free: () => 0,
    live: { source: "vm-storage" }, ref: null },
  { id: "aws.cognito.mau", provider: "aws", component: "auth", label: "Cognito Essentials MAU", unit: "MAU",
    usage: (w) => w.users, free: () => 10_000,
    live: null, ref: { price: 0.015, note: "$0.015 per MAU above 10,000 (us-east-1, AWS pricing page)" } },

  /* ------------------------------- Azure ------------------------------- */
  { id: "azure.swa.plan", provider: "azure", component: "frontend", label: "Static Web Apps plan", unit: "app-month",
    usage: (w) => (w.swaPlan === "standard" ? 1 : 0), free: () => 0,
    live: null, ref: { price: 9, note: "Standard plan list price per app (verify); Free plan = $0" },
    note: "Free plan includes 100 GB bandwidth; choose Standard for production SLAs." },
  { id: "azure.bandwidth", provider: "azure", component: "frontend", label: "Internet data transfer out", unit: "GB",
    usage: (w) => w.transferGb, free: () => 100,
    live: { source: "azure", filter: "serviceName eq 'Bandwidth' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { meterName: ["^Standard Data Transfer Out$", "Data Transfer Out"], notMeterName: "Inter|Intra", paidTier: true } },
    ref: null, note: "First 100 GB/month outbound is free." },
  { id: "azure.func.executions", option: "functions", provider: "azure", component: "api", label: "Functions executions (on demand)", unit: "execution",
    usage: (w, d) => d.requests, free: () => 250_000,
    live: { source: "azure", filter: "serviceName eq 'Functions' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { meterName: ["On Demand Total Executions", "^Total Executions$"] } },
    ref: null, note: "Flex Consumption free grant: 250,000 executions/month." },
  { id: "azure.func.gbs", option: "functions", provider: "azure", component: "api", label: "Functions execution time (on demand)", unit: "GB-second",
    usage: (w, d) => d.flexGbSeconds, free: () => 100_000,
    live: { source: "azure", filter: "serviceName eq 'Functions' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { meterName: ["On Demand Execution Time", "^Execution Time$"], perSecond: true } },
    ref: null, note: "Flex Consumption free grant: 100,000 GB-s/month. Billed at instance memory (512/2048/4096 MB)." },
  { id: "azure.cosmos.ru", option: "nosql", provider: "azure", component: "database", label: "Cosmos DB serverless request units", unit: "RU",
    usage: (w, d) => d.reads * w.cosmosRuPerRead + d.writes * w.cosmosRuPerWrite, free: () => 0,
    live: { source: "azure", filter: "serviceName eq 'Azure Cosmos DB' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { productName: "serverless", meterName: ["^1M RUs$", "RUs?\\b", "Request Unit"], notMeterName: "Zone" } },
    ref: null, note: "Serverless has no free tier (the Cosmos free tier applies to provisioned throughput)." },
  { id: "azure.cosmos.storage", option: "nosql", provider: "azure", component: "database", label: "Cosmos DB transactional storage", unit: "GB-month",
    usage: (w) => w.dbStorageGb, free: () => 0,
    live: { source: "azure", filter: "serviceName eq 'Azure Cosmos DB' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { meterName: ["^Data Stored$", "Data Stored"], notMeterName: "Analytical|Backup|PITR" } },
    ref: null },
  { id: "azure.blob.storage", option: "standard", provider: "azure", component: "storage", label: "Blob Hot LRS storage", unit: "GB-month",
    usage: (w) => w.objectStorageGb, free: () => 0,
    live: { source: "vm-storage" }, ref: null },
  { id: "azure.entra.mau", provider: "azure", component: "auth", label: "Entra External ID MAU", unit: "MAU",
    usage: (w) => w.users, free: () => 50_000,
    live: { source: "azure", filter: "serviceName eq 'Microsoft Entra' and productName eq 'Microsoft Entra External ID' and priceType eq 'Consumption'",
      pick: { meterName: ["^Core Monthly Active Users$", "Core.*Active Users"], paidTier: true } },
    ref: { price: 0.01625, note: "$0.01625 per MAU above 50,000 (Core), Azure Retail Prices list" }, note: "First 50,000 monthly active users free." },

  /* ------------------------------- Google Cloud ------------------------------- */
  { id: "gcp.hosting.transfer", provider: "gcp", component: "frontend", label: "Firebase Hosting data transfer", unit: "GB",
    usage: (w) => w.transferGb, free: () => 10,
    live: null, ref: { price: 0.15, note: "Blaze plan rate per GB above 10 GB/month (verify on firebase.google.com/pricing)" },
    note: "Hosting includes ~10 GB/month (360 MB/day) at no cost." },
  { id: "gcp.run.requests", option: "functions", provider: "gcp", component: "api", label: "Cloud Run requests", unit: "request",
    usage: (w, d) => d.requests, free: () => 2_000_000,
    live: { source: "gcp", spec: { service: ["Cloud Run"], region: "asia-south1", description: "/^Requests$|Requests/i", notDescription: "/Instance-based|Free|Functions/i" } },
    ref: { price: 0.40 / 1e6, note: "$0.40 per million (Tier 1, Cloud Run pricing page)" } },
  { id: "gcp.run.cpu", option: "functions", provider: "gcp", component: "api", label: "Cloud Run CPU (request-based)", unit: "vCPU-second",
    usage: (w, d) => d.runVcpuSeconds, free: () => 180_000,
    live: { source: "gcp", spec: { service: ["Cloud Run"], region: "asia-south1", description: "/^Services CPU( Tier \\d)? \\(Request-based billing\\)|^CPU Allocation Time/i", notDescription: "/Instance-based|Idle|Min Instance|Always|Free|Commit/i", regionName: "Mumbai" } },
    ref: { price: 0.000024, note: "$0.000024 per vCPU-s (Tier 1, request-based)" } },
  { id: "gcp.run.memory", option: "functions", provider: "gcp", component: "api", label: "Cloud Run memory (request-based)", unit: "GiB-second",
    usage: (w, d) => d.runGibSeconds, free: () => 360_000,
    live: { source: "gcp", spec: { service: ["Cloud Run"], region: "asia-south1", description: "/^Services Memory( Tier \\d)? \\(Request-based billing\\)|^Memory Allocation Time/i", notDescription: "/Instance-based|Idle|Min Instance|Always|Free|Commit/i", regionName: "Mumbai" } },
    ref: { price: 0.0000025, note: "$0.0000025 per GiB-s (Tier 1, request-based)" } },
  { id: "gcp.fs.reads", option: "nosql", provider: "gcp", component: "database", label: "Firestore document reads", unit: "read",
    usage: (w, d) => d.reads, free: () => 50_000 * DAYS,
    live: { source: "gcp", spec: { service: ["Cloud Firestore", "Firestore"], region: "asia-south1", regionName: "Mumbai", description: "/Read Ops|Entity Reads/i", notDescription: "/Enterprise|Backup|PITR|\\bRestore|Small/i" } },
    ref: null, note: "Free quota 50,000 reads/day (applied as ×30)." },
  { id: "gcp.fs.writes", option: "nosql", provider: "gcp", component: "database", label: "Firestore document writes", unit: "write",
    usage: (w, d) => d.writes, free: () => 20_000 * DAYS,
    live: { source: "gcp", spec: { service: ["Cloud Firestore", "Firestore"], region: "asia-south1", regionName: "Mumbai", description: "/Write Ops|Entity Writes/i", notDescription: "/Enterprise|Backup|PITR|\\bRestore/i" } },
    ref: null, note: "Free quota 20,000 writes/day (applied as ×30)." },
  { id: "gcp.fs.storage", option: "nosql", provider: "gcp", component: "database", label: "Firestore stored data", unit: "GB-month",
    usage: (w) => w.dbStorageGb, free: () => 1,
    live: { source: "gcp", spec: { service: ["Cloud Firestore", "Firestore"], region: "asia-south1", regionName: "Mumbai", description: "/Stored Data|Storage/i", notDescription: "/Enterprise|Backup|PITR|\\bRestore|Snapshot/i" } },
    ref: null, note: "1 GiB free." },
  { id: "gcp.gcs.storage", option: "standard", provider: "gcp", component: "storage", label: "Cloud Storage Standard", unit: "GB-month",
    usage: (w) => w.objectStorageGb, free: () => 0,
    live: { source: "vm-storage" }, ref: null },
  { id: "gcp.auth.mau", provider: "gcp", component: "auth", label: "Firebase Authentication MAU", unit: "MAU",
    usage: (w) => w.users, free: () => 50_000,
    live: null, ref: { price: 0.0055, note: "Per MAU above 50,000 (verify on Firebase / Identity Platform pricing)" } },
  /* ======================= picker options ======================= */
  /* ---- Backend: containers, always on ---- */
  { id: "aws.fargate.vcpu", option: "containers", provider: "aws", component: "api", label: "Fargate vCPU (Linux, x86)", unit: "vCPU-hour",
    usage: (w, d) => d.containerVcpuHours, free: () => 0,
    live: { source: "aws", service: "AmazonECS", region: "ap-south-1",
      spec: { attrs: [{ key: "usagetype", regex: "/^[A-Z0-9]+-Fargate-vCPU-Hours:perCPU$/" }] } }, ref: null },
  { id: "aws.fargate.mem", option: "containers", provider: "aws", component: "api", label: "Fargate memory", unit: "GB-hour",
    usage: (w, d) => d.containerGbHours, free: () => 0,
    live: { source: "aws", service: "AmazonECS", region: "ap-south-1",
      spec: { attrs: [{ key: "usagetype", regex: "/^[A-Z0-9]+-Fargate-GB-Hours$/" }] } }, ref: null },
  { id: "azure.aca.vcpu", option: "containers", provider: "azure", component: "api", label: "Container Apps vCPU (active)", unit: "vCPU-second",
    usage: (w, d) => d.containerVcpuSeconds, free: () => 180_000,
    live: { source: "azure", filter: "serviceName eq 'Azure Container Apps' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { meterName: ["^Standard vCPU Active Usage$", "vCPU Active Usage"], notMeterName: "Idle|GPU|Dedicated|Dynamic|Session", perSecond: true } },
    ref: null, note: "Free grant 180,000 vCPU-seconds a month. Assumes the container is active all month." },
  { id: "azure.aca.mem", option: "containers", provider: "azure", component: "api", label: "Container Apps memory (active)", unit: "GiB-second",
    usage: (w, d) => d.containerGibSeconds, free: () => 360_000,
    live: { source: "azure", filter: "serviceName eq 'Azure Container Apps' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { meterName: ["^Standard Memory Active Usage$", "Memory Active Usage"], notMeterName: "Idle|GPU|Dedicated|Dynamic|Session", perSecond: true } },
    ref: null, note: "Free grant 360,000 GiB-seconds a month." },
  { id: "azure.aca.requests", option: "containers", provider: "azure", component: "api", label: "Container Apps requests", unit: "request",
    usage: (w, d) => d.requests, free: () => 2_000_000,
    live: { source: "azure", filter: "serviceName eq 'Azure Container Apps' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { meterName: ["^Standard Requests$", "Requests"], notMeterName: "Dynamic|Session" } },
    ref: null, note: "First 2 million requests a month free." },
  { id: "gcp.runinst.cpu", option: "containers", provider: "gcp", component: "api", label: "Cloud Run CPU (instance-based)", unit: "vCPU-second",
    usage: (w, d) => d.containerVcpuSeconds, free: () => 240_000,
    live: { source: "gcp", spec: { service: ["Cloud Run"], region: "asia-south1", regionName: "Mumbai",
      description: "/Services CPU( Tier \\d)? \\(Instance-based billing\\)/i", notDescription: "/Min Instance|Commit|Free/i" } },
    ref: { price: 0.000018, note: "First 240,000 vCPU-seconds a month free." }, note: "No free tier applied for instance-based billing." },
  { id: "gcp.runinst.mem", option: "containers", provider: "gcp", component: "api", label: "Cloud Run memory (instance-based)", unit: "GiB-second",
    usage: (w, d) => d.containerGibSeconds, free: () => 450_000,
    live: { source: "gcp", spec: { service: ["Cloud Run"], region: "asia-south1", regionName: "Mumbai",
      description: "/Services Memory( Tier \\d)? \\(Instance-based billing\\)/i", notDescription: "/Min Instance|Commit|Free/i" } },
    ref: { price: 0.000002, note: "$0.000002 per GiB-second, Tier 1 (includes Mumbai), Google Cloud Run pricing page" } },

  /* ---- Backend: virtual server, always on (prices shared with the VM tab) ---- */
  { id: "aws.server", option: "server", provider: "aws", component: "api", label: "EC2 server (Linux, on-demand)", unit: "server-hour",
    usage: (w, d) => d.serverHours, free: () => 0, live: { source: "vm-compute" }, ref: null },
  { id: "azure.server", option: "server", provider: "azure", component: "api", label: "Virtual Machine (Linux, pay-as-you-go)", unit: "server-hour",
    usage: (w, d) => d.serverHours, free: () => 0, live: { source: "vm-compute" }, ref: null },
  { id: "gcp.server", option: "server", provider: "gcp", component: "api", label: "Compute Engine VM (on-demand)", unit: "server-hour",
    usage: (w, d) => d.serverHours, free: () => 0, live: { source: "vm-compute" }, ref: null },

  /* ---- Database: SQL (PostgreSQL), small server ---- */
  { id: "aws.rds.instance", option: "sql", provider: "aws", component: "database", label: "RDS PostgreSQL db.t4g.small (Single-AZ)", unit: "hour",
    usage: (w, d) => d.sqlHours, free: () => 0,
    live: { source: "aws", service: "AmazonRDS", region: "ap-south-1",
      spec: { productFamily: "Database Instance", attrs: [{ key: "instanceType", value: "db.t4g.small" }, { key: "databaseEngine", value: "PostgreSQL" }, { key: "deploymentOption", value: "Single-AZ" }] } },
    ref: null },
  { id: "aws.rds.storage", option: "sql", provider: "aws", component: "database", label: "RDS gp3 storage", unit: "GB-month",
    usage: (w) => Math.max(20, w.dbStorageGb), free: () => 0,
    live: { source: "aws", service: "AmazonRDS", region: "ap-south-1",
      spec: { productFamily: "Database Storage", attrs: [{ key: "volumeType", value: "General Purpose-GP3" }, { key: "databaseEngine", value: "PostgreSQL" }, { key: "deploymentOption", value: "Single-AZ" }] } },
    ref: null, note: "RDS needs at least 20 GB of storage." },
  { id: "azure.pg.instance", option: "sql", provider: "azure", component: "database", label: "PostgreSQL Flexible Server B1ms", unit: "hour",
    usage: (w, d) => d.sqlHours, free: () => 0,
    live: { source: "azure", filter: "serviceName eq 'Azure Database for PostgreSQL' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { productName: "Flexible Server.*Burstable", meterName: ["^B1MS$", "B1ms"], notMeterName: "Reserved" } },
    ref: null },
  { id: "azure.pg.storage", option: "sql", provider: "azure", component: "database", label: "PostgreSQL Flexible Server storage", unit: "GB-month",
    usage: (w) => Math.max(32, w.dbStorageGb), free: () => 0,
    live: { source: "azure", filter: "serviceName eq 'Azure Database for PostgreSQL' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { productName: "Flex(ible)? Server Storage", meterName: ["^Storage Data Stored$", "Data Stored"], notMeterName: "Backup|IOPS|Throughput|v2" } },
    ref: null, note: "Flexible Server needs at least 32 GB of storage." },
  { id: "gcp.sql.cpu", option: "sql", provider: "gcp", component: "database", label: "Cloud SQL PostgreSQL vCPU (zonal)", unit: "vCPU-hour",
    usage: (w, d) => d.sqlHours * 1, free: () => 0,
    live: { source: "gcp", spec: { service: ["Cloud SQL"], region: "asia-south1", regionName: "Mumbai",
      description: "/PostgreSQL.*Zonal.*(vCPU|Core)/i", notDescription: "/Commit|\\bHA\\b|Regional|Micro|Small|Enterprise Plus|Extended support|Performance Optimized|Trial|FDC/i" } },
    ref: { price: 0.0413, note: "$0.0413 per vCPU-hour, Enterprise edition, Google Cloud SQL pricing page" } },
  { id: "gcp.sql.ram", option: "sql", provider: "gcp", component: "database", label: "Cloud SQL PostgreSQL memory (zonal)", unit: "GB-hour",
    usage: (w, d) => d.sqlHours * 2, free: () => 0,
    live: { source: "gcp", spec: { service: ["Cloud SQL"], region: "asia-south1", regionName: "Mumbai",
      description: "/PostgreSQL.*Zonal.*(RAM|Memory)/i", notDescription: "/Commit|\\bHA\\b|Regional|Enterprise Plus|Extended support|Performance Optimized|Trial|FDC/i" } },
    ref: { price: 0.007, note: "$0.007 per GiB-hour, Enterprise edition, Google Cloud SQL pricing page" } },
  { id: "gcp.sql.storage", option: "sql", provider: "gcp", component: "database", label: "Cloud SQL storage (SSD)", unit: "GB-month",
    usage: (w) => Math.max(10, w.dbStorageGb), free: () => 0,
    live: { source: "gcp", spec: { service: ["Cloud SQL"], region: "asia-south1", regionName: "Mumbai",
      description: "/PostgreSQL.*Zonal.*(Standard storage|SSD)/i", notDescription: "/\\bHA\\b|Regional|Backup|Commit|Enterprise Plus|Trial|FDC/i" } },
    ref: { price: 0.17, note: "$0.000232877 per GiB-hour (about $0.17 per GB-month) SSD, Google Cloud SQL pricing page" }, note: "Cloud SQL needs at least 10 GB of storage." },

  /* ---- File storage: infrequent access ---- */
  { id: "aws.s3ia.storage", option: "infrequent", provider: "aws", component: "storage", label: "S3 Standard-IA storage", unit: "GB-month",
    usage: (w) => w.objectStorageGb, free: () => 0,
    live: { source: "aws", service: "AmazonS3", region: "ap-south-1",
      spec: { productFamily: "Storage", attrs: [{ key: "volumeType", value: "Standard - Infrequent Access" }] } },
    ref: null, note: "Retrieval fees per GB read are not included." },
  { id: "azure.blobcool.storage", option: "infrequent", provider: "azure", component: "storage", label: "Blob Cool LRS storage", unit: "GB-month",
    usage: (w) => w.objectStorageGb, free: () => 0,
    live: { source: "azure", filter: "serviceName eq 'Storage' and armRegionName eq 'centralindia' and skuName eq 'Cool LRS' and priceType eq 'Consumption'",
      pick: { productName: "General Block Blob v2|Blob Storage", meterName: ["^Cool LRS Data Stored$", "Data Stored"] } },
    ref: null, note: "Read and early-deletion fees are not included." },
  { id: "gcp.nearline.storage", option: "infrequent", provider: "gcp", component: "storage", label: "Cloud Storage Nearline", unit: "GB-month",
    usage: (w) => w.objectStorageGb, free: () => 0,
    live: { source: "gcp", spec: { service: ["Cloud Storage"], region: "asia-south1", regionName: "Mumbai",
      description: "/^Nearline Storage/i", notDescription: "/Dual-region|Multi-region|Early Delete|Retrieval/i" } },
    ref: null, note: "Retrieval and early-deletion fees are not included." },

  /* ---- Add-on: monitoring and logs ---- */
  { id: "aws.cwlogs", option: "on", provider: "aws", component: "monitoring", label: "CloudWatch Logs ingestion", unit: "GB",
    usage: (w) => w.logsGb, free: () => 5,
    live: { source: "aws", service: "AmazonCloudWatch", region: "ap-south-1",
      spec: { attrs: [{ key: "usagetype", regex: "/^[A-Z0-9]+-DataProcessing-Bytes$/" }] } },
    ref: null, note: "First 5 GB a month free." },
  { id: "azure.logs", option: "on", provider: "azure", component: "monitoring", label: "Log Analytics ingestion (Analytics Logs)", unit: "GB",
    usage: (w) => w.logsGb, free: () => 5,
    live: { source: "azure", filter: "serviceName eq 'Log Analytics' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { meterName: ["^Analytics Logs Data Ingestion$", "Pay-as-you-go Data Ingestion", "Data Ingestion"], notMeterName: "Basic|Auxiliary|Commitment|Sentinel|Capacity" } },
    ref: null, note: "First 5 GB a month per billing account free." },
  { id: "gcp.logging", option: "on", provider: "gcp", component: "monitoring", label: "Cloud Logging storage", unit: "GiB",
    usage: (w) => w.logsGb, free: () => 50,
    live: { source: "gcp", spec: { service: ["Cloud Logging"], description: "/Log Storage|Log Volume|Logging Storage/i", notDescription: "/Vended|Retention|Network/i" } },
    ref: { price: 0.50, note: "$0.50 per GiB above 50 GiB a month (Google Cloud Observability pricing)" }, note: "First 50 GiB per project a month free." },

  /* ---- Add-on: message queue ---- */
  { id: "aws.sqs", option: "on", provider: "aws", component: "queue", label: "SQS standard queue requests", unit: "request",
    usage: (w, d) => d.queueOps, free: () => 1_000_000,
    live: { source: "aws", service: "AWSQueueService", region: "ap-south-1",
      spec: { attrs: [{ key: "queueType", value: "Standard" }] } },
    ref: null, note: "1 million requests a month free. One message is about 3 requests." },
  { id: "azure.servicebus", option: "on", provider: "azure", component: "queue", label: "Service Bus Basic operations", unit: "operation",
    usage: (w, d) => d.queueOps, free: () => 0,
    live: { source: "azure", filter: "serviceName eq 'Service Bus' and armRegionName eq 'centralindia' and priceType eq 'Consumption'",
      pick: { skuName: "^Basic$", meterName: ["Basic Messaging Operations", "Messaging Operations"] } },
    ref: null, note: "One message is about 3 operations." },
  { id: "gcp.pubsub", option: "on", provider: "gcp", component: "queue", label: "Pub/Sub message delivery", unit: "GiB",
    usage: (w, d) => d.pubsubGib, free: () => 10,
    live: { source: "gcp", divide: 1024, spec: { service: ["Cloud Pub/Sub", "Pub/Sub"], description: "/Message Delivery Basic/i", notDescription: "/Lite|BigQuery|Cloud Storage/i" } },
    ref: { price: 40 / 1024, note: "$40 per TiB above 10 GiB a month (Pub/Sub pricing)" }, note: "First 10 GiB a month free." },
];

export const METER_BY_ID = Object.fromEntries(METERS.map((m) => [m.id, m]));
