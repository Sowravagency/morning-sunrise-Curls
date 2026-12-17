#!/usr/bin/env python3
"""
Good Morning Sarala - Pixel Art Beach Sunrise
A cute pixel-art Python web app that transitions from a starry night beach
into a glowing morning sunrise with waves, chirping birds, flying seagulls,
and a fisherman deploying his net after one simple cute task.
"""

import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"


class BeachHandler(SimpleHTTPRequestHandler):
    """Serves the pixel-art Good Morning Sarala web app."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(STATIC_DIR), **kwargs)

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, format, *args):
        print(f"[Beach Server] {self.address_string()} - {format % args}")


def main():
    port = int(os.environ.get("PORT", 8081))
    server = ThreadingHTTPServer(("0.0.0.0", port), BeachHandler)
    print(f"🌅 Good Morning Sarala running at http://localhost:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n☀️ Have a wonderful day! Server stopped.")
        server.server_close()


if __name__ == "__main__":
    main()
