# Video Publisher

A one-page website that uploads a video from this computer to a YouTube channel using the
official YouTube Data API v3.

- Page: <http://localhost:3100>
- Local server: <http://localhost:8100>. Only this computer can reach it.

Nothing is uploaded until you click **Publish**.

## First-time setup

1. Follow [SETUP_GOOGLE_CLOUD.md](SETUP_GOOGLE_CLOUD.md) and put your Client ID and Secret into `.env`.
2. Double-click **START_DEMO.bat**. On the first run it installs its own Python packages,
   which takes about a minute.

## Presentation checklist

**The day before or the morning of:**
1. Double-click `START_DEMO.bat`. The browser opens the page.
2. Click **Connect YouTube**, choose the channel's Google account, click **Continue** on the
   "unverified app" screen, and allow both permissions. The page shows **Connected to <channel name>**.
3. Keep a short test video (10–60 seconds, MP4) ready on the desktop. Smaller files upload
   and process faster.

**Live:**
1. Click **Choose a video file** (or drag the file onto the box). The video preview appears.
2. Type a **Title** and, if you like, a **Description**.
3. Leave **Privacy** on **Private** (the safe choice), or pick Unlisted or Public.
4. Click **Publish** once. The button locks, so double clicks can't create two videos.
5. Watch the three stages:
   - **Uploading:** the bar shows real bytes sent to YouTube.
   - **Processing:** YouTube has the file and has returned a video ID, and it's preparing the video.
   - **Published:** the server asked YouTube's API and confirmed that the video exists and is processed.
6. The page shows the **video ID**, a **link** and the privacy YouTube actually applied.
   Open the link to show the video. A private video is visible only while you're signed in
   as the channel owner.
7. To publish another video, click **Publish another video**.

If something fails, a plain-English reason appears in red and the form unlocks so you can try again.

**Afterwards:** double-click `STOP_DEMO.bat`. It stops only this demo (ports 3100 and 8100)
and leaves every other program running.

## Troubleshooting

| What you see | What to do |
|---|---|
| "Google sign-in is not set up yet" | Fill in `.env` (see the setup guide), then restart with STOP then START. |
| "That sign-in attempt expired…" | Click **Connect YouTube** again and finish within 10 minutes. |
| "access blocked" on Google's page | Add that Gmail address as a **test user** in Google Cloud. |
| "The local server is not running" | Double-click `START_DEMO.bat`. |
| "port 3100/8100 is already used by another program" | Close that program, or restart the computer. |
| Video ends up Private even though you chose Public | Expected for unverified Google Cloud projects. See the setup guide. |
| "daily API quota … is used up" | Wait until after midnight Pacific Time. |

Logs are in the `logs` folder.

## What's inside

```
frontend/    index.html, app.js, styles.css, serve.py (the page, Python standard library only)
backend/     FastAPI server: Google sign-in, token storage, resumable upload, verification
  tests/     automated tests against a fake Google (no real uploads)
scripts/     demo.ps1, used by START_DEMO.bat and STOP_DEMO.bat
data/        token.json (your connected account) and temporary uploads. Private, not in git.
.env         your Google Client ID and Secret. Private, not in git.
```

How it stays safe:
- Google tokens are stored only in `data/token.json` on this computer. The browser only
  ever receives the channel name.
- Sign-in uses a one-time `state` value tied to your browser by a cookie, plus PKCE. A
  forged or reused sign-in link is rejected.
- Only two permissions are requested: upload, and read-only access (for the channel name
  and to check the upload).
- The server listens only on this computer. It accepts changes only from this page, using
  a custom header and an origin check.
- The access token refreshes automatically, including during a long upload.
- Uploads use YouTube's resumable protocol. After a network hiccup the server asks YouTube
  how much it already has, then continues, so no byte is sent twice.

Run the tests:

```
cd backend
.venv\Scripts\python -m pytest -q
```

To rehearse the page without Google credentials, use mock mode. It uses a fake YouTube and
nothing is uploaded. Stop the demo first, then run
`backend\.venv\Scripts\python -m tests.mock_server` from the `backend` folder, together
with `backend\.venv\Scripts\python frontend\serve.py`.
