import { useMemo, useState } from "react";
import { useTrip } from "../contexts/TripContext";
import HotelItem from "./HotelItem";
import styles from "./Hotels.module.css";

function dateValue(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function Hotels() {
  const trip = useTrip();
  const [destination, setDestination] = useState(trip.selectedLocation?.name || "Paris");
  const [checkIn, setCheckIn] = useState(dateValue(7));
  const [checkOut, setCheckOut] = useState(dateValue(10));
  const [adults, setAdults] = useState(2);
  const [sortBy, setSortBy] = useState("recommended");

  const hotels = useMemo(() => {
    const list = [...trip.hotels];
    if (sortBy === "price") list.sort((a, b) => (Number(a.price) || Infinity) - (Number(b.price) || Infinity));
    if (sortBy === "rating") list.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
    return list;
  }, [trip.hotels, sortBy]);

  async function handleSubmit(event) {
    event.preventDefault();
    await trip.prepareDestination(destination, { checkIn, checkOut, adults });
  }

  return (
    <div className={styles.hotelsPage}>
      <header><span>LIVE SEARCH</span><h2>Find a place to stay</h2><p>Real hotel names and locations. Prices appear only when Amadeus returns an offer.</p></header>
      <form className={styles.searchForm} onSubmit={handleSubmit}>
        <label>Destination<input value={destination} onChange={(event) => setDestination(event.target.value)} /></label>
        <label>Check in<input type="date" min={dateValue(0)} value={checkIn} onChange={(event) => setCheckIn(event.target.value)} /></label>
        <label>Check out<input type="date" min={checkIn} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} /></label>
        <label>Guests<input type="number" min="1" max="8" value={adults} onChange={(event) => setAdults(Number(event.target.value))} /></label>
        <button disabled={trip.isLoadingHotels || trip.isLoading}>{trip.isLoadingHotels || trip.isLoading ? "Searching..." : "Search hotels"}</button>
      </form>
      <div className={styles.toolbar}>
        <strong>{hotels.length} stays found</strong>
        <div><button className={sortBy === "recommended" ? styles.active : ""} onClick={() => setSortBy("recommended")}>Recommended</button><button className={sortBy === "price" ? styles.active : ""} onClick={() => setSortBy("price")}>Lowest price</button><button className={sortBy === "rating" ? styles.active : ""} onClick={() => setSortBy("rating")}>Rating</button></div>
      </div>
      {trip.error && <p className={styles.error}>{trip.error}</p>}
      <ul className={styles.list}>{hotels.map((hotel) => <HotelItem hotel={hotel} isSaved={trip.savedHotel?.id === hotel.id} onSave={trip.saveHotel} key={hotel.id} />)}</ul>
      {!trip.isLoadingHotels && hotels.length === 0 && <div className={styles.empty}>Search a destination to load real hotel results.</div>}
    </div>
  );
}

export default Hotels;
