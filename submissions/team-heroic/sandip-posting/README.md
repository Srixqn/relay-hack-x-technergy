# Sandip Poster

Sandip's personal tool for posting videos. Upload one video in your browser and publish it to YouTube, Facebook, Instagram and TikTok at the same time.

## Run it
1. Install Python 3.10+.
2. In this folder, run `pip install -r requirements.txt`.
3. Copy `.env.example` to `.env` and fill in your own keys.
4. Start the app with `python app.py`.
5. Open http://localhost:3000, click **Connect** next to each account once, then upload a video.

Login tokens are saved in `tokens.json`. Keep it, `.env` and `uploads/` out of GitHub.

## Redirect addresses to register
- Google: `http://localhost:3000/api/auth/youtube/callback`
- Meta: `http://localhost:3000/api/auth/meta/callback`
- TikTok: `http://localhost:3000/api/auth/tiktok/callback`

## Platform limits to expect
- **YouTube:** videos from an unverified Google project stay private until the project passes an audit.
- **Facebook/Instagram:** you need a Facebook Page, and an Instagram Business or Creator account linked to it. Posting to accounts that are not yours needs Meta app review.
- **TikTok:** until TikTok approves your app, posts can only be private ("Only me"). TikTok may also refuse a `localhost` redirect address. If so, use an https tunnel such as ngrok and set `APP_URL` to it.
- **Instagram:** it needs a public link to the video, so the file is first copied to your Backblaze bucket (link valid for 1 hour).