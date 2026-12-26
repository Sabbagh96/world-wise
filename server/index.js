import "dotenv/config";
import express from "express";

const app = express();
const port = Number(process.env.API_PORT) || 9001;

app.use(express.json({ limit: "100kb" }));

function missing(service) {
  const error = new Error(`${service} is not configured. Add its key to .env.`);
  error.status = 503;
  return error;
}

async function getJson(url, options = {}, timeoutMs = 30000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: options.signal || controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data?.error?.message || data?.errors?.[0]?.detail || `External API failed (${response.status})`);
      error.status = response.status;
      throw error;
    }
    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      const timeoutError = new Error("The external travel data service timed out. Try again shortly.");
      timeoutError.status = 504;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function placeFromFeature(feature) {
  const item = feature.properties || {};
  return {
    id: item.place_id,
    name: item.name || item.address_line1 || "Unnamed place",
    address: item.formatted || item.address_line2 || "",
    categories: item.categories || [],
    lat: Number(item.lat),
    lng: Number(item.lon),
    distance: item.distance || null,
    website: item.website || null,
  };
}

function placeFromOsm(item) {
  const tags = item.tags || {};
  return {
    id: `osm-${item.type}-${item.id}`,
    name: tags.name || tags["name:en"] || "Unnamed place",
    address: [tags["addr:housenumber"], tags["addr:street"], tags["addr:city"]].filter(Boolean).join(" ") || tags.description || "OpenStreetMap location",
    categories: [tags.tourism || tags.historic || "point_of_interest"],
    lat: Number(item.lat ?? item.center?.lat),
    lng: Number(item.lon ?? item.center?.lon),
    distance: null,
    website: tags.website || tags["contact:website"] || null,
    rating: tags.stars || null,
  };
}

const cache = new Map();
async function cached(key, ttl, loader) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.time < ttl) return hit.value;
  const value = await loader();
  cache.set(key, { time: Date.now(), value });
  return value;
}

async function overpass(query, cacheKey) {
  return cached(cacheKey, 15 * 60 * 1000, async () => {
    const body = new URLSearchParams({ data: query });
    const endpoints = [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.private.coffee/api/interpreter",
    ];
    let lastError;
    for (const endpoint of endpoints) {
      try {
        return await getJson(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "WorldWisePortfolio/1.0" },
          body,
        }, 10000);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  });
}

async function wikipediaImage(query) {
  const params = new URLSearchParams({ action: "query", generator: "search", gsrsearch: query, gsrlimit: "1", prop: "pageimages", piprop: "thumbnail", pithumbsize: "480", format: "json", origin: "*" });
  try {
    const data = await getJson(`https://en.wikipedia.org/w/api.php?${params}`);
    return Object.values(data.query?.pages || {})[0]?.thumbnail?.source || null;
  } catch {
    return null;
  }
}

async function wikipediaNearbyPlaces(lat, lng) {
  const params = new URLSearchParams({
    action: "query",
    generator: "geosearch",
    ggsprimary: "all",
    ggsnamespace: "0",
    ggsradius: "10000",
    ggscoord: `${lat}|${lng}`,
    ggslimit: "12",
    prop: "coordinates|description|pageimages",
    piprop: "thumbnail",
    pithumbsize: "400",
    format: "json",
    origin: "*",
  });
  const data = await cached(
    `wikipedia:${Number(lat).toFixed(3)}:${Number(lng).toFixed(3)}`,
    60 * 60 * 1000,
    () => getJson(`https://en.wikipedia.org/w/api.php?${params}`, {}, 8000)
  );
  return Object.values(data.query?.pages || {})
    .map((page) => ({
      id: `wikipedia-${page.pageid}`,
      name: page.title,
      address: page.description || "Popular place near this destination",
      categories: ["wikipedia_landmark"],
      lat: Number(page.coordinates?.[0]?.lat),
      lng: Number(page.coordinates?.[0]?.lon),
      distance: null,
      website: `https://en.wikipedia.org/?curid=${page.pageid}`,
      image: page.thumbnail?.source || null,
      source: "Wikipedia nearby",
    }))
    .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
}

app.get("/api/health", (request, response) => {
  response.json({
    geoapify: Boolean(process.env.GEOAPIFY_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY),
    amadeus: Boolean(process.env.AMADEUS_API_KEY && process.env.AMADEUS_API_SECRET),
    xotelo: Boolean(process.env.XOTELO_API_KEY),
  });
});

app.get("/api/geocode", async (request, response, next) => {
  try {
    const query = String(request.query.q || "").trim();
    if (query.length < 2) return response.status(400).json({ error: "Enter at least 2 characters." });
    if (process.env.GEOAPIFY_API_KEY) {
      const params = new URLSearchParams({ text: query, format: "json", limit: "5", apiKey: process.env.GEOAPIFY_API_KEY });
      const data = await getJson(`https://api.geoapify.com/v1/geocode/search?${params}`);
      return response.json((data.results || []).map((item) => ({ id: item.place_id, name: item.city || item.name || item.address_line1, country: item.country || "", countryCode: item.country_code || "", formatted: item.formatted, lat: Number(item.lat), lng: Number(item.lon), type: item.result_type })));
    }
    const params = new URLSearchParams({ q: query, limit: "5", lang: "en" });
    const data = await cached(`photon:${query.toLowerCase()}`, 60 * 60 * 1000, () => getJson(`https://photon.komoot.io/api?${params}`, { headers: { "User-Agent": "WorldWisePortfolio/1.0" } }));
    response.json((data.features || []).map((feature) => {
      const item = feature.properties || {};
      return { id: `${item.osm_type}-${item.osm_id}`, name: item.city || item.name || item.county, country: item.country || "", countryCode: item.countrycode || "", formatted: [item.name, item.city, item.country].filter(Boolean).join(", "), lat: Number(feature.geometry.coordinates[1]), lng: Number(feature.geometry.coordinates[0]), type: item.type };
    }));
  } catch (error) { next(error); }
});

app.get("/api/places", async (request, response, next) => {
  try {
    const lat = Number(request.query.lat);
    const lng = Number(request.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return response.status(400).json({ error: "Valid coordinates are required." });
    if (process.env.GEOAPIFY_API_KEY) {
      const params = new URLSearchParams({ categories: "tourism,entertainment.museum,entertainment.culture,natural", filter: `circle:${lng},${lat},12000`, bias: `proximity:${lng},${lat}`, limit: "12", apiKey: process.env.GEOAPIFY_API_KEY });
      const data = await getJson(`https://api.geoapify.com/v2/places?${params}`);
      return response.json((data.features || []).map(placeFromFeature));
    }
    const query = `[out:json][timeout:20];nwr(around:12000,${lat},${lng})[name][tourism~"attraction|museum|gallery|viewpoint|zoo|theme_park"];out center 20;`;
    let places = [];
    try {
      const data = await overpass(query, `places:${lat.toFixed(3)}:${lng.toFixed(3)}`);
      places = (data.elements || []).map(placeFromOsm).filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng)).slice(0, 12);
    } catch {
      // Wikipedia below is a fast read-only fallback for overloaded public OSM servers.
    }
    if (!places.length) places = await wikipediaNearbyPlaces(lat, lng);
    response.json(places);
  } catch (error) { next(error); }
});

function isoDay(offset = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function distanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function xotelo(path, params) {
  const url = new URL(`https://xotelo-hotel-prices.p.rapidapi.com${path}`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const data = await getJson(url.toString(), {
    headers: {
      "X-RapidAPI-Key": process.env.XOTELO_API_KEY,
      "X-RapidAPI-Host": "xotelo-hotel-prices.p.rapidapi.com",
    },
  }, 9000);
  return data;
}

async function xoteloPrice(hotelKey, checkIn, checkOut, adults) {
  try {
    const data = await xotelo("/api/rates", { hotel_key: hotelKey, chk_in: checkIn, chk_out: checkOut, adults: String(adults), rooms: "1", currency: "USD" });
    const rates = (data.result?.rates || []).filter((rate) => Number(rate.rate) > 0);
    if (!rates.length) return null;
    const best = rates.reduce((low, rate) => (Number(rate.rate) < Number(low.rate) ? rate : low));
    return { price: Number(best.rate), currency: data.result?.currency || "USD", provider: best.name || best.code || "live offer" };
  } catch {
    return null;
  }
}

async function xoteloHotels({ name, country, lat, lng, checkIn, checkOut, adults }) {
  const query = [name, country].filter(Boolean).join(" ").trim();
  if (query.length < 2) return [];
  const search = await xotelo("/api/search", { query });
  const locations = search.result?.list || search.result?.locations || [];
  const location = locations.find((item) => String(item.key || "").startsWith("g")) || locations[0];
  if (!location?.key) return [];
  const list = await xotelo("/api/list", { location_key: location.key, limit: "30" });
  const numericLat = Number(lat);
  const numericLng = Number(lng);
  const hotels = (list.result?.list || [])
    .filter((hotel) => Number.isFinite(Number(hotel.geo?.latitude)) && Number.isFinite(Number(hotel.geo?.longitude)))
    .map((hotel) => ({
      id: hotel.key,
      key: hotel.key,
      name: hotel.name,
      address: hotel.accommodation_type || "Hotel",
      lat: Number(hotel.geo.latitude),
      lng: Number(hotel.geo.longitude),
      rating: hotel.review_summary?.rating || null,
      image: hotel.image || null,
      website: hotel.url || null,
      distance: Number.isFinite(numericLat) && Number.isFinite(numericLng)
        ? Math.round(distanceKm(numericLat, numericLng, Number(hotel.geo.latitude), Number(hotel.geo.longitude)) * 10) / 10
        : null,
      source: "Tripadvisor via xotelo",
    }))
    .sort((a, b) => (a.distance ?? 999) - (b.distance ?? 999))
    .slice(0, 6);
  return Promise.all(hotels.map(async (hotel) => {
    const offer = await xoteloPrice(hotel.key, checkIn, checkOut, adults);
    return offer ? { ...hotel, price: offer.price, currency: offer.currency, room: `${checkIn} to ${checkOut} · ${offer.provider}` } : hotel;
  }));
}

let token;
let tokenExpiry = 0;
async function amadeusToken() {
  if (!process.env.AMADEUS_API_KEY || !process.env.AMADEUS_API_SECRET) throw missing("Amadeus");
  if (token && Date.now() < tokenExpiry) return token;
  const body = new URLSearchParams({ grant_type: "client_credentials", client_id: process.env.AMADEUS_API_KEY, client_secret: process.env.AMADEUS_API_SECRET });
  const data = await getJson("https://test.api.amadeus.com/v1/security/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  token = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return token;
}

async function amadeusHotels({ lat, lng, checkIn, checkOut, adults }) {
  const accessToken = await amadeusToken();
  const headers = { Authorization: `Bearer ${accessToken}` };
  const listParams = new URLSearchParams({ latitude: lat, longitude: lng, radius: "20", radiusUnit: "KM", hotelSource: "ALL" });
  const list = await getJson(`https://test.api.amadeus.com/v1/reference-data/locations/hotels/by-geocode?${listParams}`, { headers });
  const ids = (list.data || []).slice(0, 15).map((hotel) => hotel.hotelId);
  if (!ids.length) return [];
  const offerParams = new URLSearchParams({ hotelIds: ids.join(","), adults, checkInDate: checkIn, checkOutDate: checkOut, roomQuantity: "1", bestRateOnly: "true" });
  const offers = await getJson(`https://test.api.amadeus.com/v3/shopping/hotel-offers?${offerParams}`, { headers });
  return Promise.all((offers.data || []).map(async (item) => ({ id: item.hotel.hotelId, name: item.hotel.name, lat: item.hotel.latitude, lng: item.hotel.longitude, rating: item.hotel.rating || null, price: item.offers?.[0]?.price?.total || null, currency: item.offers?.[0]?.price?.currency || null, room: item.offers?.[0]?.room?.description?.text || null, image: await wikipediaImage(`${item.hotel.name} hotel`), source: "Amadeus test data" })));
}

app.get("/api/hotels", async (request, response, next) => {
  try {
    const { lat, lng, name = "", country = "", adults = "1" } = request.query;
    const checkIn = request.query.checkIn || isoDay(1);
    const checkOut = request.query.checkOut || isoDay(3);
    if (process.env.XOTELO_API_KEY) {
      try {
        const liveHotels = await xoteloHotels({ name, country, lat, lng, checkIn, checkOut, adults });
        if (liveHotels.length) return response.json(liveHotels);
      } catch (error) {
        console.error("xotelo hotels failed:", error.message);
      }
    }
    if (process.env.AMADEUS_API_KEY && process.env.AMADEUS_API_SECRET && checkIn && checkOut) return response.json(await amadeusHotels({ lat, lng, checkIn, checkOut, adults }));
    let hotels;
    if (process.env.GEOAPIFY_API_KEY) {
      const params = new URLSearchParams({ categories: "accommodation.hotel", filter: `circle:${lng},${lat},12000`, bias: `proximity:${lng},${lat}`, limit: "10", apiKey: process.env.GEOAPIFY_API_KEY });
      const data = await getJson(`https://api.geoapify.com/v2/places?${params}`);
      hotels = (data.features || []).map(placeFromFeature);
    } else {
      const query = `[out:json][timeout:20];nwr(around:12000,${lat},${lng})[name][tourism~"hotel|hostel|guest_house|apartment"];out center 15;`;
      const data = await overpass(query, `hotels:${Number(lat).toFixed(3)}:${Number(lng).toFixed(3)}`);
      hotels = (data.elements || []).map(placeFromOsm).filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng)).slice(0, 10);
    }
    response.json(await Promise.all(hotels.map(async (hotel) => ({ ...hotel, price: null, currency: null, rating: hotel.rating || null, image: await wikipediaImage(`${hotel.name} hotel`), source: process.env.GEOAPIFY_API_KEY ? "Geoapify" : "OpenStreetMap" }))));
  } catch (error) { next(error); }
});

async function gemini(prompt, json = false, maxOutputTokens = 800) {
  if (!process.env.GEMINI_API_KEY) throw missing("Gemini");
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const request = () => getJson(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.35, maxOutputTokens, ...(json ? { responseMimeType: "application/json" } : {}) } }) }, 60000);
  let data;
  try {
    data = await request();
  } catch (error) {
    if (!error.message.toLowerCase().includes("high demand")) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    data = await request();
  }
  return data.candidates?.[0]?.content?.parts?.map((part) => part.text).join("") || "No answer returned.";
}

app.post("/api/ai/chat", async (request, response, next) => {
  try {
    const message = String(request.body.message || "").trim();
    if (!message) return response.status(400).json({ error: "A message is required." });
    const context = JSON.stringify(request.body.context || {}).slice(0, 12000);
    response.json({ answer: await gemini(`You are WorldWise, a concise travel assistant. Use the supplied live context. Never invent prices, opening times, ratings, or availability. Context: ${context}\nUser: ${message}`) });
  } catch (error) { next(error); }
});

app.post("/api/ai/plan", async (request, response, next) => {
  try {
    const input = JSON.stringify(request.body).slice(0, 18000);
    const raw = await gemini(`Create a practical destination-specific itinerary. For attractions, prioritize the exact named places supplied in nearbyPlaces and never replace them with generic phrases such as "local culture". Include 3 to 5 activities per day when enough places exist. Food activities may use your general knowledge, but name a specific local dish or market and clearly label it as a suggestion. price must be an approximate per-person cost in USD when reasonably estimable, otherwise null; say "Estimated cost" in the note and never present it as a live ticket price. Stay within the supplied budget. Return only JSON {"summary":"string","days":[{"day":1,"activities":[{"time":"09:00","name":"Exact attraction, restaurant, market or dish name","note":"Why visit and whether cost is estimated","price":number|null}]}],"warnings":["Verify estimated prices and opening hours before booking"]}. Input: ${input}`, true, 1600);
    response.json(JSON.parse(raw));
  } catch (error) { next(error); }
});

app.use((error, request, response, next) => {
  console.error(error.message);
  response.status(error.status || 500).json({ error: error.message || "Unexpected server error." });
});

if (!process.env.VERCEL) {
  app.listen(port, () => console.log(`WorldWise API running on http://localhost:${port}`));
}

export default app;
