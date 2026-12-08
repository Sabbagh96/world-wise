import { useState } from "react";
import { useTrip } from "../contexts/TripContext";
import { sendChatMessage } from "../services/travelApi";
import styles from "./TravelChat.module.css";

const suggestions = ["What should I visit first?", "Which hotel fits a small budget?", "Build a relaxed first day"];

function TravelChat() {
  const trip = useTrip();
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState([{ id: 1, role: "assistant", text: "Hi, I’m WorldWise AI. Search a city on the map, then ask me about its live places and hotels." }]);

  async function send(text) {
    const cleanMessage = text.trim();
    if (!cleanMessage || isSending) return;
    const id = Date.now();
    setMessages((current) => [...current, { id, role: "user", text: cleanMessage }]);
    setMessage("");
    setIsSending(true);
    try {
      const context = { location: trip.selectedLocation, places: trip.nearbyPlaces.slice(0, 12), hotels: trip.hotels.slice(0, 8), selectedHotel: trip.savedHotel, savedPlaces: trip.savedPlaces };
      const data = await sendChatMessage(cleanMessage, context);
      setMessages((current) => [...current, { id: id + 1, role: "assistant", text: data.answer }]);
    } catch (error) {
      setMessages((current) => [...current, { id: id + 1, role: "error", text: error.message }]);
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    send(message);
  }

  return (
    <div className={styles.chat}>
      <header><div className={styles.avatar}>✦</div><span><h2>WorldWise AI</h2><p>{trip.selectedLocation ? `Using live results for ${trip.selectedLocation.name}` : "Search a destination on the map first"}</p></span></header>
      <div className={styles.suggestions}>{suggestions.map((item) => <button onClick={() => send(item)} key={item}>{item}</button>)}</div>
      <div className={styles.messages}>{messages.map((item) => <div className={`${styles.message} ${styles[item.role]}`} key={item.id}>{item.text}</div>)}{isSending && <div className={`${styles.message} ${styles.assistant} ${styles.typing}`}>Thinking<span>...</span></div>}</div>
      <form onSubmit={handleSubmit}><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask in Arabic or English..." /><button disabled={isSending}>Send</button></form>
      <small className={styles.notice}>AI can make mistakes. Verify prices, opening hours and bookings.</small>
    </div>
  );
}

export default TravelChat;
