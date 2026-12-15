# team-crackers

## Team Members
- Saurav Khatri
- Prajwol Joshi

## Subsystem
Brand Research combines observed identity clues from a brand website with public Facebook post evidence for current topics.

## Technologies Used
React, Vite, JavaScript ES modules, Node.js built-in HTTP/HTTPS/DNS/IP validation, Google Trends RSS, and an Apify Facebook search Actor.

## Features Implemented
- Inspect a public brand website and display its title, description, image/icon, theme color, observed CSS colors, and page text sample.
- Discover regional Google Trends candidates and search capped public Facebook Page posts as evidence.
- Group evidence by topic and display distinct Pages, recent posts, interactions, and source links.
- Show fictional sample activity without API credentials.
- Protect the Apify token in the local server environment and cap/cache live scans.

## How to Run
From submissions/team-crackers/brand-research:
1. Run npm install.
2. Copy .env.example to .env.local and set APIFY_API_TOKEN for live scans.
3. Run npm run dev and open the URL shown by Vite.

The website analysis and sample activity work without Apify credentials.

## Limitations and Future Improvements
Public Facebook search is partial and does not cover every brand or platform. Topic counts represent returned evidence, not total reach or virality. Website colors may be incomplete when the site uses dynamic CSS or image-only assets. Persistent storage, user accounts, AI-generated brand guidance, and Idea Board integration are future improvements.
