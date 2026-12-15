"""MOCK demonstration server: the real backend wired to a FAKE YouTube.

* Nothing is ever sent to Google or YouTube.
* Uses its own throw-away folder (data/mock), so a real connection in data/token.json is untouched.
* Started by START_MOCK_DEMO.bat, or from the backend folder:  python -m mock.server
"""

import shutil
import sys
from pathlib import Path

import uvicorn

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from mock.fake_google import FakeGoogle  # noqa: E402


def build():  # noqa: ANN201
    real = Settings.from_env()
    data = real.data_dir / "mock"
    shutil.rmtree(data, ignore_errors=True)  # fresh mock state on every start
    data.mkdir(parents=True, exist_ok=True)
    fake = FakeGoogle()
    fake.unique_ids = True
    fake.chunk_delay = 0.3  # slow enough to watch the progress bar
    fake.processing_polls_before_done = 3
    settings = Settings(
        client_id="mock-client-id",
        client_secret="mock-client-secret",
        redirect_uri=f"http://localhost:{real.backend_port}/oauth/google/callback",
        frontend_url=real.frontend_url,
        data_dir=data,
        max_upload_mb=real.max_upload_mb,
        chunk_size=1024 * 1024,
        poll_interval=1.0,
        backend_port=real.backend_port,
        mock_mode=True,
    )
    return create_app(settings, transport=fake.transport()), settings


if __name__ == "__main__":
    app, settings = build()
    print("=" * 60)
    print(" MOCK MODE - fake YouTube. Nothing is uploaded anywhere.")
    print("=" * 60, flush=True)
    uvicorn.run(app, host="127.0.0.1", port=settings.backend_port, log_level="info",
                access_log=False)
