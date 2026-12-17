"""Preview the static site with GitHub Pages-style extensionless URLs."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
PAGE_PATHS = {"/" + page.stem: str(page) for page in ROOT.glob("*.html")}


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        page = PAGE_PATHS.get(urlsplit(path).path)
        return page if page else super().translate_path(path)


if __name__ == "__main__":
    handler = partial(Handler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 8765), handler) as server:
        print("Preview at http://127.0.0.1:8765/", flush=True)
        server.serve_forever()
