import { useState } from "react";
import { useCities } from "../contexts/CitiesContext";
import { useTrip } from "../contexts/TripContext";
import styles from "./MapSearch.module.css";
import { countryCodeToFlag } from "../utils/flags";

function countryCodeToEmoji(code) {
  if (!code) return "📍";
  return String.fromCodePoint(...code.toUpperCase().split("").map((letter) => 127397 + letter.charCodeAt()));
}

function MapSearch() {
  const [query, setQuery] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { createCity } = useCities();
  const { selectedLocation, searchResults, isLoading, error, searchLocations, selectLocation, loadPlaces, loadHotels } = useTrip();

  function handleSubmit(event) {
    event.preventDefault();
    if (query.trim().length >= 2) searchLocations(query);
  }

  function chooseLocation(location) {
    selectLocation(location);
    setQuery(location.formatted);
    loadPlaces(location);
    loadHotels(location);
  }

  async function addToCities() {
    if (!selectedLocation) return;
    setIsSaving(true);
    await createCity({
      cityName: selectedLocation.name,
      country: selectedLocation.country,
      emoji: countryCodeToFlag(selectedLocation.countryCode),
      date: new Date().toISOString(),
      notes: "Added from map search",
      position: { lat: selectedLocation.lat, lng: selectedLocation.lng },
    });
    setIsSaving(false);
  }

  return (
    <div className={styles.searchBox}>
      <form onSubmit={handleSubmit}>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a city or destination..." />
        <button disabled={isLoading}>{isLoading ? "..." : "Search"}</button>
      </form>
      {searchResults.length > 0 && (
        <ul>{searchResults.map((result) => <li key={result.id}><button onClick={() => chooseLocation(result)}><strong>{result.name}</strong><span>{result.formatted}</span></button></li>)}</ul>
      )}
      {selectedLocation && (
        <div className={styles.selected}>
          <span><strong>{selectedLocation.name}</strong><small>{selectedLocation.country}</small></span>
          <button onClick={addToCities} disabled={isSaving}>{isSaving ? "Saving..." : "+ Add to cities"}</button>
        </div>
      )}
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}

export default MapSearch;
