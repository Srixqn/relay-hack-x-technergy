# AVP Poster - Team Dark Knights

## Subsystem

AVP Poster is a Flask web application that uploads one video and publishes it to YouTube, Facebook, Instagram, and TikTok.

## Technologies Used

- Python and Flask
- YouTube Data API
- Meta Graph API
- TikTok Content Posting API
- Backblaze R2-compatible S3 storage for Instagram video delivery
- Google OAuth and platform-specific OAuth flows

## Features Implemented

- Video upload interface
- YouTube, Facebook, Instagram, and TikTok account connection flows
- YouTube and Facebook direct publishing
- Instagram Reel publishing through a temporary public video link
- TikTok video publishing with privacy selection
- Independent platform publish results

## How to Run

1. Install Python 3.10 or newer.
2. From this folder, run:

   ```bash
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. Copy `.env.example` to `.env` and configure the platform credentials.
4. Start the application:

   ```bash
   python app.py
   ```

5. Open `http://localhost:3000`.

OAuth redirect URLs:

- Google: `http://localhost:3000/api/auth/youtube/callback`
- Meta: `http://localhost:3000/api/auth/meta/callback`
- TikTok: `http://localhost:3000/api/auth/tiktok/callback`

Never commit `.env`, `tokens.json`, or uploaded video files.

## Limitations and Future Improvements

- Platform posting requires valid developer accounts and approved API access.
- Instagram requires a Facebook Page with a linked Instagram Business or Creator account.
- Instagram publishing currently requires object storage for a public video URL.
- Upload and publishing operations are synchronous.
