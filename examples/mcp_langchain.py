"""Which CEO handover is next, and how did that company's say-on-pay vote go?

Python 3.12: pip install langchain-mcp-adapters==0.3.2
Run: python examples/mcp_langchain.py  (no model or API key)

Optional: keep the citations from today's brief with a local Hexagon control plane.
pip install https://github.com/NexusFox88/Hexagon/releases/download/sdk-v0.2.0/hexagon_agent_sdk-0.2.0-py3-none-any.whl
python examples/mcp_langchain.py --save
python examples/mcp_langchain.py --read RUN_ID
"""

import argparse
import asyncio
from uuid import uuid4

SOURCE = "execscout-brief"


async def snapshot():
    from langchain_mcp_adapters.client import MultiServerMCPClient

    client = MultiServerMCPClient({
        "execscout": {"transport": "streamable_http", "url": "https://execscout.org/mcp"}
    })
    tools = {tool.name: tool for tool in await client.get_tools()}

    async def call(name, **args):
        # Pass a ToolCall to retain the structured fields alongside the display text.
        msg = await tools[name].ainvoke({
            "type": "tool_call", "id": str(uuid4()), "name": name, "args": args
        })
        if msg.status == "error" or not msg.artifact:
            raise RuntimeError(f"No structured response from {name}")
        return msg.artifact["structured_content"]

    brief = await call("get_daily_brief", kind="all", limit=1)
    lines = [f"ExecScout (https://execscout.org) as of {brief['asOf']}"]
    upcoming = [r for r in brief["upcoming"] if r["kind"] == "ceo" and r.get("ticker")]
    if not upcoming:
        return lines + ["No upcoming CEO handover with a ticker in this brief."]

    move = min(upcoming, key=lambda r: r["date"])
    ticker = move["ticker"]
    lines.append(f"{move['date']}  {ticker}  Incoming CEO: {move['inName']}")
    lines.append(move["sourceUrl"])
    votes = await call("get_board_votes", kind="say-on-pay", company=ticker)
    rows = [r for r in votes["results"] if r.get("ticker") == ticker]
    if not rows:
        return lines + [f"No matching say-on-pay vote for {ticker} in this dataset."]
    vote = max(rows, key=lambda r: r["meeting"])
    lines.append(f"{vote['meeting']}  {ticker}  Say-on-pay support: {vote['supportPct']}%")
    return lines + [vote["filingUrl"]]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--save", action="store_true")
    mode.add_argument("--read", metavar="RUN_ID")
    args = parser.parse_args()
    if args.save or args.read:
        from hexagon import Hexagon

        client = Hexagon.local()
    if args.read:
        run = client.external_run(args.read)
        if run["executor"] != SOURCE or run["state"] != "completed":
            parser.error("Expected a completed ExecScout brief")
        events = client.external_events(args.read)["events"]
        lines, = [e["data"]["lines"] for e in events if e["type"] == "brief.snapshot"]
    else:
        lines = asyncio.run(snapshot())
        if args.save:
            job = client.track(SOURCE, str(uuid4()))
            job.emit("brief", "brief.snapshot", {"lines": lines})
            job.finish()
            print(f"Run ID: {job.id}")
    print(*lines, sep="\n")


if __name__ == "__main__":
    main()
