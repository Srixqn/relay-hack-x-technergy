"""TEST ONLY: runs the backend on port 8100 against a fake Google, with a throw-away data folder.

Used to rehearse the page in a browser without credentials. Nothing is sent to Google.
Run from the backend folder:  .venv\\Scripts\\python -m tests.mock_server
"""

import json
import sys
import tempfile
import time
from pathlib import Path

import uvicorn

from app.config import Settings
from app.main import create_app
from tests.fake_google import FakeGoogle

data = Path(tempfile.mkdtemp(prefix="video-publisher-mock-"))
fake = FakeGoogle()
fake.chunk_delay = 0.25  # slow it down so progress is visible
fake.processing_polls_before_done = 3
if "--downgrade" in sys.argv:
    fake.final_privacy = "private"
(data / "token.json").write_text(json.dumps({
    "access_token": "access-1", "refresh_token": "refresh-1", "expires_at": time.time() + 3000,
    "scopes": [], "channel": {"id": "UC_FAKE", "title": "Demo Channel (mock)"},
}))
settings = Settings(client_id="mock", client_secret="mock", data_dir=data,
                    chunk_size=256 * 1024, poll_interval=1.0)
print("MOCK MODE - fake Google, data in", data, flush=True)
uvicorn.run(create_app(settings, transport=fake.transport()), host="127.0.0.1", port=8100)
