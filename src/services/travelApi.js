async function request(path, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(path, { ...options, signal: controller.signal });
  } catch (error) {
    if (error.name === "AbortError") throw new Error("The travel service took too long to respond.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The travel service is unavailable.");
  return data;
}

export function geocodeLocation(query) {
  return request(`/api/geocode?q=${encodeURIComponent(query)}`);
}

export function fetchNearbyPlaces({ lat, lng }) {
  return request(`/api/places?lat=${lat}&lng=${lng}`);
}

export function fetchHotels({ lat, lng, checkIn, checkOut, adults = 1, name, country }) {
  const params = new URLSearchParams({ lat, lng, adults });
  if (checkIn) params.set("checkIn", checkIn);
  if (checkOut) params.set("checkOut", checkOut);
  if (name) params.set("name", name);
  if (country) params.set("country", country);
  return request(`/api/hotels?${params}`, {}, 20000);
}

export async function fetchFallbackHotels(location) {
  const response = await fetch("/data/hotels.json");
  if (!response.ok) return [];
  const hotels = await response.json();
  const city = String(location.name || "").toLowerCase();
  const country = String(location.country || "").toLowerCase();
  const cityMatches = hotels.filter((hotel) => hotel.city.toLowerCase() === city);
  const matches = cityMatches.length
    ? cityMatches
    : hotels.filter((hotel) => hotel.country.toLowerCase() === country);
  return matches
    .slice(0, 6)
    .map((hotel) => ({ ...hotel, source: "Curated demo data", isEstimate: true }));
}

export function sendChatMessage(message, context) {
  return request("/api/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, context }),
  });
}

export function createAiPlan(input) {
  return request("/api/ai/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}
