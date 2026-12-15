"""Settings for the Video Publisher backend.

Everything is read from the `.env` file in the project folder (next to README.md).
Nothing here is shared with any other application.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[2]

# Smallest set of Google permissions that does the job:
#   youtube.upload   -> upload the video
#   youtube.readonly -> read the channel name and check the uploaded video
SCOPES = (
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
)


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, "") or default)
    except ValueError:
        return default


@dataclass
class Settings:
    client_id: str = ""
    client_secret: str = ""
    redirect_uri: str = "http://localhost:8100/oauth/google/callback"
    frontend_url: str = "http://localhost:3100"
    data_dir: Path = field(default_factory=lambda: PROJECT_ROOT / "data")
    max_upload_mb: int = 2048
    chunk_size: int = 4 * 1024 * 1024  # must be a multiple of 256 KiB
    poll_interval: float = 5.0  # seconds between "is it processed yet?" checks
    processing_timeout: float = 30 * 60.0
    backend_port: int = 8100
    mock_mode: bool = False  # True only in the mock demonstration (fake YouTube)

    @property
    def configured(self) -> bool:
        placeholder = self.client_id.startswith("your-") or self.client_secret.startswith("your-")
        return bool(self.client_id and self.client_secret) and not placeholder

    @property
    def token_file(self) -> Path:
        return self.data_dir / "token.json"

    @property
    def upload_dir(self) -> Path:
        return self.data_dir / "uploads"

    @classmethod
    def from_env(cls) -> "Settings":
        load_dotenv(PROJECT_ROOT / ".env", override=False)
        chunk_mb = max(1, _int("VP_UPLOAD_CHUNK_MB", 4))
        backend_port = _int("VP_BACKEND_PORT", 8100)
        frontend_port = _int("VP_FRONTEND_PORT", 3100)
        data_dir = Path(os.environ.get("VP_DATA_DIR", "") or "data")
        if not data_dir.is_absolute():  # relative paths are inside the project folder
            data_dir = PROJECT_ROOT / data_dir
        return cls(
            client_id=os.environ.get("VP_GOOGLE_CLIENT_ID", "").strip(),
            client_secret=os.environ.get("VP_GOOGLE_CLIENT_SECRET", "").strip(),
            redirect_uri=(
                os.environ.get("VP_REDIRECT_URI", "").strip()
                or f"http://localhost:{backend_port}/oauth/google/callback"
            ),
            frontend_url=(
                os.environ.get("VP_FRONTEND_URL", "").strip()
                or f"http://localhost:{frontend_port}"
            ).rstrip("/"),
            data_dir=data_dir,
            max_upload_mb=_int("VP_MAX_UPLOAD_MB", 2048),
            chunk_size=chunk_mb * 1024 * 1024,
            backend_port=backend_port,
        )
