# Brand Research

## Goal

Brand Research gives campaign teams two kinds of context in one small subsystem:

1. **Brand identity:** inspect a brand's own website link and extract visible clues such as its title, description, theme color, observed CSS colors, icon/image, and a short text sample. Later, AI can turn these clues into editable style notes.
2. **Brand activity:** find candidate topics and show public Facebook Page posts that provide evidence of brands posting about them.

Brand identity extraction and trend activity are separate evidence sources. A website's colors do not prove that a brand is joining a trend, and a trending search does not prove that brands are posting about it.

## Current implementation

The first slice contains pure JavaScript helpers in src/brandResearch.js:

- normalizeBrandPost and aggregateBrandTopics normalize and rank public Page post evidence.
- extractWebsiteBrandProfile reads HTML and CSS text supplied by a server-side fetcher and returns visible brand identity clues.
- These helpers make no network requests. The live website fetch, Google Trends source, Apify adapter, React page, and AI interpretation are not wired yet.

## Planned flow

### Website identity

1. User supplies their own brand website URL.
2. A server-side fetcher validates and safely downloads a small amount of HTML and linked CSS.
3. The extractor returns the site title, description, image/icon URL, theme color, observed CSS colors, and a short page text sample.
4. Optional AI summarizes the extracted material into editable style notes; it must not invent a palette and must label inferred observations.

### Brand activity

1. Load candidate topics from Google Trends Trending Now for the selected region.
2. Search recent public Facebook posts for those topics.
3. Keep Page/business Page posts, group evidence by topic, and rank by distinct Pages, recent posts, and visible interactions.
4. Show example posts with source links. A topic with no matching posts must be labeled as unverified.

## Setup status

This slice is a set of pure JavaScript helpers and does not yet have an app shell, package manifest, or live API connection. The project is not runnable end to end yet. Setup and installation instructions will be added with the standalone app/API slice.

## Limitations

Website extraction only reports values actually observed in supplied HTML/CSS. Some sites load styles dynamically, block automated requests, or use images for their logos and palettes; the extracted colors may therefore be incomplete. The fetcher must prevent private-network requests, redirects to unsafe addresses, oversized responses, and unsupported content types.

Public post search only sees results available to the selected Facebook search Actor. It cannot represent every brand or platform. Counts describe returned examples, not total reach or virality.

## Next slices

- [x] Normalize and rank public Page post evidence.
- [x] Extract observable brand identity signals from supplied HTML/CSS.
- [ ] Add a safe server-side website fetcher and candidate-topic source.
- [ ] Add bounded Apify public Facebook post search and caching.
- [ ] Add clearly labeled sample data and a standalone UI.
- [ ] Add optional AI interpretation and an Idea Board handoff.
- [ ] Add complete API setup, cost controls, and integration documentation.
