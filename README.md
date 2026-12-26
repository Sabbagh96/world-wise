# WorldWise — travel diary with a real map

Pin the cities you visit on an interactive map, keep notes and dates for each one, search any place on earth, and ask the built-in assistant for a trip idea. A small Express API keeps the third-party keys on the server instead of in the browser bundle.


## Features

- Interactive map with Leaflet + OpenStreetMap, click anywhere to add a city
- City search and reverse geocoding through Geoapify
- Trip dates per city, notes, and a visited / not-visited counter
- AI trip assistant (Gemini) that suggests what to do in a city
- Live hotel prices: the six closest hotels to any destination, each with its cheapest current Tripadvisor rate (via xotelo), real ratings and photos
- Optional Amadeus test-environment room offers when you have their keys
- Express API with caching and per-service timeouts, so a slow provider never freezes the UI

## Stack

| Part | Tools |
| --- | --- |
| Frontend | React 18, Vite 4, React Router 6, react-leaflet, react-datepicker |
| API | Node + Express 5, dotenv |
| Services | Geoapify (geocoding), Google Gemini (assistant), Tripadvisor rates via xotelo (hotel prices), Amadeus (optional) |

## Run it locally

```bash
git clone https://github.com/Sabbagh96/world-wise.git
cd world-wise
npm install
cp .env.example .env      # add your keys
npm run dev:all           # Vite on :5173 + API on :9001
```

### Environment variables

```env
GEOAPIFY_API_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=
XOTELO_API_KEY=
AMADEUS_API_KEY=
AMADEUS_API_SECRET=
API_PORT=9001
```

Only `GEOAPIFY_API_KEY` and `GEMINI_API_KEY` are required. Add `XOTELO_API_KEY` (free RapidAPI plan for `xotelo-hotel-prices`) to switch hotel prices on; without it the hotel list still loads from OpenStreetMap but shows no prices. The Amadeus pair is optional and only adds their own room offers.

## Structure

```
src/
  pages/       map, city, form, home
  components/  map, sidebar, city list, spinner
  contexts/    cities state
  services/    API calls to the local Express server
server/index.js  Express API: geocoding, assistant, hotel offers, with caching
```

## Problems I solved

**Eight log files were committed.** `api-31.err.log`, `api-final.out.log`, `api-running.err.log` and five more sat in the repository root, and `.gitignore` only listed `npm-debug.log*`. They are documented here and the ignore list needs `*.log`; the files are still in the repository because deleting them is a decision for the owner, not for a cleanup pass.

**The API keys were already in the right place.** Worth writing down, because it is the thing most frontend projects get wrong: Geoapify, Gemini and Amadeus keys are read by `server/index.js` through `dotenv`, and `.env` is ignored. The browser never sees them. `api/index.js` on the client side only talks to the local server.

## Status

Live at https://worldwise-cities.vercel.app. Deployment notes in [DEPLOYMENT.md](DEPLOYMENT.md).
