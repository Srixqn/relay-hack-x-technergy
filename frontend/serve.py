"""Serves the Video Publisher page (Python standard library only).

Ports come from the project's .env file (VP_FRONTEND_PORT, VP_BACKEND_PORT), defaults 3100 / 8100.
"""

import http.server
import json
import os
import socketserver

ROOT = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(ROOT)
FILES = {"/": "index.html", "/index.html": "index.html", "/app.js": "app.js",
         "/styles.css": "styles.css"}
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8"}


def read_env() -> dict:
    values = {}
    path = os.path.join(PROJECT, ".env")
    if os.path.exists(path):
        with open(path, encoding="utf-8-sig") as fh:
            for line in fh:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    key, _, value = line.partition("=")
                    values[key.strip()] = value.strip().strip('"').strip("'")
    values.update({k: v for k, v in os.environ.items() if k.startswith("VP_")})
    return values


def port(values: dict, key: str, default: int) -> int:
    try:
        return int(values.get(key) or default)
    except ValueError:
        return default


ENV = read_env()
PORT = port(ENV, "VP_FRONTEND_PORT", 3100)
API = f"http://localhost:{port(ENV, 'VP_BACKEND_PORT', 8100)}"
CSP = (f"default-src 'self'; connect-src 'self' {API}; media-src blob:; img-src 'self' data:; "
       "style-src 'self'; script-src 'self'; frame-ancestors 'none'")


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        path = self.path.split("?", 1)[0]
        if path == "/config.js":
            body = f"window.VP_CONFIG = {json.dumps({'api': API})};\n".encode()
            ctype = TYPES[".js"]
        else:
            name = FILES.get(path)
            if not name:
                self.send_error(404)
                return
            with open(os.path.join(ROOT, name), "rb") as fh:
                body = fh.read()
            ctype = TYPES[os.path.splitext(name)[1]]
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = False


if __name__ == "__main__":
    with Server(("127.0.0.1", PORT), Handler) as httpd:
        print(f"Video Publisher page: http://localhost:{PORT}  (server: {API})", flush=True)
        httpd.serve_forever()
