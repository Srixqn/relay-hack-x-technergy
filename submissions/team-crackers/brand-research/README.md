# Brand Research

Brand Research is a small, runnable React subsystem for inspecting a brand’s website and reviewing public Facebook post evidence for current topics. Website identity and activity evidence are shown separately: a site palette is not evidence of trend participation, and search popularity alone does not show that brands are posting about a topic.

## Run locally

Requirements: Node.js 18 or newer and npm.

From the repository root:

```powershell
cd submissions/team-crackers/brand-research
npm ci
npm run dev
```

Open the URL printed by Vite (by default, `http://127.0.0.1:5183/`). The website inspector and fictional activity sample work without API credentials.

**Quick demo:** the Brand identity URL field is prefilled with `https://technergy.com.np`. Click **Analyze website** to show its live profile; if the live fetch fails, the interface uses the clearly labeled dated snapshot described below.

To enable live activity scans, copy `.env.example` to `.env.local`, add an Apify API token, then restart Vite:

```powershell
Copy-Item .env.example .env.local
```

Set `APIFY_API_TOKEN` in `.env.local`. `APIFY_ACTOR_ID` is optional; the default is `automation_craft/facebook-search-scraper`. Never commit `.env.local` or share the token. Live scans can incur Apify Actor usage charges.

Build the static frontend with:

```powershell
npm run build
```

The API routes are Vite development-server middleware. `npm run preview` serves the built frontend but does not register these development API routes, so use `npm run dev` for the complete local subsystem. A production deployment needs equivalent server endpoints.

## Website identity

Enter a public HTTP or HTTPS website URL in the **Brand identity** panel. `WebsiteBrandCard` calls `onAnalyze(url)`; the app sends the URL to `POST /api/brand-research/website`. The server fetches bounded public HTML and up to five linked stylesheets, then the extractor returns the page title, description, image or icon URL, theme color, observed CSS colors, and a short page-text sample. The interface labels the palette **Observed site colors** and displays only values returned by the extractor. No AI palette recommendations are made.

The fetcher blocks local and private network destinations, restricts ports and redirects, pins public IP addresses, limits response size, and sends no cookies or credentials. Some sites use dynamic styles or image-only branding that cannot be observed in the fetched HTML and CSS.

If live inspection is unavailable for `technergy.com.np`, the app shows a clearly labeled snapshot captured on 2026-12-15, including the values observed then. It is marked as a dated offline preview, not presented as a current fetch. Other domains show the API error rather than fabricated profile data.

## Brand activity

The **Brand activity** panel has two paths:

- **Show sample** displays explicitly fictional example data. It makes no network requests and needs no credentials.
- **Find live activity** loads candidate topics from Google Trends RSS, then searches for recent public Facebook Page posts with the configured Apify Actor. It is enabled only when `APIFY_API_TOKEN` is configured.

Live scans are limited to six candidate topics and up to eight posts per topic, look back seven days, and cache results in memory for ten minutes. The display reports distinct Pages, posts from the most recent 48 hours, visible interactions, and source links. Topics without matching returned posts are labeled as having no observed evidence. Counts describe returned examples, not total reach or virality.

## Local API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/brand-research/website` | Analyze a public website. JSON body: `{"url":"https://example.com"}`. |
| `GET` | `/api/brand-research/activity/status` | Report whether the Apify token is configured. |
| `POST` | `/api/brand-research/activity` | Run a live scan. JSON body: `{"geo":"NP"}`. |

Supported activity regions include `GLOBAL`, `NP`, `US`, `GB`, `IN`, `CA`, `AU`, `DE`, `FR`, `JP`, and `BR`.

## Project files

- `src/App.jsx` — subsystem screen and activity flow.
- `src/WebsiteBrandCard.jsx` and `src/WebsiteBrandCard.css` — website URL form, loading/error states, and observed profile display.
- `src/brandResearch.js` — website metadata extraction and public-post aggregation helpers.
- `src/sampleData.js` — clearly labeled fictional activity examples and the dated Technergy offline profile preview.
- `server/inspectBrandWebsite.js` — bounded public-site and stylesheet fetcher.
- `server/brandResearchApi.js` — website-analysis route and in-memory cache.
- `server/brandActivityApi.js` — Google Trends and Apify discovery route.
- `vite.config.js` — React setup, API plugin registration, and local port configuration.

## Current limitations

- API routes and in-memory caches run only in the local Vite development server; no production backend, user accounts, or durable storage are included.
- Google Trends and public Facebook search can return partial or changing results. The app does not represent all brands or all posts.
- AI interpretation, editable style notes, cross-platform activity, and an Idea Board handoff are not implemented.
