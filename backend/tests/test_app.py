"""End-to-end tests of the backend against a fake Google. No real Google call is ever made."""

from __future__ import annotations

import json
import threading
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from mock.fake_google import FakeGoogle

H = {"X-Requested-With": "VideoPublisher"}
CHUNK = 256 * 1024
VIDEO = bytes(range(256)) * 4096  # 1 MiB -> 4 chunks of 256 KiB
ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
def fake() -> FakeGoogle:
    return FakeGoogle()


def make(tmp_path, fake, configured=True):  # noqa: ANN001, ANN201
    settings = Settings(
        client_id="test-client-id" if configured else "",
        client_secret="test-secret" if configured else "",
        data_dir=tmp_path,
        max_upload_mb=5,
        chunk_size=CHUNK,
        poll_interval=0,
        processing_timeout=10,
    )
    app = create_app(settings, transport=fake.transport(), sleep=lambda s: None)
    return app, TestClient(app, follow_redirects=False)


@pytest.fixture
def client(tmp_path, fake):  # noqa: ANN001, ANN201
    return make(tmp_path, fake)[1]


def connect(client: TestClient, code: str = "good-code"):  # noqa: ANN201
    start = client.get("/oauth/google/start")
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
    return client.get("/oauth/google/callback", params={"state": state, "code": code})


def redirect_params(resp) -> dict:  # noqa: ANN001
    assert resp.status_code in (302, 303)
    loc = resp.headers["location"]
    assert loc.startswith("http://localhost:3100/")
    return {k: v[0] for k, v in parse_qs(urlparse(loc).query).items()}


def publish(client: TestClient, **overrides):  # noqa: ANN201
    body = {
        "client_request_id": overrides.pop("client_request_id", f"req-{time.time_ns()}"),
        "title": "My demo video",
        "description": "Uploaded from the test suite",
        "privacy": "private",
        "filename": "clip.mp4",
        "size": len(VIDEO),
        "mime_type": "video/mp4",
    }
    body.update(overrides)
    return client.post("/api/publish", json=body, headers=H)


def wait(client: TestClient, job_id: str, timeout: float = 10) -> dict:
    end = time.time() + timeout
    while time.time() < end:
        job = client.get(f"/api/jobs/{job_id}").json()["job"]
        if job["state"] in ("published", "failed"):
            return job
        time.sleep(0.02)
    raise AssertionError("job never finished")


def full_publish(client: TestClient, **overrides) -> dict:
    res = publish(client, **overrides)
    assert res.status_code == 201, res.text
    job_id = res.json()["job"]["id"]
    put = client.put(f"/api/jobs/{job_id}/file", content=VIDEO, headers=H)
    assert put.status_code == 200, put.text
    return wait(client, job_id)


# ---------------- status & OAuth ----------------
def test_status_when_not_configured(tmp_path, fake):  # noqa: ANN001
    _, c = make(tmp_path, fake, configured=False)
    s = c.get("/api/status").json()
    assert s["configured"] is False and s["connected"] is False
    assert redirect_params(c.get("/oauth/google/start")) == {"auth_error": "not_configured"}


def test_oauth_start_redirects_to_google_with_minimum_scopes(client):  # noqa: ANN001
    res = client.get("/oauth/google/start")
    assert res.status_code == 302
    url = urlparse(res.headers["location"])
    assert url.netloc == "accounts.google.com"
    q = {k: v[0] for k, v in parse_qs(url.query).items()}
    assert q["client_id"] == "test-client-id"
    assert q["redirect_uri"] == "http://localhost:8100/oauth/google/callback"
    assert q["scope"].split() == [
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube.readonly",
    ]
    assert q["access_type"] == "offline" and q["code_challenge_method"] == "S256"
    assert len(q["state"]) >= 32
    cookie = res.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "path=/oauth" in cookie


def test_oauth_callback_connects_and_never_exposes_tokens(client, fake, tmp_path):  # noqa: ANN001
    assert redirect_params(connect(client)) == {"connected": "1"}
    status = client.get("/api/status")
    body = status.json()
    assert body["connected"] is True and body["channel"]["title"] == "Demo Channel"
    assert "access-1" not in status.text and "refresh-1" not in status.text
    saved = json.loads((tmp_path / "token.json").read_text())
    assert saved["refresh_token"] == "refresh-1"  # stored server-side only


@pytest.mark.parametrize("case", ["unknown_state", "no_cookie", "wrong_cookie", "reused_state", "empty"])
def test_oauth_callback_rejects_bad_state(client, tmp_path, case):  # noqa: ANN001
    start = client.get("/oauth/google/start")
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
    params = {"state": state, "code": "good-code"}
    if case == "unknown_state":
        params["state"] = "forged-state-value-forged-state-value"
    elif case == "no_cookie":
        client.cookies.clear()
    elif case == "wrong_cookie":
        client.cookies.clear()
        client.cookies.set("vp_oauth_binding", "attacker-value", path="/oauth")
    elif case == "reused_state":
        assert redirect_params(client.get("/oauth/google/callback", params=params)) == {"connected": "1"}
        (tmp_path / "token.json").unlink()
    elif case == "empty":
        params = {"code": "good-code"}
    res = client.get("/oauth/google/callback", params=params)
    assert redirect_params(res) == {"auth_error": "bad_state"}
    assert not (tmp_path / "token.json").exists()


def test_oauth_user_cancelled(client):  # noqa: ANN001
    start = client.get("/oauth/google/start")
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
    res = client.get("/oauth/google/callback", params={"state": state, "error": "access_denied"})
    assert redirect_params(res) == {"auth_error": "access_denied"}


def test_oauth_missing_upload_scope_is_refused(client, fake):  # noqa: ANN001
    assert redirect_params(connect(client, "readonly-only")) == {"auth_error": "missing_scope"}
    assert client.get("/api/status").json()["connected"] is False
    assert fake.revoked  # the partial grant is handed back to Google


def test_oauth_bad_code(client):  # noqa: ANN001
    assert redirect_params(connect(client, "bad-code")) == {"auth_error": "exchange_failed"}


def test_disconnect(client, fake, tmp_path):  # noqa: ANN001
    connect(client)
    assert client.post("/api/disconnect").status_code == 403  # no page header
    assert client.post("/api/disconnect", headers=H).json() == {"ok": True}
    assert fake.revoked == ["refresh-1"]
    assert not (tmp_path / "token.json").exists()
    assert client.get("/api/status").json()["connected"] is False


def test_foreign_origin_and_host_rejected(client):  # noqa: ANN001
    connect(client)
    res = client.post("/api/disconnect", headers={**H, "Origin": "https://evil.example"})
    assert res.status_code == 403
    assert client.get("/api/status", headers={"Host": "evil.example"}).status_code == 400


# ---------------- validation ----------------
def test_publish_requires_connection(client):  # noqa: ANN001
    res = publish(client)
    assert res.status_code == 401 and res.json()["message"] == "Connect a YouTube account first."


@pytest.mark.parametrize(
    ("override", "message"),
    [
        ({"title": "   "}, "Please enter a title."),
        ({"title": "x" * 101}, "The title can be at most 100 characters."),
        ({"title": "a <b>"}, "The title cannot contain < or > characters."),
        ({"description": "é" * 2501}, "The description is too long (YouTube allows 5,000 bytes)."),
        ({"privacy": "friends"}, "Choose Private, Unlisted or Public."),
        ({"filename": "notes.pdf", "mime_type": "application/pdf"}, "That file does not look like a video."),
        ({"size": 0}, "The video file is empty."),
        ({"size": 6 * 1024 * 1024}, "The video is larger than the 5 MB limit."),
    ],
)
def test_publish_validation_errors(client, fake, override, message):  # noqa: ANN001
    connect(client)
    res = publish(client, **override)
    assert res.status_code == 422
    assert res.json()["message"].startswith(message)
    assert fake.sessions_created == 0  # nothing was sent to YouTube


def test_publish_needs_page_header(client):  # noqa: ANN001
    connect(client)
    res = client.post("/api/publish", json={})
    assert res.status_code == 403


# ---------------- the upload itself ----------------
def test_full_publish_with_real_progress(client, fake):  # noqa: ANN001
    connect(client)
    app = client.app
    progress, states_at_poll = [], []
    fake.on_chunk = lambda f: progress.append(
        (len(f.received), next(iter(app.state.jobs.jobs.values())).sent_bytes)
    )
    fake.on_poll = lambda f: states_at_poll.append(next(iter(app.state.jobs.jobs.values())).state)

    job = full_publish(client)

    assert job["state"] == "published", job
    assert job["video_id"] == "VID_FAKE_123"
    assert job["video_url"] == "https://www.youtube.com/watch?v=VID_FAKE_123"
    assert job["verified"]["privacy"] == "private" and job["verified"]["upload_status"] == "processed"
    assert bytes(fake.received) == VIDEO  # YouTube got exactly the file
    assert fake.metadata["status"]["privacyStatus"] == "private"
    assert fake.metadata["snippet"]["title"] == "My demo video"
    # Progress is measured from bytes really sent: 4 chunks, rising each time.
    assert [r for r, _ in progress] == [CHUNK, 2 * CHUNK, 3 * CHUNK, 4 * CHUNK]
    assert all(sent == received for received, sent in progress)
    # While YouTube still said "uploaded" (not processed), we never claimed success.
    assert states_at_poll[:2] == ["processing", "processing"]
    assert job["upload_percent"] == 100


def test_privacy_default_and_downgrade_is_reported(client, fake):  # noqa: ANN001
    connect(client)
    fake.final_privacy = "private"  # what Google does for unverified apps
    job = full_publish(client, privacy="public")
    assert job["state"] == "published"
    assert job["verified"]["privacy"] == "private"
    assert "set this video to Private" in job["note"]


def test_duplicate_submissions_are_blocked(client, fake):  # noqa: ANN001
    connect(client)
    first = publish(client, client_request_id="click-0001")
    assert first.status_code == 201
    job_id = first.json()["job"]["id"]
    # The same click arriving twice returns the same job, not a new one.
    again = publish(client, client_request_id="click-0001")
    assert again.status_code == 200 and again.json()["job"]["id"] == job_id
    # A different publish while one is running is refused.
    other = publish(client, client_request_id="click-0002")
    assert other.status_code == 409
    assert other.json()["message"] == "A video is already being published. Please wait for it to finish."
    assert client.put(f"/api/jobs/{job_id}/file", content=VIDEO, headers=H).status_code == 200
    second_file = client.put(f"/api/jobs/{job_id}/file", content=VIDEO, headers=H)
    assert second_file.status_code == 409
    assert wait(client, job_id)["state"] == "published"
    assert fake.sessions_created == 1  # exactly one video created on YouTube
    # Once finished, the next video can be published.
    assert publish(client, client_request_id="click-0003").status_code == 201


def test_incomplete_file_fails_cleanly(client, fake, tmp_path):  # noqa: ANN001
    connect(client)
    job_id = publish(client).json()["job"]["id"]
    res = client.put(f"/api/jobs/{job_id}/file", content=VIDEO[:1000], headers=H)
    assert res.status_code == 400
    assert res.json()["message"] == "The video did not finish reaching the local server."
    job = client.get(f"/api/jobs/{job_id}").json()["job"]
    assert job["state"] == "failed" and fake.sessions_created == 0
    assert not list((tmp_path / "uploads").glob("*.upload"))  # temp file removed


def test_expired_access_token_is_refreshed_automatically(client, fake, tmp_path):  # noqa: ANN001
    connect(client)
    record = json.loads((tmp_path / "token.json").read_text())
    record["expires_at"] = 0
    (tmp_path / "token.json").write_text(json.dumps(record))
    assert full_publish(client)["state"] == "published"
    assert fake.refreshes == 1


def test_token_rejected_mid_upload_is_refreshed(client, fake):  # noqa: ANN001
    connect(client)
    fake.expire_token_on_chunk = True
    job = full_publish(client)
    assert job["state"] == "published" and fake.refreshes == 1
    assert bytes(fake.received) == VIDEO


def test_temporary_youtube_error_resumes_without_duplicating_bytes(client, fake):  # noqa: ANN001
    connect(client)
    fake.fail_chunk_once_with = 503
    job = full_publish(client)
    assert job["state"] == "published"
    assert bytes(fake.received) == VIDEO and fake.sessions_created == 1


def test_quota_error_is_understandable(client, fake, tmp_path):  # noqa: ANN001
    connect(client)
    fake.start_error = {"status": 403, "reason": "quotaExceeded"}
    job = full_publish(client)
    assert job["state"] == "failed"
    assert "daily API quota" in job["error"]
    assert job["video_id"] is None
    assert not list((tmp_path / "uploads").glob("*.upload"))


def test_rejected_by_youtube_is_failure_not_success(client, fake):  # noqa: ANN001
    connect(client)
    fake.final_upload_status = "rejected"
    fake.rejection_reason = "duplicate"
    job = full_publish(client)
    assert job["state"] == "failed"
    assert job["error"] == "YouTube rejected it as a duplicate of a video already on this channel."
    assert job["verified"] is None


def test_revoked_connection_message(client, fake, tmp_path):  # noqa: ANN001
    connect(client)
    record = json.loads((tmp_path / "token.json").read_text())
    record.update(expires_at=0, refresh_token="revoked")
    (tmp_path / "token.json").write_text(json.dumps(record))
    job = full_publish(client)
    assert job["state"] == "failed"
    assert job["error"] == "The YouTube connection has expired or was revoked. Disconnect and connect again."


def test_current_job_endpoint_for_page_reload(client, fake):  # noqa: ANN001
    connect(client)
    assert client.get("/api/jobs/current").json() == {"job": None}
    job = full_publish(client)
    assert client.get("/api/jobs/current").json()["job"]["id"] == job["id"]


# ---------------- the page & project hygiene ----------------
def test_page_is_served_and_has_required_controls():
    import importlib.util
    import urllib.request

    spec = importlib.util.spec_from_file_location("serve", ROOT / "frontend" / "serve.py")
    serve = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(serve)
    httpd = serve.Server(("127.0.0.1", 0), serve.Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    try:
        port = httpd.server_address[1]
        html = urllib.request.urlopen(f"http://127.0.0.1:{port}/").read().decode()
        for needed in ('id="connect-btn"', 'id="file"', 'id="preview"', 'id="title"',
                       'id="description"', 'value="private" checked', 'value="unlisted"',
                       'value="public"', 'id="publish-btn"', "Video Publisher"):
            assert needed in html
        assert urllib.request.urlopen(f"http://127.0.0.1:{port}/app.js").status == 200
    finally:
        httpd.shutdown()


def project_files():  # noqa: ANN201
    """Every file that would go into the repository (ignored/private folders skipped)."""
    skip = {".venv", "data", "logs", "__pycache__", ".pytest_cache", ".git"}
    for path in ROOT.rglob("*"):
        if path.is_file() and not (skip & set(path.relative_to(ROOT).parts)) and path.name != ".env":
            yield path


def test_no_foreign_branding_absolute_paths_or_secrets_in_project():
    import re

    banned = [b"rel" + b"ay", b"auto" + b"karta"]  # spelled in pieces so this file passes
    secret_patterns = [
        rb"GOCSPX-[A-Za-z0-9_-]{10,}",  # Google client secret
        rb"ya29\.[A-Za-z0-9_-]{20,}",  # Google access token
        rb"1//0[A-Za-z0-9_-]{20,}",  # Google refresh token
        rb"\d{6,}-[a-z0-9]{20,}\.apps\.googleusercontent\.com",  # real client ID
    ]
    absolute = re.compile(rb"\b[A-Za-z]:\\\\?(Users|YouTube|Projects)", re.I)
    for path in project_files():
        data = path.read_bytes().lower() if path.suffix != ".png" else b""
        for word in banned:
            assert word not in data, f"{word!r} found in {path}"
        raw = path.read_bytes()
        for pattern in secret_patterns:
            assert not re.search(pattern, raw), f"possible secret in {path}"
        assert not absolute.search(raw), f"absolute path in {path}"
    example = (ROOT / ".env.example").read_text()
    assert "your-client-secret" in example


def test_private_files_are_gitignored():
    rules = (ROOT / ".gitignore").read_text().split()
    for needed in (".env", "data/", "backend/.venv/", "logs/", "*.mp4"):
        assert needed in rules


# ---------------- portability & mock mode ----------------
def test_settings_use_project_relative_paths_and_ports(monkeypatch):  # noqa: ANN001
    for key in ("VP_DATA_DIR", "VP_REDIRECT_URI", "VP_FRONTEND_URL"):
        monkeypatch.setenv(key, "")
    monkeypatch.setenv("VP_BACKEND_PORT", "8200")
    monkeypatch.setenv("VP_FRONTEND_PORT", "3200")
    s = Settings.from_env()
    assert s.data_dir == ROOT / "data"
    assert s.redirect_uri == "http://localhost:8200/oauth/google/callback"
    assert s.frontend_url == "http://localhost:3200"
    assert s.backend_port == 8200


def test_page_server_publishes_backend_address():
    import importlib.util
    import urllib.request

    spec = importlib.util.spec_from_file_location("serve2", ROOT / "frontend" / "serve.py")
    serve = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(serve)
    httpd = serve.Server(("127.0.0.1", 0), serve.Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    try:
        res = urllib.request.urlopen(f"http://127.0.0.1:{httpd.server_address[1]}/config.js")
        assert res.read().decode().startswith('window.VP_CONFIG = {"api": "http://localhost:')
        assert "script-src 'self'" in res.headers["Content-Security-Policy"]
    finally:
        httpd.shutdown()


def test_mock_mode_full_flow_never_touches_real_data(tmp_path, monkeypatch):  # noqa: ANN001
    import mock.server as mock_server
    from fastapi.testclient import TestClient as TC

    real_token = tmp_path / "token.json"
    real_token.write_text('{"real": true}')
    monkeypatch.setenv("VP_DATA_DIR", str(tmp_path))
    app, settings = mock_server.build()
    assert settings.mock_mode and settings.data_dir == tmp_path / "mock"
    jobs = app.state.jobs
    jobs.sleep = lambda s: None
    jobs.poll_interval = 0
    c = TC(app, follow_redirects=False)
    assert c.get("/api/status").json()["mode"] == "mock"
    start = c.get("/oauth/google/start")
    loc = urlparse(start.headers["location"])
    assert loc.netloc.startswith("localhost:")  # straight back to us, never to Google
    params = {k: v[0] for k, v in parse_qs(loc.query).items()}
    assert redirect_params(c.get("/oauth/google/callback", params=params)) == {"connected": "1"}
    assert c.get("/api/status").json()["channel"]["title"] == "Demo Channel"
    job = full_publish(c)
    assert job["state"] == "published" and job["video_id"].startswith("MOCK")
    assert real_token.read_text() == '{"real": true}'  # the real connection is untouched


def test_placeholder_credentials_count_as_not_configured():
    s = Settings(client_id="your-client-id.apps.googleusercontent.com",
                 client_secret="your-client-secret")
    assert s.configured is False


def test_live_mode_reports_live(client):  # noqa: ANN001
    assert client.get("/api/status").json()["mode"] == "live"
