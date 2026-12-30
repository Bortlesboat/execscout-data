"""Offline tests. No HTTP calls, environment values or persistent databases."""
import sqlite3
import unittest
from xml.etree import ElementTree as ET

from watch import atom, changes, forward, load, payload, resolve


def change(**fields):
    return dict({
        "id": "example:move", "companyId": "example", "personId": "alex-example",
        "name": "Alex Example", "kind": "appointment", "category": "board",
        "announced": "2026-12-01", "effective": "2027-01", "summary": "Appointed to R&D.",
        "sources": [{"url": "https://example.org/a?a=b&c=d", "published": "2026-12-02"}],
        "path": "/example?drawer=moves#move",
    }, **fields)


class Selection(unittest.TestCase):
    def test_real_ticker_and_dated_events(self):
        apple, _ = resolve("company", "aapl", load("companies", False))
        self.assertEqual(apple, "apple")
        events = changes(load("roster-events", False), "company", apple)
        self.assertTrue(events)
        self.assertTrue(all(e["source"].startswith("https://") and e["published"] for e in events))

    def test_never_guess_identity(self):
        rows = [change(), change(id="other", personId=None), change(id="namesake", personId="alex-example-2")]
        self.assertEqual(len(changes(rows, "person", "alex-example")), 1)
        self.assertEqual(len(changes(rows, "company", "example")), 3)
        row = {"id": "example", "name": "Example", "listings": [{"ticker": "XYZ"}]}
        with self.assertRaises(ValueError):
            resolve("company", "XYZ", [row, dict(row, id="example-2")])

    def test_missing_evidence_and_duplicates(self):
        rows = [change(), change(), change(id="missing", sources=[]),
                change(id="undated", sources=[{"url": "https://example.org"}])]
        self.assertEqual(len(changes(rows, "company", "example")), 1)
        with self.assertRaises(ValueError):
            changes([change(), change(summary="Conflicting")], "company", "example")

    def test_atom_and_payloads_keep_source_and_precision(self):
        events = changes([change()], "person", "alex-example")
        feed = ET.fromstring(atom("person:alex-example", "Alex & Co.", events))
        entry = feed.find("{*}entry")
        self.assertEqual(entry.find("{*}link[@rel='related']").get("href"), events[0]["source"])
        self.assertIn("R&D", entry.findtext("{*}summary"))
        self.assertIn("Effective 2027-01", entry.findtext("{*}summary"))
        self.assertEqual(payload("webhook", events[0])["event"], events[0])
        self.assertIn(events[0]["source"], payload("slack", events[0])["text"])


class Receipts(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.attempts = []
        self.call([{"id": "old"}])

    def call(self, events, watch="company:example", ok=True, ack=None):
        def record(event):
            self.assertFalse(self.db.in_transaction)
            self.attempts.append(event["id"])
            return ok
        return forward(self.db, "destination", watch, events, record, ack)

    def test_baseline_repeat_and_overlapping_watches(self):
        self.call([], watch="person:alex-example")
        self.assertEqual(self.attempts, [])
        updates = [{"id": "newest"}, {"id": "new"}, {"id": "old"}]
        self.call(updates)
        self.call(updates)
        self.call(updates[:2], watch="person:alex-example")
        self.assertEqual(self.attempts, ["new", "newest"])

    def test_uncertain_delivery_requires_review_and_never_retries(self):
        event = [{"id": "unknown"}]
        for _ in range(2):
            with self.assertRaisesRegex(RuntimeError, "unknown"):
                self.call(event, ok=False)
        self.call(event, ack="unknown")
        self.call(event)
        self.assertEqual(self.attempts, ["unknown"])

    def test_interrupted_delivery_survives_restart(self):
        events = [{"id": "interrupted"}]

        def stop(event):
            raise KeyboardInterrupt

        with self.assertRaises(KeyboardInterrupt):
            forward(self.db, "destination", "company:example", events, stop)
        with self.assertRaisesRegex(RuntimeError, "interrupted"):
            self.call(events)
        self.assertEqual(self.attempts, [])


if __name__ == "__main__":
    unittest.main()
