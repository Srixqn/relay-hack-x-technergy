"""Thin client for Google OAuth 2.0 and the YouTube Data API v3.

Only plain HTTPS calls through `httpx`; tests swap in a fake Google with `httpx.MockTransport`.
Every error is turned into a `GoogleError` that carries a short, plain-English message
that is safe to show on screen (it never contains tokens or secrets).
"""

from __future__ import annotations

import time
from collections.abc import Callable, Iterator
from typing import Any
from urllib.parse import urlencode

import httpx

AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
REVOKE_URL = "https://oauth2.googleapis.com/revoke"
API = "https://www.googleapis.com/youtube/v3"
UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos"

FRIENDLY = {
    "quotaExceeded": "YouTube's daily API quota for this Google Cloud project is used up. "
    "It resets at midnight Pacific Time.",
    "uploadLimitExceeded": "This channel has reached YouTube's upload limit for now. "
    "Try again later.",
    "rateLimitExceeded": "Too many requests to YouTube in a short time. Wait a minute and retry.",
    "userRateLimitExceeded": "Too many requests to YouTube in a short time. "
    "Wait a minute and retry.",
    "youtubeSignupRequired": "This Google account has no YouTube channel yet. Create one on "
    "youtube.com, then connect again.",
    "insufficientPermissions": "Upload permission was not granted. Disconnect, connect again "
    "and tick every permission box.",
    "forbidden": "YouTube refused the request for this channel.",
    "invalidTitle": "YouTube rejected the title.",
    "invalidDescription": "YouTube rejected the description.",
    "invalid_grant": "The YouTube connection has expired or was revoked. "
    "Disconnect and connect again.",
    "authError": "The YouTube connection has expired. Disconnect and connect again.",
}


class GoogleError(Exception):
    """A failure talking to Google, with a message that is safe to show the user."""

    def __init__(
        self, message: str, *, status: int = 0, reason: str = "", transient: bool = False
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status = status
        self.reason = reason
        self.transient = transient

    @property
    def auth_expired(self) -> bool:
        return self.status == 401 or self.reason in ("invalid_grant", "authError")


def check(response: httpx.Response, context: str) -> dict[str, Any]:
    """Return the JSON body, or raise a GoogleError with a readable message."""
    if response.status_code < 400:
        try:
            return response.json() if response.content else {}
        except ValueError:
            return {}
    reason, detail = "", ""
    try:
        err = response.json().get("error", {})
        if isinstance(err, str):  # OAuth endpoints: {"error": "invalid_grant", ...}
            reason = err
            detail = str(response.json().get("error_description") or "")
        else:
            reason = str((err.get("errors") or [{}])[0].get("reason") or err.get("status") or "")
            detail = str(err.get("message") or "")
    except ValueError:
        pass
    status = response.status_code
    message = FRIENDLY.get(reason)
    if not message:
        if status == 401:
            message = FRIENDLY["authError"]
        elif status >= 500:
            message = "YouTube is having a temporary problem. Please try again in a moment."
        else:
            message = f"YouTube could not complete the {context}" + (
                f": {detail[:200]}" if detail else f" (HTTP {status})."
            )
    raise GoogleError(
        message,
        status=status,
        reason=reason,
        transient=status >= 500 or status == 429,
    )


class GoogleClient:
    def __init__(
        self, client_id: str, client_secret: str, transport: httpx.BaseTransport | None = None
    ) -> None:
        self.client_id = client_id
        self.client_secret = client_secret
        self.http = httpx.Client(
            transport=transport, timeout=httpx.Timeout(120.0, connect=20.0)
        )

    def _send(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        try:
            return self.http.request(method, url, **kwargs)
        except httpx.TimeoutException as exc:
            raise GoogleError("YouTube took too long to answer.", transient=True) from exc
        except httpx.TransportError as exc:
            raise GoogleError(
                "Could not reach Google. Check the internet connection.", transient=True
            ) from exc

    # ---------- OAuth ----------
    def authorization_url(
        self, *, redirect_uri: str, scopes: tuple[str, ...], state: str, code_challenge: str
    ) -> str:
        return f"{AUTH_URL}?" + urlencode(
            {
                "client_id": self.client_id,
                "redirect_uri": redirect_uri,
                "response_type": "code",
                "scope": " ".join(scopes),
                "access_type": "offline",  # gives a refresh token
                "prompt": "consent select_account",
                "state": state,
                "code_challenge": code_challenge,
                "code_challenge_method": "S256",
            }
        )

    def exchange_code(self, *, code: str, redirect_uri: str, code_verifier: str) -> dict:
        return check(
            self._send(
                "POST",
                TOKEN_URL,
                data={
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                    "code": code,
                    "code_verifier": code_verifier,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                },
            ),
            "sign-in",
        )

    def refresh(self, refresh_token: str) -> dict:
        return check(
            self._send(
                "POST",
                TOKEN_URL,
                data={
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token",
                },
            ),
            "token refresh",
        )

    def revoke(self, token: str) -> None:
        try:
            self._send("POST", REVOKE_URL, data={"token": token})
        except GoogleError:
            pass  # disconnecting locally still works even if Google can't be reached

    # ---------- YouTube ----------
    def my_channel(self, access_token: str) -> dict | None:
        body = check(
            self._send(
                "GET",
                f"{API}/channels",
                params={"part": "snippet", "mine": "true"},
                headers={"Authorization": f"Bearer {access_token}"},
            ),
            "channel lookup",
        )
        items = body.get("items") or []
        if not items:
            return None
        sn = items[0].get("snippet") or {}
        return {
            "id": items[0].get("id"),
            "title": sn.get("title") or "YouTube channel",
            "thumbnail": ((sn.get("thumbnails") or {}).get("default") or {}).get("url"),
        }

    def start_upload(
        self, access_token: str, *, metadata: dict, size: int, mime_type: str
    ) -> str:
        res = self._send(
            "POST",
            UPLOAD_URL,
            params={"uploadType": "resumable", "part": "snippet,status"},
            headers={
                "Authorization": f"Bearer {access_token}",
                "X-Upload-Content-Length": str(size),
                "X-Upload-Content-Type": mime_type,
            },
            json=metadata,
        )
        check(res, "upload start")
        location = res.headers.get("Location")
        if not location:
            raise GoogleError("YouTube did not open an upload session.", transient=True)
        return location

    def query_offset(self, access_token: str, session_uri: str, size: int) -> tuple[int, dict | None]:
        """Ask YouTube how many bytes it has safely received so far."""
        res = self._send(
            "PUT",
            session_uri,
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Range": f"bytes */{size}",
                "Content-Length": "0",
            },
        )
        if res.status_code in (200, 201):
            return size, check(res, "upload")
        if res.status_code == 308:
            return _next_offset(res), None
        if res.status_code == 404:
            raise GoogleError("The YouTube upload session expired. Please publish again.", status=404)
        check(res, "upload status check")
        return 0, None

    def send_chunk(
        self,
        access_token: str,
        session_uri: str,
        *,
        data: bytes,
        offset: int,
        size: int,
        on_bytes: Callable[[int], None],
    ) -> tuple[int, dict | None]:
        """Send one chunk. Returns (next offset, final video resource or None)."""
        end = offset + len(data) - 1

        def stream() -> Iterator[bytes]:
            step = 256 * 1024
            for i in range(0, len(data), step):
                piece = data[i : i + step]
                yield piece
                on_bytes(len(piece))  # bytes actually handed to the network

        res = self._send(
            "PUT",
            session_uri,
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Length": str(len(data)),
                "Content-Range": f"bytes {offset}-{end}/{size}",
            },
            content=stream(),
        )
        if res.status_code == 308:
            return _next_offset(res), None
        return size, check(res, "upload")

    def get_video(self, access_token: str, video_id: str) -> dict | None:
        body = check(
            self._send(
                "GET",
                f"{API}/videos",
                params={"part": "snippet,status,processingDetails", "id": video_id},
                headers={"Authorization": f"Bearer {access_token}"},
            ),
            "video check",
        )
        items = body.get("items") or []
        return items[0] if items else None


def _next_offset(res: httpx.Response) -> int:
    rng = res.headers.get("Range")  # e.g. "bytes=0-4194303"
    return int(rng.split("-")[1]) + 1 if rng else 0


def now() -> float:
    return time.time()
