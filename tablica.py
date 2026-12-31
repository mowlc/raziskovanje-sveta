"""Optional, temporary preview for tablets on a trusted private Wi-Fi network."""
import ipaddress
import os
import re
import secrets
import subprocess
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
FILES = {"index.html", "styles.css", "app.js", "player.mjs", "atlas.mjs",
         "interactions.mjs", "landmarks.mjs", "media.mjs"}


def preview_prefix():
    key = ROOT / ".tablica.key"
    try:
        fd = os.open(key, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError:
        token = key.read_text(encoding="ascii").strip()
        if not re.fullmatch(r"[a-z0-9]{24}", token):
            sys.exit("Neveljavna datoteka .tablica.key. Preveri jo pred ponovnim zagonom.")
    else:
        token = secrets.token_hex(12)
        with os.fdopen(fd, "w", encoding="ascii") as output:
            output.write(token + "\n")
    return "/" + token + "/"


def local_host(address):
    if sys.platform == "darwin" and len(sys.argv) == 1:
        name = subprocess.run(["scutil", "--get", "LocalHostName"],
                              capture_output=True, text=True).stdout.strip()
        if name:
            return name + ".local"
    return address


class Preview(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".mjs": "text/javascript"}

    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT))

    def log_request(self, *args):
        pass  # Keep the temporary link out of access logs.

    def end_headers(self):
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "private, no-store")
        super().end_headers()

    def send_head(self):
        path = urlsplit(self.path).path
        prefix = self.server.preview_prefix
        if path.startswith(prefix):
            name = unquote(path[len(prefix):]) or "index.html"
            target = (ROOT / name).resolve()
            if (name in FILES or name.startswith("original-assets/")) and (
                target == ROOT / name and target.is_file()
            ):
                self.path = "/" + (path[len(prefix):] or "index.html")
                return super().send_head()
        self.send_error(404)


def main():
    address = sys.argv[1] if len(sys.argv) > 1 else ""
    if not address and sys.platform == "darwin":
        address = subprocess.run(["ipconfig", "getifaddr", "en0"],
                                 capture_output=True, text=True).stdout.strip()
    try:
        ip = ipaddress.IPv4Address(address)
    except ValueError:
        sys.exit("Podaj naslov IPv4 računalnika v omrežju Wi-Fi, npr. python3 tablica.py 192.168.1.12")
    if not any(ip in ipaddress.ip_network(block) for block in
               ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")):
        sys.exit("Uporabi zasebni naslov IPv4 računalnika.")
    with ThreadingHTTPServer((address, 5174), Preview) as server:
        server.preview_prefix = preview_prefix()
        host = local_host(address)
        print(f"Shrani med zaznamke: http://{host}:5174{server.preview_prefix}")
        if host != address:
            print(f"Če .local ne deluje ali želiš prejšnji napredek: http://{address}:5174{server.preview_prefix}")
        print("Za konec pritisni Ctrl+C.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
