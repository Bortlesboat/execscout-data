"""ExecScout Open Data — Python quickstart (stdlib only, no API key required)."""
import csv
import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"

def read_csv(rel_path: str) -> list[dict[str, str]]:
    with (DATA / rel_path).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

if __name__ == "__main__":
    changes = read_csv("sp500/ceo-changes.csv")
    jan_2027 = [r for r in changes if r["effective"].startswith("2027-01")]
    print(f"January 2027 S&P 500 CEO handovers: {len(jan_2027)}")
    for r in sorted(jan_2027, key=lambda x: (x["effective"], x["company"])):
        print(f"  {r['effective']}  {r['company']} ({r['ticker']}): {r['newCeo']} replaces {r['oldCeo']} [{r['oldCeoNext'] or '—'}]")

    votes = read_csv("sp500/director-votes.csv")
    failed = [r for r in votes if r["support"] and float(r["support"]) < 50.0]
    print(f"\n2026 S&P 500 director elections below 50% support: {len(failed)}")
    for r in failed:
        print(f"  {r['company']} ({r['ticker']}) — {r['director']}: {float(r['support']):.1f}%  ({r['filing']})")

    interlocks = json.loads((DATA / "interlocks.json").read_text(encoding="utf-8"))
    print(f"\nMulti-board directors: {interlocks['directorCount']} ({interlocks['threePlusCount']} on 3+ boards)")
    for d in interlocks["records"][:5]:
        boards = ", ".join(s["company"] for s in d["seats"])
        print(f"  {d['name']} ({d['seatCount']} seats): {boards}")
