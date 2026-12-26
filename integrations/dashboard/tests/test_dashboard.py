import json
import os
import threading
import unittest
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

from server import Integration, SERVICES, handler_for


@contextmanager
def serve(handler):
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


class Upstream(BaseHTTPRequestHandler):
    def do_GET(self):
        responses = {
            "/ceph/api/health/minimal": (
                200, {
                    "health": {"status": "HEALTH_WARN"},
                    "df": {"stats": {"total_used_raw_bytes": 400, "total_bytes": 1000}},
                    "osd_map": {"osds": [{"up": 1}, {"up": 0}]},
                    "private": "upstream detail",
                },
            ),
            "/metadata/api/v1/system/version": (200, {"version": "1.10.0"}),
            "/superset/health": (200, b"OK"),
            "/denied/health": (403, b"forbidden"),
            "/login/health": (302, b""),
            "/fake/health": (200, b"<html>Login</html>"),
        }
        status, body = responses.get(self.path, (404, b""))
        self.send_response(status)
        if status == 302:
            self.send_header("Location", "/superset/health")
        self.end_headers()
        self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())


def get_json(url):
    with urlopen(url, timeout=10) as response:
        return json.load(response)


class DashboardTest(unittest.TestCase):
    def test_config_and_status_through_http(self):
        with serve(Upstream) as upstream:
            with patch.dict(os.environ, {
                "CEPH_API_URL": upstream + "/ceph",
                "CEPH_UI_URL": "https://ceph.example.test/cluster",
                "OPENMETADATA_API_URL": upstream + "/metadata",
                "SUPERSET_API_URL": upstream + "/superset",
                "WRENAI_UI_URL": "https://bi.example.test/wren/",
                "NO_PROXY": "127.0.0.1",
            }, clear=True):
                integrations = {service.key: Integration(service) for service in SERVICES}
                with serve(handler_for(integrations)) as dashboard:
                    config = get_json(dashboard + "/api/config")
                    state = get_json(dashboard + "/api/status")
                    self.assertEqual(get_json(dashboard + "/api/status/ceph"), state["ceph"])
                    with urlopen(dashboard + "/", timeout=10) as page:
                        self.assertIn(b"OpenMetadata", page.read())
                    with self.assertRaises(HTTPError) as error:
                        urlopen(dashboard + "/server.py", timeout=10)
                    self.assertEqual(error.exception.code, 404)

        self.assertEqual(config["ceph"], {"url": "https://ceph.example.test/cluster", "monitoring": True})
        self.assertEqual(config["analysis"], {"wrenai": "https://bi.example.test/wren", "mlflow": None})
        self.assertNotIn("analysis", state)
        self.assertNotIn(upstream, json.dumps(config))
        self.assertEqual(state["ceph"], {
            "status": "online", "clusterHealth": "HEALTH_WARN",
            "capacity": {"used": 400, "total": 1000}, "osds": {"up": 1, "total": 2},
        })
        self.assertEqual(state["metadata"], {"status": "online", "version": "1.10.0"})
        self.assertEqual(state["analytics"], {"status": "online"})

    def test_probes_distinguish_bad_responses(self):
        with serve(Upstream) as upstream:
            for route, outcome in [
                ("/denied", "auth_required"), ("/login", "redirect"),
                ("/fake", "invalid_response"), ("/missing", "endpoint_missing"),
            ]:
                with self.subTest(route=route):
                    with patch.dict(os.environ, {
                        "SUPERSET_API_URL": upstream + route, "NO_PROXY": "127.0.0.1",
                    }, clear=True):
                        self.assertEqual(Integration(SERVICES[-1]).probe(), {"status": outcome})

    def test_rejects_invalid_configuration(self):
        for value in ["javascript:alert(1)", "https://user@host.test", "https://host.test?key=1"]:
            with self.subTest(value=value), patch.dict(os.environ, {"CEPH_UI_URL": value}, clear=True):
                with self.assertRaises(SystemExit):
                    Integration(SERVICES[0])
        with patch.dict(os.environ, {"CEPH_API_URL": "http://host.test", "CEPH_TOKEN": "example"}, clear=True):
            with self.assertRaises(SystemExit):
                Integration(SERVICES[0])

    def test_unconfigured(self):
        with patch.dict(os.environ, {}, clear=True):
            integration = Integration(SERVICES[0])
        self.assertEqual(integration.public_config(), {"url": None, "monitoring": False})
        self.assertEqual(integration.probe(), {"status": "not_monitored"})
