import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useCities } from "../contexts/CitiesContext";
import BackButton from "./BackButton";
import styles from "./City.module.css";
import Spinner from "./Spinner";
import PlacesList from "./PlacesList";
import { useTrip } from "../contexts/TripContext";
import { countryCodeToFlag } from "../utils/flags";

const formatDate = (date) =>
  new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
  }).format(new Date(date));

function City() {
  const { id } = useParams();
  const { getCity, currentCity, isLoading } = useCities();
  const { nearbyPlaces, selectLocation, loadPlaces } = useTrip();

  useEffect(
    function () {
      getCity(id);
    },
    [id, getCity]
  );

  const { cityName, emoji, date, notes } = currentCity;

  useEffect(
    function () {
      if (!currentCity.id) return;
      const location = {
        id: `city-${currentCity.id}`,
        name: currentCity.cityName,
        country: currentCity.country,
        lat: Number(currentCity.position.lat),
        lng: Number(currentCity.position.lng),
        formatted: `${currentCity.cityName}, ${currentCity.country}`,
      };
      selectLocation(location);
      loadPlaces(location);
    },
    // Context actions intentionally run only when the selected city changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentCity.id]
  );

  if (isLoading) return <Spinner />;

  return (
    <div className={styles.city}>
      <div className={styles.row}>
        <h6>City name</h6>
        <h3>
          <span>{countryCodeToFlag(emoji)}</span> {cityName}
        </h3>
      </div>

      <div className={styles.row}>
        <h6>You went to {cityName} on</h6>
        <p>{formatDate(date || null)}</p>
      </div>

      {notes && (
        <div className={styles.row}>
          <h6>Your notes</h6>
          <p>{notes}</p>
        </div>
      )}

      <PlacesList places={nearbyPlaces} />

      <div className={styles.row}>
        <h6>Learn more</h6>
        <a
          href={`https://en.wikipedia.org/wiki/${cityName}`}
          target="_blank"
          rel="noreferrer"
        >
          Check out {cityName} on Wikipedia &rarr;
        </a>
      </div>

      <div>
        <BackButton />
      </div>
    </div>
  );
}

export default City;
