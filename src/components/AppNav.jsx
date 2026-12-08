import { NavLink } from "react-router-dom";
import styles from "./AppNav.module.css";

function AppNav() {
  return (
    <nav className={styles.nav}>
      <ul>
        <li>
          <NavLink to="cities">Cities</NavLink>
        </li>
        <li>
          <NavLink to="countries">Countries</NavLink>
        </li>
        <li>
          <NavLink to="planner">Planner</NavLink>
        </li>
        <li>
          <NavLink to="hotels">Hotels</NavLink>
        </li>
        <li>
          <NavLink to="chat">Chat</NavLink>
        </li>
      </ul>
    </nav>
  );
}

export default AppNav;
