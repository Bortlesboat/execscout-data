"""Preview sourced ExecScout changes, print Atom, or forward new events once."""
import argparse
from datetime import date
from hashlib import sha256
import json
import os
from pathlib import Path
import sqlite3
import sys
from urllib.parse import quote, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from xml.etree import ElementTree as ET

SITE = "https://execscout.org"
DATA = Path(__file__).resolve().parents[1] / "data"
AGENT = "ExecScout-Alerts/1.0 (+https://github.com/Bortlesboat/execscout-data)"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def load(dataset, live):
    if live:
        request = Request(f"{SITE}/api/v1/{dataset}.json", headers={"User-Agent": AGENT, "Accept": "application/json"})
        with build_opener(NoRedirect).open(request, timeout=30) as response:
            obj = json.load(response)
    else:
        obj = json.loads((DATA / f"{dataset}.json").read_bytes())
    if obj["schemaVersion"] != 1 or obj["dataset"] != dataset or not obj["records"]:
        raise ValueError(f"Unexpected or empty {dataset} export.")
    return obj["records"]


def resolve(selector, value, rows):
    matches = [r for r in rows if r["id"] == value]
    if not matches and selector == "company":
        matches = [r for r in rows if any(
            listing["ticker"].casefold() == value.casefold() for listing in r["listings"])]
    if len(matches) != 1:
        raise ValueError(f"Unknown or ambiguous {selector}. Use an exact ID from the export.")
    return matches[0]["id"], matches[0]["name"]


def changes(rows, selector, identifier):
    events = {}
    for row in rows:
        if row.get(selector + "Id") != identifier:
            continue
        sources = [s for s in row["sources"] if s.get("published") and
                   (s.get("url") or "").startswith("https://") and urlsplit(s["url"]).hostname]
        if not sources:
            continue
        newest = max(sources, key=lambda s: date.fromisoformat(s["published"]))
        event = {key: row[key] for key in ("id", "companyId", "personId", "kind", "category",
                                          "name", "announced", "effective", "summary")}
        event.update(url=SITE + row["path"], source=newest["url"], published=newest["published"])
        if row["id"] in events and event != events[row["id"]]:
            raise ValueError("Conflicting records for the same event ID.")
        events[row["id"]] = event
    return sorted(events.values(), key=lambda e: (e["published"], e["id"]), reverse=True)


def headline(e):
    return " · ".join(filter(None, [e["companyId"], e["name"], e["category"], e["kind"]]))


def details(e):
    dates = [f"{key.capitalize()} {e[key]}" for key in ("announced", "effective") if e[key]]
    return " ".join([e["summary"], *dates])


def atom(watch, label, events):
    feed = ET.Element("feed", xmlns="http://www.w3.org/2005/Atom")
    ET.SubElement(feed, "id").text = f"{SITE}/#watch-{quote(watch)}"
    ET.SubElement(feed, "title").text = f"{label} · ExecScout roster changes"
    ET.SubElement(ET.SubElement(feed, "author"), "name").text = "ExecScout"
    def stamp(day):
        return day + "T00:00:00Z"

    ET.SubElement(feed, "updated").text = stamp(events[0]["published"] if events else date.today().isoformat())
    for event in events:
        entry = ET.SubElement(feed, "entry")
        ET.SubElement(entry, "id").text = f"{SITE}/#event-{quote(event['id'])}"
        ET.SubElement(entry, "title").text = headline(event)
        ET.SubElement(entry, "updated").text = stamp(event["published"])
        ET.SubElement(entry, "link", rel="alternate", href=event["url"])
        ET.SubElement(entry, "link", rel="related", href=event["source"])
        ET.SubElement(entry, "summary").text = details(event)
    return ET.tostring(feed, encoding="utf-8", xml_declaration=True)


def destination(channel):
    key = "EXECSCOUT_SLACK_URL" if channel == "slack" else "EXECSCOUT_WEBHOOK_URL"
    url = os.getenv(key, "")
    try:
        u = urlsplit(url)
        valid = u.scheme == "https" and u.hostname and not u.username and not u.password and not u.fragment
        if channel == "slack":
            valid = valid and u.hostname in {"hooks.slack.com", "hooks.slack-gov.com"} and u.path.startswith("/services/")
    except ValueError:
        valid = False
    if not valid:
        raise ValueError(f"Set a valid HTTPS destination in {key}.")
    return url


def payload(channel, event):
    if channel == "webhook":
        return {"type": "execscout.roster-event", "event": event}
    text = f"ExecScout · {headline(event)}\n{details(event)}\n{event['url']}\nSource {event['published']} · {event['source']}"
    return {"text": text, "mrkdwn": False, "unfurl_links": False, "unfurl_media": False}


def post(channel, url, event):
    # HTTP errors can embed the webhook URL. Never print the exception or response.
    body = json.dumps(payload(channel, event)).encode()
    try:
        request = Request(url, data=body, headers={"Content-Type": "application/json", "User-Agent": AGENT})
        with build_opener(NoRedirect).open(request, timeout=20) as response:
            return 200 <= response.status < 300 and (channel != "slack" or response.read(32).strip() == b"ok")
    except Exception:
        return False


def forward(db, sink, watch, events, deliver, acknowledge=None):
    """Commit the claim before the POST. An interrupted request stays pending."""
    db.execute("CREATE TABLE IF NOT EXISTS watches (sink, watch, baseline, PRIMARY KEY(sink,watch))")
    db.execute("CREATE TABLE IF NOT EXISTS receipts (sink, id, status, PRIMARY KEY(sink,id))")
    with db:
        if acknowledge:
            cursor = db.execute("UPDATE receipts SET status='reviewed' WHERE sink=? AND id=? AND status='pending'",
                                (sink, acknowledge))
            if not cursor.rowcount:
                raise ValueError("No pending receipt for that destination and event ID.")
            return "Recorded manual review without sending."
        ids = json.dumps([e["id"] for e in events])
        fresh = db.execute("INSERT OR IGNORE INTO watches VALUES (?,?,?)", (sink, watch, ids)).rowcount
        if fresh:
            return f"Watching {watch}. Recorded {len(events)} existing events without sending."
        baseline = db.execute("SELECT baseline FROM watches WHERE sink=? AND watch=?", (sink, watch)).fetchone()
        previous = set(json.loads(baseline[0]))
    count = 0
    for event in reversed(events):
        if event["id"] in previous:
            continue
        key = (sink, event["id"])
        with db:
            claimed = db.execute("INSERT OR IGNORE INTO receipts VALUES (?,?,'pending')", key).rowcount
        if not claimed:
            continue
        if not deliver(event):
            break
        with db:
            db.execute("UPDATE receipts SET status='sent' WHERE sink=? AND id=?", key)
        count += 1
    pending = [r[0] for r in db.execute("SELECT id FROM receipts WHERE sink=? AND status='pending'", (sink,))]
    if pending:
        raise RuntimeError("Check delivery receipts manually. No automatic retry for " + ", ".join(pending))
    return f"{watch} · {count} new alerts delivered."


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--company", help="Full dossier slug or ticker")
    target.add_argument("--person", help="Exact ID from data/persons.json")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--atom", action="store_true", help="Write an Atom feed to stdout")
    mode.add_argument("--send", choices=["slack", "webhook"], help="Track live data and deliver future events")
    parser.add_argument("--ack", metavar="EVENT_ID", help="Mark a pending receipt reviewed without delivery")
    parser.add_argument("--live", action="store_true", help="Preview the live API instead of local files")
    args = parser.parse_args()
    if args.ack is not None and (not args.send or not args.ack.strip()):
        parser.error("--ack requires an event ID and a --send destination")
    live = args.live or bool(args.send)
    selector, dataset = ("company", "companies") if args.company is not None else ("person", "persons")
    identifier, label = resolve(selector, getattr(args, selector), load(dataset, live))
    watch = f"{selector}:{identifier}"
    events = changes(load("roster-events", live), selector, identifier)
    if args.atom:
        sys.stdout.buffer.write(atom(watch, label, events))
    elif args.send:
        url = destination(args.send)
        sink = sha256(url.encode()).hexdigest()
        state = Path.home() / ".local" / "state" / "execscout"
        state.mkdir(parents=True, mode=0o700, exist_ok=True)
        with sqlite3.connect(state / "alerts.sqlite") as db:
            print(forward(db, sink, watch, events, lambda e: post(args.send, url, e), args.ack))
    else:
        print(json.dumps({"watch": watch, "count": len(events), "events": events}, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, sqlite3.Error, KeyError) as error:
        sys.exit(str(error))
