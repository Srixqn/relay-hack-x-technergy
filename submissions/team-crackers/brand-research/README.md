# Brand Research

## Goal

Brand Research gives campaign teams two kinds of context in one subsystem:

1. **Brand identity:** inspect a brand website link and extract visible clues such as its title, description, theme color, observed CSS colors, icon/image, and a short text sample. Later, AI can turn these clues into editable style notes.
2. **Brand activity:** find candidate topics and show public Facebook Page posts that provide evidence of brands posting about them.

These are separate evidence sources: website colors do not prove trend participation, and a trending search does not prove brands are posting about it.

## Current implementation

- src/brandResearch.js normalizes and ranks public Page post evidence, and extracts identity clues from supplied HTML/CSS.
- server/inspectBrandWebsite.js safely fetches a public website and a few linked stylesheets, then passes the content to the extractor.
- server/brandResearchApi.js provides a POST /api/brand-research/website route with JSON size limits, input validation, in-flight request deduplication, and a short memory cache.

The route is ready to register as a Vite dev-server plugin. The app shell and UI are not present yet. Google Trends, Apify search, AI interpretation, and the Idea Board handoff remain future slices.

## Website identity flow

1. User supplies a public brand website URL.
2. The local API validates the request and calls the safe website fetcher.
3. The fetcher follows up to three public redirects on standard HTTP/HTTPS ports, pins public IPs, and reads one bounded HTML response plus up to five bounded stylesheets. It sends no cookies or credentials.
4. The extractor returns the site title, description, image/icon URL, theme color, observed CSS colors, and a short text sample.
5. Optional AI can later summarize observations into editable notes and must distinguish measured values from inferred guidance.

## Brand activity flow

1. Load candidate topics from Google Trends Trending Now for a selected region.
2. Search recent public Facebook posts for those topics.
3. Keep Page/business Page posts, group evidence by topic, and rank by distinct Pages, recent posts, and visible interactions.
4. Show example posts with source links; mark topics without matches as unverified.

## Setup status

The modules are not wired into a runnable app yet. A Vite app shell, route registration, UI, package manifest, and run instructions will be added in upcoming slices.

## Limitations

Website colors are limited to values in fetched HTML and the first five linked CSS files. Some sites load styles dynamically, block automated requests, or use images for logos and palettes, so results can be incomplete. The website API currently uses in-memory caching, which clears when the dev server restarts.

Public post search only sees results available to the chosen Facebook Actor. Counts describe returned examples, not total reach or virality, and the current core does not show cross-platform activity.

## Next slices

- [x] Add the post-evidence aggregation core.
- [x] Extract brand clues from supplied HTML/CSS.
- [x] Add safe website and stylesheet fetching.
- [x] Add a bounded local API route with caching.
- [ ] Register the route in a Vite app shell and connect the brand-link UI.
- [ ] Add bounded Google Trends and Apify public-post discovery.
- [ ] Add sample data and a standalone React interface.
- [ ] Add optional AI interpretation and Idea Board handoff.
- [ ] Add complete setup, cost, and provenance documentation.
