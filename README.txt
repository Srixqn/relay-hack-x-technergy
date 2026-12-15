# team-clock-1040

## Team Members

- Eevan Raj Lama
Sushant khatri
Nisal Niroula

## Subsystem

Video Upload and YouTube Publishing Subsystem

A standalone web application that allows a user to connect their YouTube channel, select a local video, enter its title, description and visibility, and publish it through the official YouTube Data API v3. The application displays real upload progress, processing status and the resulting video link. No analytics API is required.

## Technologies Used

- HTML, CSS and JavaScript: single-page frontend.
- Python and FastAPI: backend and REST endpoints.
- Google OAuth 2.0: account authorization and token refresh.
- YouTube Data API v3: resumable uploads and video verification.
- JSON and environment variables: local configuration and token storage.
- Windows Batch and PowerShell: startup and shutdown scripts.
- Git and GitHub: source code distribution.

## Features Implemented

- YouTube channel connection and identification.
- Local video selection and preview.
- Title, description and visibility configuration.
- Resumable video upload in 4 MB chunks with network recovery.
- Actual upload progress, processing status and verified completion.
- Video ID and direct YouTube link after successful processing.
- OAuth state validation, automatic token refresh and local token storage.
- Duplicate submission prevention and privacy-change reporting.
- Automated tests with a simulated Google API (36 tests passed in the implementation report).

### Main files and folders

- frontend/ — web interface, preview and publishing interactions.
- backend/app/ — API server, configuration, OAuth and YouTube upload logic.
- backend/tests/ — automated tests and mock Google implementation.
- .env.example — configuration template without credentials.
- .env — local OAuth credentials; excluded from Git.
- data/token.json — local authorization tokens; excluded from Git.
- START_DEMO.bat — starts the demo.
- STOP_DEMO.bat — stops the demo.
- scripts/demo.ps1 — startup and shutdown process management.
- SETUP_GOOGLE_CLOUD.md — Google Cloud setup guide.
- README.md — operating instructions and presentation checklist.

### Working mechanism

Browser -> local backend -> Google OAuth authorization -> YouTube resumable upload -> processing verification -> video ID and link.

The backend stores tokens locally and sends video chunks directly to YouTube. The interface reports completion only after the API confirms processing. Credentials and tokens are not returned to the frontend.

## How to Run

### 1. Install prerequisites (Windows)

Install Python 3.11 or a compatible version specified by the repository:
https://www.python.org/downloads/windows/

Enable the Add Python to PATH option during installation if offered.

Install Git:
https://git-scm.com/download/win

Open Command Prompt (CMD) and check:

    python --version
    git --version

An internet connection and a Google account with a YouTube channel are required for real publishing.

### 2. Download the repository

Open the submitted GitHub repository, click Code, select HTTPS and copy the URL. In CMD run:

    git clone https://github.com/YOUR-USERNAME/team-clock-1040.git
    cd team-clock-1040

Replace YOUR-USERNAME with the actual repository owner. Alternatively, download the ZIP using GitHub's Code menu, extract it and open CMD in the extracted project folder.

GitHub cloning guide:
https://docs.github.com/en/repositories/creating-and-managing-repositories/cloning-a-repository

### 3. Install dependencies

Follow the dependency installation instructions in the repository's README.md. If START_DEMO.bat performs first-run setup, it can install dependencies automatically. Otherwise, create a virtual environment and install the requirements file specified by the repository. For example, if backend/requirements.txt exists:

    python -m venv .venv
    .venv\Scripts\python.exe -m pip install -r backend\requirements.txt

Use the virtual environment location expected by the startup script. The actual dependency file path and fresh-clone setup must be confirmed against the submitted repository.

### 4. Create a YouTube channel

Sign into your Google account and visit:
https://studio.youtube.com/

Create a YouTube channel if you do not have one.

### 5. Create a Google Cloud project

Open:
https://console.cloud.google.com/projectcreate

Enter Video Publisher Demo as the project name, create it and select the new project in the Google Cloud Console.

### 6. Enable YouTube Data API v3

Open:
https://console.cloud.google.com/apis/library/youtube.googleapis.com

Confirm the correct project is selected and click Enable. YouTube Analytics API and Google Drive API are not needed.

### 7. Configure Google OAuth consent

Open:
https://console.cloud.google.com/auth/overview

Click Get started, enter Video Publisher as the app name, choose your email for support and contact details, and select External as the audience for a personal Google account. Complete the setup.

Open Audience:
https://console.cloud.google.com/auth/audience

Keep the app in Testing mode. Under Test users, add the Gmail address that will authorize the YouTube channel and save.

### 8. Add required OAuth permissions

Open Data Access:
https://console.cloud.google.com/auth/scopes

Click Add or remove scopes and add the following two scopes, manually if needed:

    https://www.googleapis.com/auth/youtube.upload
    https://www.googleapis.com/auth/youtube.readonly

The first permits uploads. The second identifies the connected channel and verifies the uploaded video. Neither requires YouTube Analytics API. Save the changes.

### 9. Create the OAuth client

Open:
https://console.cloud.google.com/auth/clients

Click Create client and enter:

Application type: Web application
Name: Video Publisher Web Client
Authorized JavaScript origins: http://localhost:3100
Authorized redirect URIs: http://localhost:8100/oauth/google/callback

Click Create. Copy the Client ID and Client Secret or download the credentials JSON immediately. Keep them private. If the full secret is no longer visible, use the client's Add secret option if available.

Official OAuth documentation:
https://developers.google.com/identity/protocols/oauth2/web-server

### 10. Configure the local application

In CMD, from the cloned project directory:

    copy .env.example .env
    notepad .env

If .env already exists, do not overwrite it; simply open it in Notepad.

Fill the existing client ID and client secret fields. Example only (preserve the exact variable names provided by .env.example):

    GOOGLE_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com
    GOOGLE_CLIENT_SECRET=YOUR_CLIENT_SECRET

Do not add extra spaces or punctuation. A Client ID normally ends with .apps.googleusercontent.com; a Client Secret often starts with GOCSPX-. Save and close Notepad.

Alternative: if an authorized evaluator receives an existing .env through a secure private channel, they can skip steps 5–9. The project owner must add their Google account as a test user if the app is still in Testing mode. Never share data/token.json.

### 11. Start the application

In CMD, from the project root:

    START_DEMO.bat

Open the website in your browser:
http://localhost:3100

Backend address:
http://localhost:8100

Keep both services running during the demonstration. If either port is occupied, stop only the conflicting application if authorized, or follow the repository's configuration guide. OAuth callback settings must match exactly.

### 12. Connect and publish

1. Click Connect YouTube.
2. Select your authorized Google account and intended YouTube channel.
3. Review and grant both requested permissions. If Google displays an unverified-app warning, proceed only if you recognize and trust the app you configured.
4. Confirm the displayed channel name.
5. Select a short local video and check the preview.
6. Enter a title and description.
7. Select Private for the first test.
8. Click Publish once and observe the upload and processing status.
9. After completion, open the resulting video link or verify the upload in YouTube Studio:
   https://studio.youtube.com/

Official YouTube upload API reference:
https://developers.google.com/youtube/data/reference/rest/v3/videos/insert

### 13. Stop the application

From the project root in CMD:

    STOP_DEMO.bat

### 14. Troubleshooting

- Missing credentials: check .env and restart the demo.
- redirect_uri_mismatch: verify that the OAuth callback is exactly http://localhost:8100/oauth/google/callback in Google Cloud and local configuration.
- Access blocked: check the correct project, test user list and OAuth scopes.
- No channel found: create a YouTube channel and reconnect.
- Expired authorization: disconnect and reconnect the account.
- API disabled or quota exceeded: check the YouTube Data API in Google Cloud and its quota settings.
- Upload not visible: check the selected channel, actual privacy setting and processing status in YouTube Studio.

### 15. Security and GitHub submission

Never commit .env, data/token.json, downloaded OAuth credential JSON files, virtual environments or temporary video files. Keep .env.example in the repository. Do not share Google passwords. If credentials are accidentally published, revoke or rotate them immediately.

## Limitations and Future Improvements

- Real publishing requires valid OAuth credentials, a YouTube channel and an internet connection.
- Testing-mode OAuth refresh tokens generally expire after seven days for the requested scopes, requiring reconnection.
- API quotas, account restrictions and YouTube processing affect upload availability and visibility. Start with a private test video.
- Currently supports YouTube publishing only; analytics and other platforms are outside the scope.
- The local demo has been reported working by the team. A fresh GitHub clone on a different computer has not yet been independently verified.
- Future improvements: cross-platform startup scripts, clearer first-run dependency setup, improved recovery after application restarts and optional secure hosted deployment.

Official references:
https://developers.google.com/youtube/data/guides/authentication
https://developers.google.com/youtube/data/guides/uploading_a_video
https://developers.google.com/identity/protocols/oauth2
