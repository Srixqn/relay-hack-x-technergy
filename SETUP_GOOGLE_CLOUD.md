# Google Cloud setup for Video Publisher

You only do this once. It takes about 10 minutes. You need the Google account that owns
(or manages) the YouTube channel you want to publish to.

Use a **new, separate Google Cloud project** for this demo. Don't reuse a project or
OAuth client from any other app.

---

## 1. Create a project

1. Open <https://console.cloud.google.com/> and sign in.
2. Click the project picker at the top → **New Project**.
3. Name it `Video Publisher Demo` → **Create**. Make sure it's selected at the top before you continue.

## 2. Turn on the YouTube Data API v3

1. Go to **APIs & Services → Library**.
2. Search for **YouTube Data API v3**, open it and click **Enable**.

## 3. Set up the consent screen (what people see when they sign in)

In newer consoles this is called **Google Auth Platform**. In older ones it's
**APIs & Services → OAuth consent screen**.

1. Click **Get started** (or **Configure consent screen**).
2. **App name:** `Video Publisher`. **User support email:** your email.
3. **Audience / User type:** **External**.
4. **Contact information:** your email → agree to the policy → **Create**.
5. **Data Access** (or **Scopes**) → **Add or remove scopes**. Add exactly these two:
   - `https://www.googleapis.com/auth/youtube.upload`
   - `https://www.googleapis.com/auth/youtube.readonly`

   Then click **Save**.
6. **Audience** (or **Test users**) → **Add users**. Add the Gmail address of the account
   that owns the YouTube channel → **Save**.
   While the app is in **Testing** mode, only test users can sign in. Anyone else sees
   "access blocked".
7. Leave the **Publishing status** set to **Testing**.

## 4. Create the OAuth client (the app's "ID card")

1. Go to **Clients** (or **APIs & Services → Credentials → Create credentials → OAuth client ID**).
2. **Application type:** **Web application**.
3. **Name:** `Video Publisher local`.
4. **Authorized redirect URIs** → **Add URI**, then paste exactly:

   ```
   http://localhost:8100/oauth/google/callback
   ```

   It must match character for character: `http`, not `https`; `localhost`, not
   `127.0.0.1`; and no slash at the end. (If you changed `VP_BACKEND_PORT` in `.env`, use
   that port instead of 8100.)
5. You can leave **Authorized JavaScript origins** empty.
6. Click **Create**. Copy the **Client ID** and the **Client secret**.

## 5. Put the two values in the demo's `.env` file

1. Open the `.env` file in the project folder with Notepad. If it doesn't exist yet, run
   `START_DEMO.bat` once and it will be created, or copy `.env.example` to `.env`.
2. Fill in:

   ```
   VP_GOOGLE_CLIENT_ID=<paste Client ID>
   VP_GOOGLE_CLIENT_SECRET=<paste Client secret>
   ```
3. Save the file. If the app is running, run `STOP_DEMO.bat` and then `START_DEMO.bat`.

Never send this file to anyone, paste it into chat or commit it. It's already excluded from git.

---

## Important things to know

- **Uploads may be locked to Private.** YouTube restricts videos uploaded through API
  projects that haven't passed Google's **audit/verification** to *private* viewing,
  even if you choose Public or Unlisted. The page tells you when this happens: it shows the
  privacy YouTube actually applied, plus a note. To lift the lock, Google requires the
  project to complete the YouTube API audit
  (<https://support.google.com/youtube/contact/yt_api_form>). For a presentation,
  **Private is the safe default**, and it's what the page selects.
- **"Google hasn't verified this app" warning.** While the app is in Testing mode, test
  users see this screen at sign-in. Click **Continue**. This is expected.
- **Tick every permission box.** If Google shows checkboxes, tick both YouTube permissions.
  Otherwise the page says upload permission was not granted.
- **Sign-in lasts 7 days in Testing mode.** Google expires refresh tokens for apps in Testing
  mode after 7 days. If the page says the connection has expired, click **Disconnect** and
  then **Connect YouTube** again. Reconnect on the day of the presentation to be safe.
- **Daily quota.** Each upload costs about 1,600 of the project's default 10,000 daily
  quota units, so roughly 6 uploads a day. The quota resets at midnight Pacific Time.
- **The channel must exist.** The Google account needs a YouTube channel. Create one on
  youtube.com first if needed.
