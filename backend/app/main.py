"""Video Publisher backend (FastAPI), listening only on http://localhost:8100.

Routes
  GET  /api/status              -> is Google configured? which channel is connected?
  GET  /oauth/google/start      -> sends the browser to Google's sign-in page
  GET  /oauth/google/callback   -> Google sends the browser back here
  POST /api/disconnect          -> forget (and revoke) the connected account
  POST /api/publish             -> step 1 of Publish: check title/description/privacy
  PUT  /api/jobs/{id}/file      -> step 2 of Publish: receive the video, then upload to YouTube
  GET  /api/jobs/{id}           -> live progress of one publish
  GET  /api/jobs/current        -> the running (or most recent) publish, for page reloads
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import re
import secrets
import threading
import time
from urllib.parse import urlencode

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from pydantic import BaseModel, ValidationError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .config import SCOPES, Settings
from .google import GoogleClient, GoogleError
from .jobs import JobManager
from .tokens import TokenStore

STATE_TTL = 10 * 60
STATE_COOKIE = "vp_oauth_binding"
PRIVACY = ("private", "unlisted", "public")
VIDEO_EXT = {
    ".mp4", ".mov", ".m4v", ".avi", ".wmv", ".flv", ".webm", ".mkv", ".3gp", ".mpeg", ".mpg",
    ".mts", ".ts",
}


class PublishRequest(BaseModel):
    client_request_id: str
    title: str
    description: str = ""
    privacy: str = "private"
    filename: str
    size: int
    mime_type: str = ""


def error(status: int, message: str, code: str = "error") -> JSONResponse:
    return JSONResponse({"error": code, "message": message}, status_code=status)


class OAuthStates:
    """One-time, short-lived `state` values, each tied to the browser that started sign-in."""

    def __init__(self) -> None:
        self._items: dict[str, dict] = {}
        self._lock = threading.Lock()

    def new(self) -> tuple[str, str, str]:
        state = secrets.token_urlsafe(32)
        binding = secrets.token_urlsafe(32)
        verifier = secrets.token_urlsafe(64)
        with self._lock:
            now = time.time()
            self._items = {k: v for k, v in self._items.items() if v["expires"] > now}
            self._items[state] = {
                "binding": hashlib.sha256(binding.encode()).hexdigest(),
                "verifier": verifier,
                "expires": now + STATE_TTL,
            }
        return state, binding, verifier

    def consume(self, state: str, binding: str | None) -> str | None:
        """Return the PKCE verifier if the state is genuine, else None. Always single-use."""
        with self._lock:
            item = self._items.pop(state, None)
        if not item or item["expires"] < time.time() or not binding:
            return None
        if not hmac.compare_digest(item["binding"], hashlib.sha256(binding.encode()).hexdigest()):
            return None
        return item["verifier"]


def validate(body: PublishRequest, max_bytes: int) -> str | None:
    title = body.title.strip()
    if not title:
        return "Please enter a title."
    if len(title) > 100:
        return "The title can be at most 100 characters."
    if "<" in title or ">" in title:
        return "The title cannot contain < or > characters."
    if len(body.description.encode("utf-8")) > 5000:
        return "The description is too long (YouTube allows 5,000 bytes)."
    if "<" in body.description or ">" in body.description:
        return "The description cannot contain < or > characters."
    if body.privacy not in PRIVACY:
        return "Choose Private, Unlisted or Public."
    ext = ("." + body.filename.rsplit(".", 1)[-1].lower()) if "." in body.filename else ""
    if not (body.mime_type.startswith("video/") or ext in VIDEO_EXT):
        return "That file does not look like a video. Choose an MP4, MOV, WEBM or similar file."
    if body.size <= 0:
        return "The video file is empty."
    if body.size > max_bytes:
        return f"The video is larger than the {max_bytes // (1024 * 1024)} MB limit."
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,64}", body.client_request_id):
        return "Invalid request. Reload the page and try again."
    return None


def create_app(
    settings: Settings | None = None,
    transport: httpx.BaseTransport | None = None,
    sleep=time.sleep,  # noqa: ANN001
) -> FastAPI:
    settings = settings or Settings.from_env()
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    for leftover in settings.upload_dir.glob("*.upload"):  # from a previous run
        leftover.unlink(missing_ok=True)

    google = GoogleClient(settings.client_id, settings.client_secret, transport)
    tokens = TokenStore(settings.token_file, google)
    jobs = JobManager(
        google=google,
        tokens=tokens,
        upload_dir=settings.upload_dir,
        chunk_size=settings.chunk_size,
        poll_interval=settings.poll_interval,
        processing_timeout=settings.processing_timeout,
        sleep=sleep,
    )
    states = OAuthStates()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    frontend = settings.frontend_url

    app = FastAPI(title="Video Publisher", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings, app.state.jobs, app.state.tokens = settings, jobs, tokens
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[frontend, frontend.replace("localhost", "127.0.0.1")],
        allow_methods=["GET", "POST", "PUT"],
        allow_headers=["Content-Type", "X-Requested-With"],
    )
    # Refuse requests addressed to any other host name (blocks DNS-rebinding tricks).
    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
    )

    def from_page(request: Request) -> bool:
        """State-changing calls must come from our own page (custom header + right origin)."""
        if request.headers.get("x-requested-with") != "VideoPublisher":
            return False
        origin = request.headers.get("origin")
        allowed = {frontend, frontend.replace("localhost", "127.0.0.1")}
        return origin is None or origin in allowed

    def back_to_page(**params: str) -> RedirectResponse:
        resp = RedirectResponse(f"{frontend}/?{urlencode(params)}", status_code=303)
        resp.delete_cookie(STATE_COOKIE, path="/oauth")
        return resp

    @app.get("/api/health")
    def health() -> dict:
        return {"ok": True, "app": "video-publisher"}

    @app.get("/api/status")
    def status() -> dict:
        record = tokens.load()
        return {
            "mode": "mock" if settings.mock_mode else "live",
            "configured": settings.configured,
            "connected": bool(record),
            "channel": (record or {}).get("channel"),
            "max_upload_mb": settings.max_upload_mb,
        }

    @app.get("/oauth/google/start")
    def oauth_start() -> RedirectResponse:
        if not settings.configured:
            return back_to_page(auth_error="not_configured")
        state, binding, verifier = states.new()
        challenge = (
            base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
            .rstrip(b"=")
            .decode()
        )
        if settings.mock_mode:
            # Mock demonstration: skip Google's sign-in page and come straight back,
            # exactly as Google would after the user clicks "Allow".
            url = f"{settings.redirect_uri}?" + urlencode({"state": state, "code": "mock-code"})
        else:
            url = google.authorization_url(
                redirect_uri=settings.redirect_uri,
                scopes=SCOPES,
                state=state,
                code_challenge=challenge,
            )
        resp = RedirectResponse(url, status_code=302)
        resp.set_cookie(
            STATE_COOKIE, binding, max_age=STATE_TTL, httponly=True, samesite="lax", path="/oauth"
        )
        return resp

    @app.get("/oauth/google/callback")
    def oauth_callback(
        request: Request, state: str = "", code: str = "", error: str = ""
    ) -> RedirectResponse:
        verifier = states.consume(state, request.cookies.get(STATE_COOKIE)) if state else None
        if not verifier:
            return back_to_page(auth_error="bad_state")
        if error:
            return back_to_page(
                auth_error="access_denied" if error == "access_denied" else "google_error"
            )
        if not code:
            return back_to_page(auth_error="google_error")
        try:
            body = google.exchange_code(
                code=code, redirect_uri=settings.redirect_uri, code_verifier=verifier
            )
            granted = set(str(body.get("scope", "")).split())
            if not set(SCOPES) <= granted:
                google.revoke(body.get("refresh_token") or body["access_token"])
                return back_to_page(auth_error="missing_scope")
            channel = google.my_channel(body["access_token"])
            if not channel:
                return back_to_page(auth_error="no_channel")
        except GoogleError:
            return back_to_page(auth_error="exchange_failed")
        tokens.save_from_google(body, channel)
        return back_to_page(connected="1")

    @app.post("/api/disconnect")
    def disconnect(request: Request):  # noqa: ANN202
        if not from_page(request):
            return error(403, "This request was not sent by the Video Publisher page.", "forbidden")
        if jobs.active():
            return error(409, "Wait for the current publish to finish before disconnecting.", "busy")
        record = tokens.load()
        if record:
            google.revoke(record.get("refresh_token") or record.get("access_token", ""))
        tokens.clear()
        return {"ok": True}

    @app.post("/api/publish")
    async def publish(request: Request):  # noqa: ANN202
        if not from_page(request):
            return error(403, "This request was not sent by the Video Publisher page.", "forbidden")
        try:
            body = PublishRequest.model_validate(await request.json())
        except (ValueError, ValidationError):
            return error(422, "Invalid request. Reload the page and try again.", "invalid")
        if not settings.configured:
            return error(400, "Google sign-in is not set up yet (see SETUP_GOOGLE_CLOUD.md).",
                         "not_configured")
        if not tokens.load():
            return error(401, "Connect a YouTube account first.", "not_connected")
        problem = validate(body, max_bytes)
        if problem:
            return error(422, problem, "invalid")
        try:
            job, created = jobs.create(
                client_request_id=body.client_request_id,
                title=body.title.strip(),
                description=body.description,
                privacy=body.privacy,
                filename=body.filename,
                size=body.size,
                mime_type=body.mime_type if body.mime_type.startswith("video/")
                else "application/octet-stream",
            )
        except RuntimeError:
            return error(409, "A video is already being published. Please wait for it to finish.",
                         "busy")
        return JSONResponse({"job": job.public(), "created": created},
                            status_code=201 if created else 200)

    @app.put("/api/jobs/{job_id}/file")
    async def receive_file(job_id: str, request: Request):  # noqa: ANN202
        if not from_page(request):
            return error(403, "This request was not sent by the Video Publisher page.", "forbidden")
        job = jobs.get(job_id)
        if not job:
            return error(404, "Unknown publish request.", "not_found")
        with jobs.lock:  # only the first file upload for a job is accepted
            if job.state != "waiting_for_file":
                return error(409, "This video was already sent.", "duplicate")
            job.state = "receiving"
        path = jobs.file_path(job)
        received = 0
        try:
            with path.open("wb") as fh:
                async for piece in request.stream():
                    received += len(piece)
                    if received > job.size:
                        jobs.receive_failed(job, "The file is larger than announced.")
                        return error(400, "The file is larger than announced.", "invalid")
                    fh.write(piece)
                    job.received_bytes = received
        except Exception:  # noqa: BLE001 - browser closed / network dropped mid-transfer
            jobs.receive_failed(job, "The video did not finish reaching the local server.")
            return error(400, "The video did not finish reaching the local server.", "incomplete")
        if received != job.size:
            jobs.receive_failed(job, "The video did not finish reaching the local server.")
            return error(400, "The video did not finish reaching the local server.", "incomplete")
        jobs.start(job)
        return {"job": job.public()}

    @app.get("/api/jobs/current")
    def current_job() -> dict:
        job = jobs.active() or jobs.latest()
        return {"job": job.public() if job else None}

    @app.get("/api/jobs/{job_id}")
    def job_status(job_id: str):  # noqa: ANN202
        job = jobs.get(job_id)
        if not job:
            return error(404, "Unknown publish request.", "not_found")
        return {"job": job.public()}

    return app
