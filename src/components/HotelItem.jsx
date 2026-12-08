import styles from "./Hotels.module.css";

function HotelItem({ hotel, isSaved, onSave, compact = false }) {
  return (
    <li className={`${styles.hotel} ${compact ? styles.compact : ""}`}>
      {hotel.image ? (
        <img src={hotel.image} alt={hotel.name} loading="lazy" />
      ) : (
        <div className={styles.imageFallback}>🏨</div>
      )}
      <div className={styles.details}>
        <span className={styles.source}>{hotel.source}</span>
        <strong>{hotel.name}</strong>
        <small>{hotel.address || hotel.room || "Room details unavailable"}</small>
        {hotel.rating && <span>⭐ {hotel.rating}</span>}
      </div>
      <div className={styles.action}>
        {hotel.price ? (
          <>
            <strong>{hotel.currency} {hotel.price}</strong>
            <span>{hotel.isEstimate ? "estimated per night" : "available offer"}</span>
          </>
        ) : (
          <>
            <strong className={styles.noPrice}>Price unavailable</strong>
            <span>Live provider did not return an offer</span>
          </>
        )}
        <button disabled={isSaved} onClick={() => onSave(hotel)}>
          {isSaved ? "Selected" : "Choose"}
        </button>
      </div>
    </li>
  );
}

export default HotelItem;
