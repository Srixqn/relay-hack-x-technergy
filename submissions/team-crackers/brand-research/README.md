# Brand Research

## Goal

Brand Research gives campaign teams two kinds of context in one small subsystem:

1. **Brand identity:** inspect a brand website link and extract visible clues such as its title, description, theme color, observed CSS colors, icon/image, and a short text sample. Later, AI can turn these clues into editable style notes.
2. **Brand activity:** find candidate topics and show public Facebook Page posts that provide evidence of brands posting about them.

These are separate evidence sources: website colors do not prove trend participation, and a trending search does not prove brands are posting about it.

## Current implementation

The current code is split into two small modules:

- src/brandResearch.js normalizes and ranks public Page post evidence, and extracts identity clues from HTML/CSS text.
- server/inspectBrandWebsite.js safely fetches a public website and a few linked stylesheets, then passes the content to the extractor. It resolves and pins public IPs, rejects private/local addresses and nonstandard ports, revalidates redirects, limits redirects, response sizes, and request time, and sends no cookies or credentials.

These are modules, not a complete app. There is no UI or route calling the website fetcher yet. Google Trends, Apify search, AI interpretation, and the Idea Board handoff remain future slices.

## Website identity flow

1. User supplies a public brand website URL.
2. The server fetcher allows only HTTP/HTTPS on standard ports, blocks private/local IP ranges, follows up to three safe redirects, and reads at most one HTML document plus five small CSS files.
3. The extractor returns the site title, description, image/icon URL, theme color, observed CSS colors, and a short text sample.
4. Optional AI can later summarize these observations into editable notes; it must distinguish measured values from inferred style guidance.

## Brand activity flow

1. Load candidate topics from Google Trends Trending Now for a selected region.
2. Search recent public Facebook posts for those topics.
3. Keep Page/business Page posts, group evidence by topic, and rank by distinct Pages, recent posts, and visible interactions.
4. Show example posts with source links; mark topics without matches as unverified.

## Setup status

The subsystem has no app shell or package manifest yet, so it is not runnable end to end. Setup and installation steps will be added with the React interface and local API route.

## Limitations

Website colors are limited to values present in the fetched HTML and the first five linked CSS files. Some sites load styles dynamically, block automated requests, or use images for logos and palettes, so results can be incomplete. The fetcher sends no cookies and does not access private pages.

Public post search only sees results available to the chosen Facebook Actor. Counts describe returned examples, not total reach or virality, and the current core does not show cross-platform activity.

## Next slices

- [x] Add the post-evidence aggregation core.
- [x] Extract brand clues from supplied HTML/CSS.
- [x] Add safe public website and stylesheet fetching.
- [ ] Add a local API route for the website link feature and caching.
- [ ] Add bounded Google Trends and Apify public-post discovery.
- [ ] Add sample data and a standalone React interface.
- [ ] Add optional AI interpretation and Idea Board handoff.
- [ ] Add complete setup, cost, and provenance documentation.
