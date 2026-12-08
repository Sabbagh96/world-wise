import styles from "./PlacesList.module.css";

function PlaceItem({ place, isSaved, onSave }) {
  const category =
    place.categories
      ?.find((item) => item !== "tourism")
      ?.split(".")
      .pop()
      ?.replaceAll("_", " ") || "point of interest";

  return (
    <li className={styles.place}>
      {place.image ? (
        <img className={styles.placeImage} src={place.image} alt="" loading="lazy" />
      ) : (
        <div className={styles.pin}>●</div>
      )}
      <div className={styles.details}>
        <strong>{place.name}</strong>
        <span>{category} · {place.address}</span>
        {place.distance && <small>{Math.round(place.distance)} m away</small>}
      </div>
      <button disabled={isSaved} onClick={() => onSave(place)}>
        {isSaved ? "Added" : "+ Plan"}
      </button>
    </li>
  );
}

export default PlaceItem;
