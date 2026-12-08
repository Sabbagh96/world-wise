import fs from "node:fs/promises";
import path from "node:path";

const COUNTRIES = [
  "Egypt",
  "France",
  "United Kingdom",
  "Italy",
  "Spain",
  "Germany",
  "Netherlands",
  "Greece",
  "Austria",
  "Portugal",
  "Turkey",
  "United Arab Emirates",
  "Saudi Arabia",
  "Morocco",
  "United States",
  "Canada",
  "Mexico",
  "Brazil",
  "Argentina",
  "Japan",
  "South Korea",
  "Thailand",
  "Singapore",
  "Indonesia",
  "India",
  "Australia",
  "South Africa",
];

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=500&q=75",
  "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=500&q=75",
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=500&q=75",
  "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=500&q=75",
  "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=500&q=75",
  "https://images.unsplash.com/photo-1568084680786-a84f91d1153c?auto=format&fit=crop&w=500&q=75",
];

const CURRENCY_BY_COUNTRY = {
  "United Kingdom": "GBP",
  France: "EUR",
  Italy: "EUR",
  Spain: "EUR",
  Germany: "EUR",
  Netherlands: "EUR",
  Greece: "EUR",
  Austria: "EUR",
  Portugal: "EUR",
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function queryOverpass(query) {
  let lastError;
  for (const url of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=UTF-8",
          "User-Agent": "WorldWise-Hotel-Fetcher/1.0",
        },
        body: query,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${url}`);
      }

      return await res.json();
    } catch (err) {
      lastError = err;
      await sleep(1000);
    }
  }
  throw lastError;
}

async function fetchCountryHotels(country) {
  const query = `
    [out:json][timeout:120];
    area["name"="${country}"]["admin_level"="2"]->.searchArea;
    (
      node["tourism"="hotel"](area.searchArea);
      way["tourism"="hotel"](area.searchArea);
      relation["tourism"="hotel"](area.searchArea);
    );
    out center tags;
  `;

  const data = await queryOverpass(query);
  const seenCoords = new Set();
  const hotels = [];

  for (const [idx, el] of (data.elements || []).entries()) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const tags = el.tags || {};
    const name = tags.name || tags["name:en"] || tags["name:ar"];

    if (typeof lat !== "number" || typeof lng !== "number" || !name) {
      continue;
    }

    const roundedLat = Number(lat.toFixed(4));
    const roundedLng = Number(lng.toFixed(4));
    const dedupeKey = `${name.toLowerCase()}|${roundedLat}|${roundedLng}`;
    if (seenCoords.has(dedupeKey)) continue;
    seenCoords.add(dedupeKey);

    const city =
      tags["addr:city"] ||
      tags["addr:suburb"] ||
      tags["addr:state"] ||
      tags["addr:province"] ||
      country;

    const street = [tags["addr:housenumber"], tags["addr:street"]]
      .filter(Boolean)
      .join(" ");
    const address = street ? `${street}, ${city}` : city;

    hotels.push({
      id: `osm-${el.type}-${el.id}`,
      city,
      country,
      name,
      address,
      lat: roundedLat,
      lng: roundedLng,
      rating: 4.3,
      price: 120,
      currency: CURRENCY_BY_COUNTRY[country] || "USD",
      image: FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length],
    });
  }

  return hotels;
}

async function main() {
  const allHotels = [];
  const globalIds = new Set();

  for (const country of COUNTRIES) {
    process.stdout.write(`Fetching ${country}... `);
    try {
      const list = await fetchCountryHotels(country);
      let added = 0;
      for (const hotel of list) {
        if (!globalIds.has(hotel.id)) {
          globalIds.add(hotel.id);
          allHotels.push(hotel);
          added++;
        }
      }
      console.log(`+${added} hotels (total: ${allHotels.length})`);
    } catch (err) {
      console.log(`skipped (${err.message})`);
    }

    await sleep(2000);
  }

  const outputPath = path.resolve(process.cwd(), "public", "hotels.json");
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, JSON.stringify(allHotels, null, 2), "utf8");

  console.log(`\nSaved ${allHotels.length} hotels to public/hotels.json`);
}

main();