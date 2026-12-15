"""Serves the Video Publisher page on http://localhost:3100 (Python standard library only)."""

import http.server
import os
import socketserver

PORT = 3100
ROOT = os.path.dirname(os.path.abspath(__file__))
FILES = {"/": "index.html", "/index.html": "index.html", "/app.js": "app.js", "/styles.css": "styles.css"}
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8"}
CSP = ("default-src 'self'; connect-src 'self' http://localhost:8100; media-src blob:; "
       "img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'")


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        name = FILES.get(self.path.split("?", 1)[0])
        if not name:
            self.send_error(404)
            return
        with open(os.path.join(ROOT, name), "rb") as fh:
            body = fh.read()
        self.send_response(200)
        self.send_header("Content-Type", TYPES[os.path.splitext(name)[1]])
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
        print(f"Video Publisher page: http://localhost:{PORT}")
        httpd.serve_forever()
