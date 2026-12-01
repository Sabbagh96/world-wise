import styles from "./TripPlanner.module.css";

function Itinerary({ itinerary }) {
  if (!itinerary) return <div className={styles.hint}>Search a destination and Gemini will organize the live results into a day-by-day plan.</div>;

  return (
    <section className={styles.itinerary}>
      <div className={styles.summary}><span>AI GENERATED</span><h3>{itinerary.summary}</h3></div>
      {itinerary.days?.map((day) => (
        <article key={day.day}>
          <h3>Day {day.day}</h3>
          <div>{day.activities?.map((activity, index) => (
            <div className={styles.activity} key={`${day.day}-${activity.time}-${index}`}>
              <time>{activity.time}</time>
              <span><strong>{activity.name}</strong><small>{activity.note}</small></span>
              <b>{activity.price == null ? "Price unavailable" : `Est. $${activity.price}`}</b>
            </div>
          ))}</div>
        </article>
      ))}
      {itinerary.warnings?.length > 0 && <div className={styles.warnings}><strong>Check before booking</strong>{itinerary.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div>}
    </section>
  );
}

export default Itinerary;
