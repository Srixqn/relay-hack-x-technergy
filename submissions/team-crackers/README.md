# team-crackers

## Team members

- Saurav Khatri
- Prajwol Joshi

## Subsystem: Brand Research

Brand Research is a runnable React and Vite subsystem for inspecting public brand websites and reviewing public Facebook Page post evidence about current topics. It separates observed website identity from activity evidence, and labels the sample activity as fictional.

## Implemented

- Website title, description, image or icon, theme color, observed site colors, and extracted text sample.
- Safe, bounded server-side fetching of public website HTML and linked CSS.
- Public activity discovery using Google Trends candidate topics and an Apify Facebook search Actor, with an explicitly fictional sample view available without credentials.
- Region selection, evidence counts, example posts, source links, request limits, and short-lived in-memory caching.

## Technologies and services

- React 18 and Vite 5.
- Node.js built-in HTTP, HTTPS, DNS, and IP validation for the website fetcher.
- Google Trends Trending Now RSS for candidate topics.
- Apify Actor for public Facebook Page search (optional token required for live scans).

## How to run

See [Brand Research setup and usage](brand-research/README.md). Quick start from the repository root:

```powershell
cd submissions/team-crackers/brand-research
npm ci
npm run dev
```

Open the Vite URL shown in the terminal (default: `http://127.0.0.1:5183/`). The Brand identity URL is prefilled with `https://technergy.com.np`; click **Analyze website** to demo the live profile. A dated, clearly labeled Technergy snapshot is available if the live fetch fails. Website analysis and fictional sample activity work without credentials. Configure `APIFY_API_TOKEN` in `brand-research/.env.local` to enable live activity scans. Never commit tokens or `.env.local`.

## Limitations and future work

- API routes run in Vite development middleware. Production use needs deployed API endpoints, authentication, and durable storage.
- Website extraction can miss dynamic CSS and image-only brand assets.
- Public post searches are partial and do not measure reach or all-platform adoption.
- AI interpretation, editable brand notes, and Idea Board handoff are not implemented.
