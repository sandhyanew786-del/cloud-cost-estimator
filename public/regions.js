// Every public region of each cloud, with its city and approximate map position.
// Used by the daily price refresh (which regions to price) and by the page (region picker,
// "nearest region" matching). A region with no prices after a refresh is simply not offered.
//
// aws.cf  = CloudFront edge pricing zone for traffic served near that region.
// gcp.name = the place name Google uses in some SKU descriptions.

export const DEFAULT_REGIONS = { aws: "ap-south-1", azure: "centralindia", gcp: "asia-south1" };

const r = (code, city, country, geo, lat, lon, extra = {}) => ({ code, city, country, geo, lat, lon, ...extra });

export const REGION_LIST = {
  aws: [
    r("us-east-1", "N. Virginia", "United States", "North America", 38.9, -77.4, { cf: "United States" }),
    r("us-east-2", "Ohio", "United States", "North America", 40.0, -83.0, { cf: "United States" }),
    r("us-west-1", "N. California", "United States", "North America", 37.4, -121.9, { cf: "United States" }),
    r("us-west-2", "Oregon", "United States", "North America", 45.8, -119.7, { cf: "United States" }),
    r("ca-central-1", "Montréal", "Canada", "North America", 45.5, -73.6, { cf: "Canada" }),
    r("ca-west-1", "Calgary", "Canada", "North America", 51.0, -114.1, { cf: "Canada" }),
    r("mx-central-1", "Querétaro", "Mexico", "North America", 20.6, -100.4, { cf: "United States" }),
    r("sa-east-1", "São Paulo", "Brazil", "South America", -23.5, -46.6, { cf: "South America" }),
    r("eu-west-1", "Ireland", "Ireland", "Europe", 53.3, -6.3, { cf: "Europe" }),
    r("eu-west-2", "London", "United Kingdom", "Europe", 51.5, -0.1, { cf: "Europe" }),
    r("eu-west-3", "Paris", "France", "Europe", 48.9, 2.4, { cf: "Europe" }),
    r("eu-central-1", "Frankfurt", "Germany", "Europe", 50.1, 8.7, { cf: "Europe" }),
    r("eu-central-2", "Zurich", "Switzerland", "Europe", 47.4, 8.5, { cf: "Europe" }),
    r("eu-south-1", "Milan", "Italy", "Europe", 45.5, 9.2, { cf: "Europe" }),
    r("eu-south-2", "Spain", "Spain", "Europe", 41.6, -0.9, { cf: "Europe" }),
    r("eu-north-1", "Stockholm", "Sweden", "Europe", 59.3, 18.1, { cf: "Europe" }),
    r("il-central-1", "Tel Aviv", "Israel", "Middle East", 32.1, 34.8, { cf: "Europe" }),
    r("me-south-1", "Bahrain", "Bahrain", "Middle East", 26.1, 50.6, { cf: "Middle East" }),
    r("me-central-1", "UAE", "United Arab Emirates", "Middle East", 24.5, 54.4, { cf: "Middle East" }),
    r("af-south-1", "Cape Town", "South Africa", "Africa", -33.9, 18.4, { cf: "South Africa" }),
    r("ap-south-1", "Mumbai", "India", "Asia Pacific", 19.1, 72.9, { cf: "India" }),
    r("ap-south-2", "Hyderabad", "India", "Asia Pacific", 17.4, 78.5, { cf: "India" }),
    r("ap-southeast-1", "Singapore", "Singapore", "Asia Pacific", 1.35, 103.8, { cf: "Asia Pacific" }),
    r("ap-southeast-3", "Jakarta", "Indonesia", "Asia Pacific", -6.2, 106.8, { cf: "Asia Pacific" }),
    r("ap-southeast-5", "Kuala Lumpur", "Malaysia", "Asia Pacific", 3.1, 101.7, { cf: "Asia Pacific" }),
    r("ap-southeast-7", "Bangkok", "Thailand", "Asia Pacific", 13.8, 100.5, { cf: "Asia Pacific" }),
    r("ap-east-1", "Hong Kong", "Hong Kong", "Asia Pacific", 22.3, 114.2, { cf: "Asia Pacific" }),
    r("ap-east-2", "Taipei", "Taiwan", "Asia Pacific", 25.0, 121.5, { cf: "Asia Pacific" }),
    r("ap-northeast-1", "Tokyo", "Japan", "Asia Pacific", 35.7, 139.7, { cf: "Japan" }),
    r("ap-northeast-3", "Osaka", "Japan", "Asia Pacific", 34.7, 135.5, { cf: "Japan" }),
    r("ap-northeast-2", "Seoul", "South Korea", "Asia Pacific", 37.6, 127.0, { cf: "Asia Pacific" }),
    r("ap-southeast-2", "Sydney", "Australia", "Asia Pacific", -33.9, 151.2, { cf: "Australia" }),
    r("ap-southeast-4", "Melbourne", "Australia", "Asia Pacific", -37.8, 145.0, { cf: "Australia" }),
  ],
  azure: [
    r("eastus", "Virginia", "United States", "North America", 37.4, -79.4),
    r("eastus2", "Virginia (East US 2)", "United States", "North America", 36.7, -78.4),
    r("centralus", "Iowa", "United States", "North America", 41.6, -93.6),
    r("northcentralus", "Illinois", "United States", "North America", 41.9, -87.6),
    r("southcentralus", "Texas", "United States", "North America", 29.4, -98.5),
    r("westcentralus", "Wyoming", "United States", "North America", 41.1, -104.8),
    r("westus", "California", "United States", "North America", 37.8, -122.4),
    r("westus2", "Washington", "United States", "North America", 47.2, -119.9),
    r("westus3", "Arizona", "United States", "North America", 33.4, -112.1),
    r("canadacentral", "Toronto", "Canada", "North America", 43.7, -79.4),
    r("canadaeast", "Québec City", "Canada", "North America", 46.8, -71.2),
    r("mexicocentral", "Querétaro", "Mexico", "North America", 20.6, -100.4),
    r("brazilsouth", "São Paulo", "Brazil", "South America", -23.5, -46.6),
    r("brazilsoutheast", "Rio de Janeiro", "Brazil", "South America", -22.9, -43.2),
    r("chilecentral", "Santiago", "Chile", "South America", -33.4, -70.7),
    r("northeurope", "Ireland", "Ireland", "Europe", 53.3, -6.3),
    r("westeurope", "Netherlands", "Netherlands", "Europe", 52.4, 4.9),
    r("uksouth", "London", "United Kingdom", "Europe", 51.5, -0.1),
    r("ukwest", "Cardiff", "United Kingdom", "Europe", 51.5, -3.2),
    r("francecentral", "Paris", "France", "Europe", 48.9, 2.4),
    r("francesouth", "Marseille", "France", "Europe", 43.3, 5.4),
    r("germanywestcentral", "Frankfurt", "Germany", "Europe", 50.1, 8.7),
    r("germanynorth", "Berlin", "Germany", "Europe", 53.1, 8.8),
    r("switzerlandnorth", "Zurich", "Switzerland", "Europe", 47.4, 8.5),
    r("switzerlandwest", "Geneva", "Switzerland", "Europe", 46.2, 6.1),
    r("norwayeast", "Oslo", "Norway", "Europe", 59.9, 10.8),
    r("norwaywest", "Stavanger", "Norway", "Europe", 58.97, 5.7),
    r("swedencentral", "Gävle", "Sweden", "Europe", 60.7, 17.1),
    r("polandcentral", "Warsaw", "Poland", "Europe", 52.2, 21.0),
    r("italynorth", "Milan", "Italy", "Europe", 45.5, 9.2),
    r("spaincentral", "Madrid", "Spain", "Europe", 40.4, -3.7),
    r("austriaeast", "Vienna", "Austria", "Europe", 48.2, 16.4),
    r("belgiumcentral", "Brussels", "Belgium", "Europe", 50.85, 4.35),
    r("israelcentral", "Israel", "Israel", "Middle East", 31.8, 35.2),
    r("qatarcentral", "Doha", "Qatar", "Middle East", 25.3, 51.5),
    r("uaenorth", "Dubai", "United Arab Emirates", "Middle East", 25.3, 55.3),
    r("uaecentral", "Abu Dhabi", "United Arab Emirates", "Middle East", 24.5, 54.4),
    r("southafricanorth", "Johannesburg", "South Africa", "Africa", -26.2, 28.0),
    r("southafricawest", "Cape Town", "South Africa", "Africa", -33.9, 18.4),
    r("centralindia", "Pune", "India", "Asia Pacific", 18.6, 73.9),
    r("southindia", "Chennai", "India", "Asia Pacific", 13.1, 80.3),
    r("westindia", "Mumbai", "India", "Asia Pacific", 19.1, 72.9),
    r("jioindiawest", "Jamnagar", "India", "Asia Pacific", 22.5, 70.1),
    r("jioindiacentral", "Nagpur", "India", "Asia Pacific", 21.1, 79.1),
    r("southeastasia", "Singapore", "Singapore", "Asia Pacific", 1.35, 103.8),
    r("eastasia", "Hong Kong", "Hong Kong", "Asia Pacific", 22.3, 114.2),
    r("indonesiacentral", "Jakarta", "Indonesia", "Asia Pacific", -6.2, 106.8),
    r("malaysiawest", "Kuala Lumpur", "Malaysia", "Asia Pacific", 3.1, 101.7),
    r("japaneast", "Tokyo", "Japan", "Asia Pacific", 35.7, 139.7),
    r("japanwest", "Osaka", "Japan", "Asia Pacific", 34.7, 135.5),
    r("koreacentral", "Seoul", "South Korea", "Asia Pacific", 37.6, 127.0),
    r("koreasouth", "Busan", "South Korea", "Asia Pacific", 35.2, 129.1),
    r("australiaeast", "New South Wales", "Australia", "Asia Pacific", -33.9, 151.2),
    r("australiasoutheast", "Victoria", "Australia", "Asia Pacific", -37.8, 145.0),
    r("australiacentral", "Canberra", "Australia", "Asia Pacific", -35.3, 149.1),
    r("newzealandnorth", "Auckland", "New Zealand", "Asia Pacific", -36.8, 174.8),
  ],
  gcp: [
    r("us-central1", "Iowa", "United States", "North America", 41.3, -95.9, { name: "Iowa" }),
    r("us-east1", "South Carolina", "United States", "North America", 33.2, -80.0, { name: "South Carolina" }),
    r("us-east4", "N. Virginia", "United States", "North America", 39.0, -77.5, { name: "Northern Virginia" }),
    r("us-east5", "Columbus", "United States", "North America", 40.0, -83.0, { name: "Columbus" }),
    r("us-south1", "Dallas", "United States", "North America", 32.8, -96.8, { name: "Dallas" }),
    r("us-west1", "Oregon", "United States", "North America", 45.6, -121.2, { name: "Oregon" }),
    r("us-west2", "Los Angeles", "United States", "North America", 34.1, -118.2, { name: "Los Angeles" }),
    r("us-west3", "Salt Lake City", "United States", "North America", 40.8, -111.9, { name: "Salt Lake City" }),
    r("us-west4", "Las Vegas", "United States", "North America", 36.2, -115.1, { name: "Las Vegas" }),
    r("northamerica-northeast1", "Montréal", "Canada", "North America", 45.5, -73.6, { name: "Montreal" }),
    r("northamerica-northeast2", "Toronto", "Canada", "North America", 43.7, -79.4, { name: "Toronto" }),
    r("northamerica-south1", "Querétaro", "Mexico", "North America", 20.6, -100.4, { name: "Mexico" }),
    r("southamerica-east1", "São Paulo", "Brazil", "South America", -23.5, -46.6, { name: "Sao Paulo" }),
    r("southamerica-west1", "Santiago", "Chile", "South America", -33.4, -70.7, { name: "Santiago" }),
    r("europe-west1", "Belgium", "Belgium", "Europe", 50.4, 3.8, { name: "Belgium" }),
    r("europe-west2", "London", "United Kingdom", "Europe", 51.5, -0.1, { name: "London" }),
    r("europe-west3", "Frankfurt", "Germany", "Europe", 50.1, 8.7, { name: "Frankfurt" }),
    r("europe-west4", "Netherlands", "Netherlands", "Europe", 53.4, 6.8, { name: "Netherlands" }),
    r("europe-west6", "Zurich", "Switzerland", "Europe", 47.4, 8.5, { name: "Zurich" }),
    r("europe-west8", "Milan", "Italy", "Europe", 45.5, 9.2, { name: "Milan" }),
    r("europe-west9", "Paris", "France", "Europe", 48.9, 2.4, { name: "Paris" }),
    r("europe-west10", "Berlin", "Germany", "Europe", 52.5, 13.4, { name: "Berlin" }),
    r("europe-west12", "Turin", "Italy", "Europe", 45.1, 7.7, { name: "Turin" }),
    r("europe-southwest1", "Madrid", "Spain", "Europe", 40.4, -3.7, { name: "Madrid" }),
    r("europe-north1", "Finland", "Finland", "Europe", 60.6, 27.0, { name: "Finland" }),
    r("europe-north2", "Stockholm", "Sweden", "Europe", 59.3, 18.1, { name: "Stockholm" }),
    r("europe-central2", "Warsaw", "Poland", "Europe", 52.2, 21.0, { name: "Warsaw" }),
    r("me-west1", "Tel Aviv", "Israel", "Middle East", 32.1, 34.8, { name: "Tel Aviv" }),
    r("me-central1", "Doha", "Qatar", "Middle East", 25.3, 51.5, { name: "Doha" }),
    r("me-central2", "Dammam", "Saudi Arabia", "Middle East", 26.4, 50.1, { name: "Dammam" }),
    r("africa-south1", "Johannesburg", "South Africa", "Africa", -26.2, 28.0, { name: "Johannesburg" }),
    r("asia-south1", "Mumbai", "India", "Asia Pacific", 19.1, 72.9, { name: "Mumbai" }),
    r("asia-south2", "Delhi", "India", "Asia Pacific", 28.6, 77.2, { name: "Delhi" }),
    r("asia-southeast1", "Singapore", "Singapore", "Asia Pacific", 1.35, 103.8, { name: "Singapore" }),
    r("asia-southeast2", "Jakarta", "Indonesia", "Asia Pacific", -6.2, 106.8, { name: "Jakarta" }),
    r("asia-east1", "Taiwan", "Taiwan", "Asia Pacific", 24.1, 120.5, { name: "Taiwan" }),
    r("asia-east2", "Hong Kong", "Hong Kong", "Asia Pacific", 22.3, 114.2, { name: "Hong Kong" }),
    r("asia-northeast1", "Tokyo", "Japan", "Asia Pacific", 35.7, 139.7, { name: "Tokyo" }),
    r("asia-northeast2", "Osaka", "Japan", "Asia Pacific", 34.7, 135.5, { name: "Osaka" }),
    r("asia-northeast3", "Seoul", "South Korea", "Asia Pacific", 37.6, 127.0, { name: "Seoul" }),
    r("australia-southeast1", "Sydney", "Australia", "Asia Pacific", -33.9, 151.2, { name: "Sydney" }),
    r("australia-southeast2", "Melbourne", "Australia", "Asia Pacific", -37.8, 145.0, { name: "Melbourne" }),
  ],
};

export const regionInfo = (provider, code) => REGION_LIST[provider]?.find((x) => x.code === code) || null;
export const regionLabel = (provider, code) => {
  const x = regionInfo(provider, code);
  return x ? `${x.city}${x.city === x.country ? "" : `, ${x.country}`}` : code;
};

// Great-circle distance in km, for "nearest region" matching.
export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180, R = 6371;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function nearestRegion(provider, point, available) {
  const list = (REGION_LIST[provider] || []).filter((x) => !available || available.includes(x.code));
  let best = null;
  for (const x of list) { const d = distanceKm(point, x); if (!best || d < best.d) best = { ...x, d }; }
  return best;
}

// Usage-type prefixes AWS uses for CloudFront request prices in each edge zone.
const CF_PREFIX = { "United States": "US", Canada: "CA", Europe: "EU", "Asia Pacific": "AP", Japan: "JP", Australia: "AU", "South America": "SA", India: "IN", "Middle East": "ME", "South Africa": "ZA" };

// Swap the default (India) region inside a meter's live spec for another region.
export function retarget(provider, live, region) {
  if (!live || !region) return live;
  let s = JSON.stringify(live);
  if (provider === "aws") {
    s = s.split('"ap-south-1"').join(JSON.stringify(region.code));
    if (live.service === "AmazonCloudFront" && region.cf) {
      s = s.split('"value":"India"').join(`"value":${JSON.stringify(region.cf)}`).split("^IN-Requests").join(`^${CF_PREFIX[region.cf] || "US"}-Requests`);
    }
  } else if (provider === "azure") {
    s = s.split("armRegionName eq 'centralindia'").join(`armRegionName eq '${region.code}'`);
  } else if (provider === "gcp") {
    s = s.split('"asia-south1"').join(JSON.stringify(region.code)).split('"regionName":"Mumbai"').join(`"regionName":${JSON.stringify(region.name || region.city)}`);
  }
  return JSON.parse(s);
}
