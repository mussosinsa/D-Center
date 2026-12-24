from datetime import datetime, timedelta, timezone
import unittest

from sensing import evaluate_snapshot


class SensorTest(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 1, 1, tzinfo=timezone.utc)

    def evaluate(self, values, age=0):
        return evaluate_snapshot({
            "sampledAt": (self.now - timedelta(seconds=age)).isoformat(),
            "values": values,
        }, self.now)

    def test_localizes_power_failure_and_marks_unobserved_dependencies(self):
        state = self.evaluate({
            "client.up": 0, "ingress.success": 90, "power.mains": 0,
            "net.loss": 23, "db.up": 0, "app.ready": 30, "env.temp": 36,
            "cache.ready": 33,
        })
        self.assertEqual(state["serviceStatus"], "critical")
        roots = {item["node"]: item for item in state["candidates"]}
        self.assertEqual(set(roots), {"power", "env"})
        self.assertIn(("power", "net", "ingress", "client"), roots["power"]["paths"])
        self.assertIn("storage", self.evaluate({"db.up": 0})["candidates"][0]["unobserved"])

    def test_missing_invalid_and_stale_values_are_not_healthy(self):
        state = self.evaluate({"client.up": 3, "ingress.success": 101, "app.ready": 100})
        self.assertEqual(state["serviceStatus"], "unknown")
        self.assertEqual(state["nodes"]["client"]["metrics"][0]["value"], None)
        self.assertEqual(self.evaluate({"client.up": 1}, age=61)["status"], "stale")
        with self.assertRaises(ValueError):
            self.evaluate({}, age=-11)

    def test_service_status_and_independent_internal_issue_are_distinct(self):
        state = self.evaluate({"client.up": 1, "ingress.success": 100, "agent.ready": 0})
        self.assertEqual(state["serviceStatus"], "online")
        self.assertEqual(state["candidates"][0]["node"], "agent")
