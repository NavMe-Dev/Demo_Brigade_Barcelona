"""Loopback static host with an opt-in, browser-restricted ArcGIS runtime configuration."""
import json
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from functools import partial
from neighbourhood_api import dispatch

ROOT = Path(__file__).resolve().parents[1]
CONFIG = '/data/arcgis-runtime.json'

def settings():
    values = {}
    for name in ('.env', '.env.local'):
        path = ROOT / name
        if not path.is_file():
            continue
        for line in path.read_text(encoding='utf-8-sig').splitlines():
            key, sep, value = line.strip().partition('=')
            if sep and key in ('ARCGIS_API_KEY', 'ARCGIS_IMAGERY_ENABLED'):
                values[key] = value.strip().strip('"').strip("'")
    enabled = os.environ.get('ARCGIS_IMAGERY_ENABLED', values.get('ARCGIS_IMAGERY_ENABLED', '')).lower() == 'true'
    token = os.environ.get('ARCGIS_API_KEY', values.get('ARCGIS_API_KEY', '')).strip() if enabled else ''
    return {'arcgisImageryEnabled': bool(token), 'arcgisApiKey': token}

class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if not dispatch(self, "POST"):
            self.send_error(404)

    def do_GET(self):
        if dispatch(self, "GET"):
            return
        if urlsplit(self.path).path != CONFIG:
            return super().do_GET()
        built_config = Path(self.directory) / CONFIG.lstrip("/")
        configured = settings() if Path(self.directory).resolve() == ROOT / "dist" else json.loads(built_config.read_text())
        configured['neighbourhoodApiEnabled'] = True
        payload = json.dumps(configured).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=int(os.getenv('PORT', '5173')))
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--directory', default=str(ROOT / 'dist'))
    args = parser.parse_args()
    httpd = ThreadingHTTPServer((args.host, args.port), partial(Handler, directory=args.directory))
    print('Brigade Barcelona at http://127.0.0.1:%d/experience/' % httpd.server_port, flush=True)
    httpd.serve_forever()
