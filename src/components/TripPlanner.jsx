import { useState } from "react";
import { useTrip } from "../contexts/TripContext";
import HotelItem from "./HotelItem";
import Itinerary from "./Itinerary";
import styles from "./TripPlanner.module.css";

function dateValue(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function TripPlanner() {
  const trip = useTrip();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [settings, setSettings] = useState({ destination: trip.selectedLocation?.name || "Paris", checkIn: dateValue(7), checkOut: dateValue(10), travelers: 2, budget: 900, interests: "culture, food and local experiences" });

  function updateField(event) {
    const { name, value } = event.target;
    setSettings((current) => ({ ...current, [name]: ["travelers", "budget"].includes(name) ? Number(value) : value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const liveData = await trip.prepareDestination(settings.destination, { checkIn: settings.checkIn, checkOut: settings.checkOut, adults: settings.travelers });
      if (liveData) await trip.generatePlan(settings, liveData);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.planner}>
      <header><span>AI TRIP PLANNER</span><h2>Build your trip from live places</h2><p>Gemini arranges API results; it is not allowed to invent availability or prices.</p></header>
      <form onSubmit={handleSubmit} className={`${styles.form} ${isSubmitting ? styles.generating : ""}`} aria-busy={isSubmitting}>
        <fieldset disabled={isSubmitting}>
        <label>Destination<input name="destination" value={settings.destination} onChange={updateField} /></label>
        <label>Check in<input name="checkIn" type="date" value={settings.checkIn} onChange={updateField} /></label>
        <label>Check out<input name="checkOut" type="date" min={settings.checkIn} value={settings.checkOut} onChange={updateField} /></label>
        <label>Travelers<input name="travelers" type="number" min="1" max="8" value={settings.travelers} onChange={updateField} /></label>
        <label>Budget ($)<input name="budget" type="number" min="100" value={settings.budget} onChange={updateField} /></label>
        <label className={styles.wide}>Interests<input name="interests" value={settings.interests} onChange={updateField} /></label>
        <button disabled={isSubmitting}>{isSubmitting ? <><span className={styles.spinner} />Generating...</> : "Generate"}</button>
        </fieldset>
      </form>
      {trip.error && <p className={styles.error}>{trip.error}</p>}
      {trip.hotels.length > 0 && (
        <section className={styles.hotelSuggestions}>
          <div><h3>Stay suggestions</h3><span>Live API results</span></div>
          <ul>{trip.hotels.slice(0, 3).map((hotel) => <HotelItem compact hotel={hotel} isSaved={trip.savedHotel?.id === hotel.id} onSave={trip.saveHotel} key={hotel.id} />)}</ul>
        </section>
      )}
      <Itinerary itinerary={trip.itinerary} />
    </div>
  );
}

export default TripPlanner;
