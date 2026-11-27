import styles from "./CountryItem.module.css";
import { countryCodeToFlag } from "../utils/flags";

function CountryItem({ country }) {
  return (
    <li className={styles.countryItem}>
      <span>{countryCodeToFlag(country.emoji)}</span>
      <span>{country.country}</span>
    </li>
  );
}

export default CountryItem;
