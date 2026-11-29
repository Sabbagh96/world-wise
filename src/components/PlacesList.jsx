import PlaceItem from "./PlaceItem";
import { useTrip } from "../contexts/TripContext";
import styles from "./PlacesList.module.css";

function PlacesList({ places }) {
  const { savedPlaces, savePlace, isLoadingPlaces } = useTrip();
  if (isLoadingPlaces) return <p className={styles.status}>Loading real places...</p>;
  if (!places.length) return <p className={styles.status}>No live place results loaded yet.</p>;
  return (
    <div className={styles.wrapper}>
      <div className={styles.heading}><h6>Popular nearby places</h6><span>LIVE</span></div>
      <ul className={styles.list}>{places.map((place) => <PlaceItem place={place} isSaved={savedPlaces.some((item) => item.id === place.id)} onSave={savePlace} key={place.id} />)}</ul>
      <p className={styles.note}>Admission costs in the generated plan are estimates; verify before booking.</p>
    </div>
  );
}

export default PlacesList;
