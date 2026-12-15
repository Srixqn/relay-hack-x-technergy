"""Server-side storage of the one connected YouTube account.

Tokens live only in `data/token.json` on this computer (the folder is gitignored).
They are never sent to the browser: the page only ever sees the channel name.
"""

from __future__ import annotations

import json
import os
import threading
import time
from pathlib import Path

from .google import GoogleClient, GoogleError

REFRESH_MARGIN = 120  # refresh when fewer than 2 minutes of life remain


class TokenStore:
    def __init__(self, path: Path, google: GoogleClient) -> None:
        self.path = path
        self.google = google
        self._lock = threading.RLock()

    def load(self) -> dict | None:
        with self._lock:
            if not self.path.exists():
                return None
            try:
                return json.loads(self.path.read_text("utf-8"))
            except (OSError, ValueError):
                return None

    def save(self, record: dict) -> None:
        with self._lock:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self.path.with_suffix(".tmp")
            tmp.write_text(json.dumps(record, indent=2), "utf-8")
            os.replace(tmp, self.path)

    def clear(self) -> None:
        with self._lock:
            self.path.unlink(missing_ok=True)

    def save_from_google(self, token_body: dict, channel: dict) -> None:
        self.save(
            {
                "access_token": token_body["access_token"],
                "refresh_token": token_body.get("refresh_token"),
                "expires_at": time.time() + int(token_body.get("expires_in", 3600)),
                "scopes": str(token_body.get("scope", "")).split(),
                "channel": channel,
                "connected_at": time.time(),
            }
        )

    def access_token(self, force_refresh: bool = False) -> str:
        """Return a valid access token, refreshing it automatically when needed."""
        with self._lock:
            record = self.load()
            if not record:
                raise GoogleError("No YouTube account is connected.", status=401)
            fresh = record.get("expires_at", 0) - time.time() > REFRESH_MARGIN
            if fresh and not force_refresh:
                return record["access_token"]
            if not record.get("refresh_token"):
                raise GoogleError(
                    "The YouTube connection has expired. Disconnect and connect again.",
                    status=401,
                )
            body = self.google.refresh(record["refresh_token"])
            record["access_token"] = body["access_token"]
            record["expires_at"] = time.time() + int(body.get("expires_in", 3600))
            if body.get("refresh_token"):
                record["refresh_token"] = body["refresh_token"]
            self.save(record)
            return record["access_token"]
