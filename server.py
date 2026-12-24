"""Optional local JSON interface for the same batch matcher."""

import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from matcher import match_listings


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != "/match":
            return self.reply(404, {"error": "Use POST /match"})
        if self.headers.get_content_type() != "application/json":
            return self.reply(415, {"error": "Expected application/json"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 5_000_000:
                return self.reply(413, {"error": "Expected 1 to 5,000,000 bytes"})
            rows = json.loads(self.rfile.read(length))
            result = match_listings(rows)
        except (ValueError, RecursionError) as exc:
            return self.reply(400, {"error": str(exc)})
        self.reply(200, result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as httpd:
        print(f"POST a JSON array to http://127.0.0.1:{args.port}/match")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
