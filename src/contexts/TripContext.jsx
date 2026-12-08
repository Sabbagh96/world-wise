import { createContext, useContext, useReducer } from "react";
import { createAiPlan, fetchFallbackHotels, fetchHotels, fetchNearbyPlaces, geocodeLocation } from "../services/travelApi";

const TripContext = createContext();

const initialState = {
  selectedLocation: null,
  searchResults: [],
  nearbyPlaces: [],
  hotels: [],
  savedHotel: null,
  savedPlaces: [],
  itinerary: null,
  isLoading: false,
  isLoadingPlaces: false,
  isLoadingHotels: false,
  isGeneratingPlan: false,
  error: "",
};

function reducer(state, action) {
  switch (action.type) {
    case "search/loading": return { ...state, isLoading: true, error: "" };
    case "search/loaded": return { ...state, isLoading: false, searchResults: action.payload };
    case "location/selected": return { ...state, selectedLocation: action.payload, searchResults: [], nearbyPlaces: [], hotels: [], itinerary: null };
    case "places/loading": return { ...state, isLoadingPlaces: true, error: "" };
    case "places/loaded": return { ...state, isLoadingPlaces: false, nearbyPlaces: action.payload };
    case "hotels/loading": return { ...state, isLoadingHotels: true, error: "" };
    case "hotels/loaded": return { ...state, isLoadingHotels: false, hotels: action.payload };
    case "hotel/saved": return { ...state, savedHotel: action.payload };
    case "place/saved":
      return state.savedPlaces.some((place) => place.id === action.payload.id)
        ? state
        : { ...state, savedPlaces: [...state.savedPlaces, action.payload] };
    case "plan/loading": return { ...state, isGeneratingPlan: true, error: "" };
    case "plan/loaded": return { ...state, isGeneratingPlan: false, itinerary: action.payload };
    case "rejected": return { ...state, isLoading: false, isLoadingPlaces: false, isLoadingHotels: false, isGeneratingPlan: false, error: action.payload };
    case "error/cleared": return { ...state, error: "" };
    default: throw new Error("Unknown trip action");
  }
}

function TripProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  async function searchLocations(query) {
    dispatch({ type: "search/loading" });
    try {
      const results = await geocodeLocation(query);
      dispatch({ type: "search/loaded", payload: results });
      return results;
    } catch (error) {
      dispatch({ type: "rejected", payload: error.message });
      return [];
    }
  }

  function selectLocation(location) {
    dispatch({ type: "location/selected", payload: location });
  }

  async function loadPlaces(location) {
    dispatch({ type: "places/loading" });
    try {
      const places = await fetchNearbyPlaces(location);
      dispatch({ type: "places/loaded", payload: places });
      return places;
    } catch (error) {
      dispatch({ type: "rejected", payload: error.message });
      return [];
    }
  }

  async function loadHotels(location, dates = {}) {
    dispatch({ type: "hotels/loading" });
    const fallback = await fetchFallbackHotels(location).catch(() => []);
    if (fallback.length) {
      dispatch({ type: "hotels/loaded", payload: fallback });
    }
    try {
      const liveHotels = await fetchHotels({ ...location, ...dates });
      if (liveHotels.length) {
        dispatch({ type: "hotels/loaded", payload: liveHotels });
        return liveHotels;
      }
      if (!fallback.length) dispatch({ type: "hotels/loaded", payload: [] });
      return fallback;
    } catch (error) {
      if (!fallback.length) dispatch({ type: "rejected", payload: error.message });
      return fallback;
    }
  }

  async function prepareDestination(query, dates = {}) {
    const results = await searchLocations(query);
    const location = results[0];
    if (!location) return null;
    selectLocation(location);
    // Public OpenStreetMap services are deliberately queried one at a time.
    const places = await loadPlaces(location);
    // Hotel suggestions load in the background and never block AI generation.
    loadHotels(location, dates);
    return { location, places, hotels: [] };
  }

  async function generatePlan(settings, liveData) {
    dispatch({ type: "plan/loading" });
    try {
      const plan = await createAiPlan({ settings, ...liveData, selectedHotel: state.savedHotel, savedPlaces: state.savedPlaces });
      dispatch({ type: "plan/loaded", payload: plan });
      return plan;
    } catch (error) {
      dispatch({ type: "rejected", payload: error.message });
      return null;
    }
  }

  function saveHotel(hotel) { dispatch({ type: "hotel/saved", payload: hotel }); }
  function savePlace(place) { dispatch({ type: "place/saved", payload: place }); }
  function clearError() { dispatch({ type: "error/cleared" }); }

  return (
    <TripContext.Provider value={{ ...state, searchLocations, selectLocation, loadPlaces, loadHotels, prepareDestination, generatePlan, saveHotel, savePlace, clearError }}>
      {children}
    </TripContext.Provider>
  );
}

function useTrip() {
  const context = useContext(TripContext);
  if (context === undefined) throw new Error("TripContext was used outside TripProvider");
  return context;
}

export { TripProvider, useTrip };
