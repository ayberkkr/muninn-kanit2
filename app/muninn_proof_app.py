"""Muninn Proof as a desktop app on Windows.

Builds the in-browser simulation (same output as scripts/build-site.sh, without needing bash),
serves it on 127.0.0.1 only, and opens it in an Edge (or Chrome) app window: no address bar,
its own taskbar icon. Closing the window stops the server. Fonts are bundled, so it works
without internet (only the optional "real one on devnet" links point outside).

Run: pythonw app/muninn_proof_app.py   (or use the shortcut made by kisayol-olustur.ps1)
"""

import functools
import http.server
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "kanit" / "src" / "kanit" / "static"
OUT = ROOT / "site"
PREFERRED_PORT = 5173
PROFILE = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "MuninnProof" / "browser-profile"
COMMON_TAG = '<script src="static/common.js"></script>'


def build() -> None:
    """Same layout as scripts/build-site.sh: mock.js is injected before common.js."""
    shutil.rmtree(OUT, ignore_errors=True)
    (OUT / "static").mkdir(parents=True)
    shutil.copytree(SRC / "img", OUT / "static" / "img")
    shutil.copytree(SRC / "fonts", OUT / "static" / "fonts")
    for name in ("style.css", "fonts.css", "common.js", "graph.js", "fx.js", "sound.js"):
        shutil.copy2(SRC / name, OUT / "static" / name)
    shutil.copy2(SRC / "mock.js", OUT / "mock.js")
    shutil.copy2(SRC / "film.html", OUT / "film.html")
    for page in ("index.html", "app.html"):
        html = (SRC / page).read_text(encoding="utf-8")
        if COMMON_TAG not in html:
            raise RuntimeError(f"could not inject mock.js into {page}")
        html = html.replace(COMMON_TAG, '<script src="mock.js"></script>\n' + COMMON_TAG, 1)
        (OUT / page).write_text(html, encoding="utf-8", newline="\n")


def already_served(port: int) -> bool:
    """True if our site already answers on this port (a second launch reuses it)."""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/mock.js", timeout=1) as r:
            return r.status == 200
    except OSError:
        return False


def free_port() -> int:
    with socket.socket() as s:
        try:
            s.bind(("127.0.0.1", PREFERRED_PORT))
            return PREFERRED_PORT
        except OSError:
            s.bind(("127.0.0.1", 0))  # preferred port taken by something else: any free one
            return s.getsockname()[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args) -> None:  # pythonw has no console to write to
        pass


def find_browser() -> str | None:
    candidates = [
        Path(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")) / "Microsoft/Edge/Application/msedge.exe",
        Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Microsoft/Edge/Application/msedge.exe",
        Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Google/Chrome/Application/chrome.exe",
        Path(os.environ.get("LOCALAPPDATA", "")) / "Google/Chrome/Application/chrome.exe",
    ]
    return next((str(p) for p in candidates if p.is_file()), None)


def open_window(url: str) -> subprocess.Popen | None:
    browser = find_browser()
    if browser is None:
        webbrowser.open(url)
        return None
    PROFILE.mkdir(parents=True, exist_ok=True)
    # A separate profile makes this a separate browser process, so we can wait for the window to close.
    return subprocess.Popen([browser, f"--app={url}", f"--user-data-dir={PROFILE}", "--window-size=1440,900",
                             "--no-first-run", "--no-default-browser-check", "--disable-features=Translate"])


def main() -> None:
    if already_served(PREFERRED_PORT):
        build()  # pick up source changes; the running server reads files from disk
        open_window(f"http://127.0.0.1:{PREFERRED_PORT}/")
        return
    build()
    port = free_port()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(QuietHandler, directory=str(OUT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    proc = open_window(f"http://127.0.0.1:{port}/")
    if proc is not None:
        proc.wait()  # the window closed
        server.shutdown()
        return
    try:
        while True:  # no window to wait for: serve until the process is ended
            time.sleep(3600)
    except KeyboardInterrupt:
        server.shutdown()


if __name__ == "__main__":
    sys.exit(main())
