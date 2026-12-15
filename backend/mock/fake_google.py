"""A pretend Google/YouTube for the automated tests and the MOCK demonstration mode.

It is plugged in with `httpx.MockTransport`, so no request ever leaves this computer.
The real code in `app/` has no knowledge of it.
"""

from __future__ import annotations

import json
import secrets
import time
from urllib.parse import parse_qs

import httpx

SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly"
SESSION = "https://www.googleapis.com/upload/youtube/v3/videos?upload_id=FAKE_SESSION"


class FakeGoogle:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str]] = []
        self.valid_tokens = {"access-1"}
        self.token_counter = 1
        self.refreshes = 0
        self.revoked: list[str] = []
        self.sessions_created = 0
        self.metadata: dict | None = None
        self.received = bytearray()
        self.expected_size = 0
        self.processing_polls_before_done = 2
        self.polls = 0
        self.final_privacy: str | None = None  # None -> same as requested
        self.final_upload_status = "processed"
        self.rejection_reason = ""
        self.fail_chunk_once_with: int | None = None  # e.g. 503 -> transient failure
        self.expire_token_on_chunk = False
        self.start_error: dict | None = None
        self.chunk_delay = 0.0
        self.on_chunk = None  # callback(fake) after each chunk, used to observe progress
        self.on_poll = None
        self.video_id = "VID_FAKE_123"
        self.unique_ids = False  # mock demo: a fresh made-up ID for every upload

    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self.handle)

    # ---------- helpers ----------
    def _authorized(self, request: httpx.Request) -> bool:
        auth = request.headers.get("Authorization", "")
        return auth.startswith("Bearer ") and auth[7:] in self.valid_tokens

    def _new_token(self) -> str:
        self.token_counter += 1
        token = f"access-{self.token_counter}"
        self.valid_tokens = {token}
        return token

    @staticmethod
    def _err(status: int, reason: str, message: str = "error") -> httpx.Response:
        return httpx.Response(
            status, json={"error": {"code": status, "message": message, "errors": [{"reason": reason}]}}
        )

    # ---------- router ----------
    def handle(self, request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        self.calls.append((request.method, url.split("?")[0]))
        if url.startswith("https://oauth2.googleapis.com/token"):
            return self._token(parse_qs(request.content.decode()))
        if url.startswith("https://oauth2.googleapis.com/revoke"):
            self.revoked.append(parse_qs(request.content.decode())["token"][0])
            return httpx.Response(200)
        if not self._authorized(request):
            return self._err(401, "authError", "Invalid Credentials")
        if url.startswith("https://www.googleapis.com/youtube/v3/channels"):
            return httpx.Response(
                200,
                json={"items": [{"id": "UC_FAKE", "snippet": {"title": "Demo Channel",
                                                               "thumbnails": {}}}]},
            )
        if request.method == "POST" and url.startswith("https://www.googleapis.com/upload/"):
            if self.start_error:
                return self._err(**self.start_error)
            self.sessions_created += 1
            self.received = bytearray()
            self.polls = 0
            if self.unique_ids:
                self.video_id = "MOCK" + secrets.token_hex(4).upper()
            self.metadata = json.loads(request.content)
            self.expected_size = int(request.headers["X-Upload-Content-Length"])
            return httpx.Response(200, headers={"Location": SESSION})
        if request.method == "PUT" and url == SESSION:
            return self._chunk(request)
        if url.startswith("https://www.googleapis.com/youtube/v3/videos"):
            return self._videos()
        return httpx.Response(404)

    def _token(self, form: dict) -> httpx.Response:
        grant = form["grant_type"][0]
        if grant == "authorization_code":
            code = form["code"][0]
            assert form.get("code_verifier"), "PKCE verifier must be sent"
            if code == "bad-code":
                return httpx.Response(400, json={"error": "invalid_grant"})
            scope = SCOPES if code != "readonly-only" else SCOPES.split()[1]
            return httpx.Response(200, json={
                "access_token": "access-1", "refresh_token": "refresh-1",
                "expires_in": 3599, "scope": scope, "token_type": "Bearer"})
        if grant == "refresh_token":
            self.refreshes += 1
            if form["refresh_token"][0] != "refresh-1":
                return httpx.Response(400, json={"error": "invalid_grant"})
            return httpx.Response(200, json={"access_token": self._new_token(), "expires_in": 3599})
        return httpx.Response(400, json={"error": "unsupported_grant_type"})

    def _chunk(self, request: httpx.Request) -> httpx.Response:
        crange = request.headers["Content-Range"]
        body = request.read()
        if crange.startswith("bytes */"):  # "how much do you have?"
            if len(self.received) >= self.expected_size:
                return httpx.Response(200, json={"id": self.video_id})
            hdr = {"Range": f"bytes=0-{len(self.received) - 1}"} if self.received else {}
            return httpx.Response(308, headers=hdr)
        if self.expire_token_on_chunk:
            self.expire_token_on_chunk = False
            self.valid_tokens = set()
            return self._err(401, "authError", "Invalid Credentials")
        if self.fail_chunk_once_with:
            status, self.fail_chunk_once_with = self.fail_chunk_once_with, None
            return self._err(status, "backendError", "Backend Error")
        start = int(crange.split()[1].split("-")[0])
        assert start == len(self.received), f"gap or overlap: {start} vs {len(self.received)}"
        self.received.extend(body)
        if self.chunk_delay:
            time.sleep(self.chunk_delay)
        if self.on_chunk:
            self.on_chunk(self)
        if len(self.received) >= self.expected_size:
            return httpx.Response(200, json={"id": self.video_id, "status": {"uploadStatus": "uploaded"}})
        return httpx.Response(308, headers={"Range": f"bytes=0-{len(self.received) - 1}"})

    def _videos(self) -> httpx.Response:
        self.polls += 1
        if self.on_poll:
            self.on_poll(self)
        requested = (self.metadata or {}).get("status", {}).get("privacyStatus", "private")
        done = self.polls > self.processing_polls_before_done
        status = {
            "uploadStatus": self.final_upload_status if done else "uploaded",
            "privacyStatus": self.final_privacy or requested,
        }
        if done and self.rejection_reason:
            status["rejectionReason"] = self.rejection_reason
        item = {
            "id": self.video_id,
            "snippet": {"title": (self.metadata or {}).get("snippet", {}).get("title"),
                        "channelTitle": "Demo Channel", "publishedAt": "2026-12-15T10:00:00Z"},
            "status": status,
            "processingDetails": {"processingStatus": "succeeded" if done else "processing",
                                  "processingProgress": {"partsTotal": "4",
                                                         "partsProcessed": str(min(self.polls, 4))}},
        }
        return httpx.Response(200, json={"items": [item]})
