# WorldWise deployment

## Run locally

```bash
npm install
npm run dev:all
```

Open `http://localhost:5173`. This starts Vite and the Express API. Cities are
stored in the browser, so the old JSON server is no longer required.

## Push to GitHub

Create an empty repository on GitHub, then run these commands from this folder:

```bash
git init
git add .
git commit -m "Prepare WorldWise for Vercel"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

The `.env` file is ignored and must never be committed.

## Deploy on Vercel

1. Import the GitHub repository in Vercel.
2. Keep the detected framework as **Vite**.
3. Keep Build Command as `npm run build` and Output Directory as `dist`.
4. In Project Settings > Environment Variables add `GEMINI_API_KEY` and
   `GEMINI_MODEL`. Add the optional provider keys only when available.
5. Deploy. Redeploy after changing an environment variable.

The Express application is exposed through `api/index.js`. `vercel.json`
routes `/api/*` to that function and all browser routes to the Vite SPA.

## Data honesty

Live providers are attempted first. If the free hotel provider is slow or
unavailable, the UI uses the curated file at `public/data/hotels.json`. Those
fallback prices are estimates for a portfolio demo, not live booking offers.
