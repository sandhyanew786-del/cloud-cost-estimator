# Cloud Cost Estimator: AWS vs Azure vs Google Cloud

A web app that compares monthly cost across the three clouds for **two models**:

| Tab | What it prices | Defaults |
|---|---|---|
| **Serverless web app** | Frontend + CDN, API/functions, NoSQL, file storage, auth (S3+CloudFront / Static Web Apps / Firebase Hosting, Lambda / Functions Flex / Cloud Run, DynamoDB / Cosmos DB serverless / Firestore, Cognito / Entra External ID / Firebase Auth) | Deck slide 5 workload; growth presets 100 / 500 / 1,000 / 10,000 users |
| **VM-based** | Comparable VM sizes + object storage | 2 × 2 vCPU / 8 GB, 500 GB storage |

## How it works

```
GitHub Action (daily 06:00 IST)            your computer (any time)
        │  npm run refresh                        │  npm run refresh
        ▼                                         ▼
  AWS public price files ─┐
  Azure Retail Prices API ─┼──►  public/prices.json  ──►  Cloudflare serves
  Google Cloud Billing API ┘     (committed to GitHub)     the static site
```

- **AWS:** public Price List files. **No account or key.**
- **Azure:** public Retail Prices API. **No account or key.**
- **Google Cloud:** Cloud Billing Catalog API. **Free API key** (see below).

The whole site is static files, so Cloudflare needs no Worker code, storage or secrets.
If a source fails, the last good price is kept and shown as **Cached**.

---

## 1. Get a Google Cloud API key (5 minutes, free)

1. Go to **console.cloud.google.com** and sign in. Create a project if asked (any name).
2. Search for **Cloud Billing API** in the top search bar, open it and click **Enable**.
3. Go to **APIs & Services → Credentials → Create credentials → API key**. Copy the key (starts with `AIza…`).
4. Recommended: click the key → **API restrictions → Restrict key → Cloud Billing API** → Save.

No billing account or credit card is needed to read public prices.

## 2. Run it on your computer

Needs Node.js 18+.

```bash
npm install
GCP_API_KEY=AIza-your-key npm run refresh   # fetches prices, writes public/prices.json (1–3 min; the AWS EC2 file is large)
npm run dev                                 # open http://localhost:8787
```

`npm run check` does the same fetch but only prints the report, without writing anything.
In the report: **✗** = price not found (tell me / adjust its filter), **⚠** = several different prices matched, **↺** = live fetch failed, cached price kept.

## 3. Put it online (Cloudflare)

```bash
npx wrangler login
npm run deploy
```

It prints your address: `https://cloud-cost-estimator.<you>.workers.dev`.

## 4. Automatic daily updates (GitHub)

1. Create an empty GitHub repository and push this folder:
   ```bash
   git init && git add . && git commit -m "Cloud cost estimator"
   git branch -M main
   git remote add origin https://github.com/<you>/cloud-cost-estimator.git
   git push -u origin main
   ```
2. In the repo: **Settings → Secrets and variables → Actions → New repository secret**:
   name `GCP_API_KEY`, value = your Google key.
3. In the repo: **Actions** tab → enable workflows if asked → **Refresh cloud prices → Run workflow** to test it.
4. In Cloudflare: **Workers & Pages → cloud-cost-estimator → Settings → Builds → Connect** and pick the repo.
   From then on, every daily price commit redeploys the site automatically.

Never commit your API key: it lives only in the GitHub secret and your terminal.

---

## Customize

| Change | File |
|---|---|
| Serverless meters, free allowances, reference prices, workload defaults | `public/catalog.js` |
| VM sizes, regions, VM price lookups | `src/config.js` |
| Refresh time | `.github/workflows/refresh-prices.yml` (cron, UTC) |

## How each serverless price is chosen

1. **Yours:** a price you typed in the price table
2. **Live** price from the latest refresh (or **Cached**: the last good live price)
3. **Reference:** a documented rate in `public/catalog.js`, shown with a "verify" note
4. **Needed:** no price at all. Free while inside its free allowance; beyond that, the
   provider total is flagged until you enter a price

No live source today: Cognito MAU, Entra External ID MAU, Firebase Hosting transfer,
Firebase Auth MAU, Static Web Apps Standard plan. Their free allowances
(10k / 50k / 10 GB / 50k MAU) mean they cost $0 at the baseline.

## What the numbers include

On-demand / pay-as-you-go list prices for Mumbai (AWS, GCP) and Central India (Azure).
Firestore's daily free quotas are applied as ×30. INR uses Azure's own INR/USD
price ratio as a reference rate (editable on the page).
**Not included:** taxes (e.g. 18% GST), monitoring/logging, backups, domains, SMS/OTP,
support plans, reserved/savings-plan/committed-use discounts.
Treat results as estimates, not quotes.

## Tests

```bash
npm test     # offline, mocked AWS / Azure / Google responses
```

## Files

```
public/index.html        the app
public/catalog.js        serverless meters, free allowances, workload defaults
public/serverless.js     serverless cost engine
public/estimate.js       VM cost maths
public/prices.json       generated by `npm run refresh` (not in the zip)
src/config.js            VM sizes, regions, lookups
src/prices.js            builds the price snapshot from all three sources
src/sources/aws.js       AWS public price files (streamed)
src/sources/azure.js     Azure Retail Prices API
src/sources/gcp.js       Google Cloud Billing Catalog API
scripts/refresh.mjs      npm run refresh / check
.github/workflows/       daily refresh in GitHub Actions
tests/                   offline tests + mock APIs
```
