# team-crackers

## Team Members
- Saurav Khatri
- Prajwol Joshi

## Subsystem
**Brand Research** helps a campaign team understand a brand's identity and see public-post evidence about topics brands may be joining.

The subsystem has two separate parts:
- Inspect a brand website link for visible identity clues such as its title, description, site image, theme color, and CSS colors.
- Find candidate topics and show public Facebook Page posts as evidence of brand activity.

A popular search topic is not proof that brands are posting about it, and a website palette does not prove trend participation.

## Technologies Used
**Implemented so far:**
- JavaScript ES modules
- Node.js built-in HTTP, HTTPS, DNS, URL, and IP validation modules
- Vite dev-server middleware interface for the local website API

**Planned for later slices:**
- React and Vite for the subsystem interface and app shell
- Google Trends RSS for candidate topics
- Apify public Facebook search Actor for post evidence

## Features Implemented
- Normalizes public Facebook Page post records and aggregates distinct Page count, recent post count, visible interactions, and example posts.
- Extracts observable website clues from HTML/CSS: page title, description, theme color, image or icon URL, CSS colors, and a short text sample.
- Safely fetches public websites and a few linked stylesheets.
- Provides a POST website-analysis route with input size limits, request deduplication, and short-lived in-memory caching.

The API route is not registered in a runnable app yet. Google Trends, Apify post search, AI analysis, and the interface are not implemented yet.

## How to Run
This is not a runnable app yet. The code currently consists of JavaScript modules under brand-research/src and brand-research/server. There is no app entry point or install/start command yet.

## Limitations and Future Improvements
- The website API is not connected to a form yet.
- The extractor only sees values in the fetched HTML and first five linked CSS files; dynamic styles and image-only logos can be missed.
- The trend and public-post search adapters, sample mode, and AI-generated editable style notes are not implemented yet.
- Public Facebook search may be incomplete and does not represent every brand or platform.
- Counts describe returned public posts, not total audience reach or virality.
- API keys and credentials must stay out of the repository.
