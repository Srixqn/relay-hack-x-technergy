# Brand Research

## Goal

Brand Research helps campaign teams understand a brand's identity and see public-post evidence about topics brands may be joining. These are separate signals: a popular search topic is not proof that brands are posting about it, and a website palette does not prove trend participation.

## Run locally

Requirements: Node.js 18+ and npm.

1. Open this folder in a terminal.
2. Run npm install.
3. Copy .env.example to .env.local and set APIFY_API_TOKEN to enable live activity scans.
4. Run npm run dev and open the local URL shown by Vite.

The brand website analyzer works without credentials. The Brand Activity panel includes clearly labeled fictional sample data and works without Apify; live scans require APIFY_API_TOKEN and may incur Actor usage charges.

## What it does

### Brand identity from a website

Enter a public site URL. The local server fetches its HTML and up to five linked stylesheets, then reports the title, description, image/icon, theme color, observed CSS colors, and a text sample. The app labels these as observed website values; AI interpretation and suggested style notes are future work.

### Brand activity from public posts

Choose a region and run a bounded scan. Google Trends Trending Now supplies up to six candidate topics. The Apify Facebook search Actor looks for up to eight recent public Page posts per topic from the last seven days. The app groups results by topic and shows distinct Page counts, posts from the latest 48 hours, visible interactions, and source links. A topic without matching posts is shown as having no observed evidence.

## Data sources and cost controls

- Google Trends RSS: candidate search topics by region.
- Apify Actor: public Facebook Page posts for the candidate topics. The default is automation_craft/facebook-search-scraper.
- Each uncached scan is capped at six topics and eight posts per topic; results are cached in memory for ten minutes.
- Apify may charge for returned posts and an Actor run. Review current pricing before running live scans. A scan may return fewer results than the cap.
- The Apify token stays in the local server environment. Never commit .env.local or credentials.

## Safety and privacy

Website fetching only follows public HTTP/HTTPS addresses on standard ports. It resolves and pins public IPs, blocks private and local networks, rechecks redirects, caps redirects and response sizes, and sends no cookies or credentials. The website API validates request size and caches results only in memory.

## Limitations

- This is a focused prototype, not a complete cross-platform social listening service.
- Facebook public search can be incomplete and fuzzy; results do not represent every brand or every post.
- Counts summarize returned evidence, not reach, virality, or all-platform adoption.
- Some websites use dynamic CSS, shadow DOM, or image-only branding that the extractor cannot observe.
- Memory caches clear when the dev server restarts. No user accounts or persistent storage are included.

## Project files

- src/brandResearch.js: normalizes post evidence, aggregates topic metrics, and extracts website identity clues.
- src/App.jsx: two-panel subsystem UI.
- server/inspectBrandWebsite.js: bounded public-site and stylesheet fetcher.
- server/brandResearchApi.js: website-analysis API route.
- server/brandActivityApi.js: Google Trends to Apify public-post discovery route.
- vite.config.js: registers both local API routes and starts the app on port 5183.
