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

**Planned for later slices:**
- React and Vite for the subsystem interface and local API route
- Google Trends RSS for candidate topics
- Apify public Facebook search Actor for post evidence

## Features Implemented
- Normalizes public Facebook Page post records and aggregates distinct Page count, recent post count, visible interactions, and example posts.
- Extracts observable website clues from HTML/CSS: page title, description, theme color, image or icon URL, CSS colors, and a short text sample.
- Adds a server-side website fetcher that follows only public web addresses over standard HTTP/HTTPS ports, rechecks redirects, pins the resolved public IP, limits redirects and response size/time, and sends no cookies or credentials.

The website fetcher is a module, not connected to an API route or user interface yet. Google Trends, Apify post search, AI analysis, and the interface are not implemented yet.

## How to Run
This is not a runnable app yet. The code currently consists of JavaScript modules under brand-research/src and brand-research/server. There is no package manifest or app entry point, so there is no install or start command yet.

## Limitations and Future Improvements
- The website fetcher is not yet exposed through the user interface.
- The extractor only sees values in the fetched HTML and first five linked CSS files; dynamic styles and image-only logos can be missed.
- Topic discovery, public-post search, sample mode, UI, and AI-generated editable style notes are future work.
- Facebook public search may be incomplete and cannot represent every brand or platform.
- Counts describe returned public posts, not total audience reach or virality.
- API keys and credentials must stay out of the repository.
