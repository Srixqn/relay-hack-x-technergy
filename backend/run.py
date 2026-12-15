"""Starts the Video Publisher backend on http://localhost:8100 (this computer only)."""

import os
import sys

import uvicorn

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

if __name__ == "__main__":
    uvicorn.run("app.main:create_app", factory=True, host="127.0.0.1", port=8100,
                log_level="info", access_log=False, app_dir=HERE)
