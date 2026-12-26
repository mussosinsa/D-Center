import json
import os
import ssl
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, HTTPSHandler, Request, build_opener

from sensing import evaluate_snapshot

STATIC = Path(__file__).with_name("static")
MAX_RESPONSE_BYTES = 512 * 1024
TIMEOUT_SECONDS = 4


@dataclass(frozen=True)
class Service:
    key: str
    env_prefix: str
    health_path: str
    accept: str = "application/json"


SERVICES = (
    Service("ceph", "CEPH", "/api/health/minimal", "application/vnd.ceph.api.v1.0+json"),
    Service("metadata", "OPENMETADATA", "/api/v1/system/version"),
    Service("analytics", "SUPERSET", "/health", "text/plain"),
)


def configured_url(name):
    value = os.environ.get(name, "").strip().rstrip("/")
    if not value:
        return None
    try:
        parsed = urlsplit(value)
        port = parsed.port
    except ValueError:
        raise SystemExit(f"{name} must be a valid HTTP(S) base URL") from None
    if (
        parsed.scheme not in {"https", "http"} or not parsed.hostname
        or parsed.username is not None or parsed.password is not None
        or "?" in value or "#" in value or "\\" in value or port == 0
        or any(ch.isspace() or ord(ch) < 32 for ch in value)
    ):
        raise SystemExit(f"{name} must be an HTTP(S) base URL without credentials, query or fragment")
    return value


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Integration:
    def __init__(self, service):
        self.service = service
        prefix = service.env_prefix
        self.ui_url = configured_url(f"{prefix}_UI_URL")
        self.api_url = configured_url(f"{prefix}_API_URL")
        self.token = os.environ.get(f"{prefix}_TOKEN", "").strip()
        if self.token and (not self.api_url or urlsplit(self.api_url).scheme != "https"
                           or not self.token.isascii() or any(ch.isspace() for ch in self.token)):
            raise SystemExit(f"{prefix}_TOKEN requires an HTTPS API URL and a valid bearer token")
        ca_file = os.environ.get(f"{prefix}_CA_FILE")
        context = ssl.create_default_context()
        if ca_file:
            context.load_verify_locations(cafile=ca_file)
        self.opener = build_opener(HTTPSHandler(context=context), NoRedirect())

    def public_config(self):
        return {"url": self.ui_url, "monitoring": self.api_url is not None}

    def probe(self):
        if self.api_url is None:
            return {"status": "not_monitored"}
        headers = {"Accept": self.service.accept}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        request = Request(self.api_url + self.service.health_path, headers=headers)
        try:
            with self.opener.open(request, timeout=TIMEOUT_SECONDS) as response:
                body = response.read(MAX_RESPONSE_BYTES + 1)
            if len(body) > MAX_RESPONSE_BYTES:
                return {"status": "invalid_response"}
            details = self.parse_health(body)
            return {"status": "online", **details}
        except HTTPError as error:
            status = {
                401: "auth_required", 403: "auth_required", 404: "endpoint_missing",
            }.get(error.code, "unavailable")
            if 300 <= error.code < 400:
                status = "redirect"
            error.close()
            return {"status": status}
        except (URLError, OSError):
            return {"status": "unreachable"}
        except (ValueError, TypeError, AttributeError):
            return {"status": "invalid_response"}

    def parse_health(self, body):
        if self.service.key == "analytics":
            if body.strip().lower() != b"ok":
                raise ValueError("Unexpected Superset health response")
            return {}
        data = json.loads(body)
        if self.service.key == "infrastructure":
            return evaluate_snapshot(data)
        if self.service.key == "metadata":
            version = data.get("version")
            if not isinstance(version, str) or not version or len(version) > 80:
                raise ValueError("Missing OpenMetadata version")
            return {"version": version}
        health = data.get("health", {}).get("status")
        if health not in {"HEALTH_OK", "HEALTH_WARN", "HEALTH_ERR"}:
            raise ValueError("Missing Ceph health status")
        result = {"clusterHealth": health}
        usage = data.get("df", {}).get("stats", {})
        used = usage.get("total_used_raw_bytes", usage.get("total_used_bytes"))
        total = usage.get("total_bytes")
        if type(used) is int and type(total) is int and 0 <= used <= total and total > 0:
            result["capacity"] = {"used": used, "total": total}
        osdmap = data.get("osd_map", {})
        osds = osdmap.get("osds")
        if isinstance(osds, list) and all(isinstance(osd, dict) for osd in osds):
            result["osds"] = {"up": sum(osd.get("up") in (True, 1) for osd in osds), "total": len(osds)}
        else:
            up, count = osdmap.get("num_up_osds"), osdmap.get("num_osds")
            if type(up) is int and type(count) is int and 0 <= up <= count:
                result["osds"] = {"up": up, "total": count}
        return result


def handler_for(integrations):
    analysis = {name: configured_url(variable) for name, variable in (
        ("wrenai", "WRENAI_UI_URL"), ("mlflow", "MLFLOW_UI_URL"),
    )}

    class DashboardHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            path = urlsplit(self.path).path
            if path == "/api/config":
                config = {key: item.public_config() for key, item in integrations.items()}
                self.send_json({**config, "analysis": analysis})
            elif path == "/api/status":
                with ThreadPoolExecutor(max_workers=len(integrations)) as pool:
                    self.send_json(dict(zip(integrations, pool.map(Integration.probe, integrations.values()))))
            elif path == "/api/status/ceph":
                self.send_json(integrations["ceph"].probe())
            elif path in ASSETS:
                filename, content_type = ASSETS[path]
                self.respond((STATIC / filename).read_bytes(), content_type)
            else:
                self.send_error(404)

        def send_json(self, payload):
            self.respond(json.dumps(payload).encode(), "application/json; charset=utf-8")

        def respond(self, body, content_type):
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
            self.end_headers()
            self.wfile.write(body)

    return DashboardHandler


ASSETS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/main.css": ("main.css", "text/css; charset=utf-8"),
    "/main.js": ("main.js", "text/javascript; charset=utf-8"),
}


if __name__ == "__main__":
    integrations = {service.key: Integration(service) for service in SERVICES}
    sensor = Integration(Service("infrastructure", "SENSOR", "/api/metrics"))
    if sensor.api_url:
        integrations["infrastructure"] = sensor
    host = os.environ.get("DCENTER_HOST", "127.0.0.1")
    port = int(os.environ.get("DCENTER_PORT", "3000"))
    with ThreadingHTTPServer((host, port), handler_for(integrations)) as server:
        print(f"D-Center listening on {host}:{port}", flush=True)
        server.serve_forever()
