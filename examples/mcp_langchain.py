"""Which companies change CEOs next, and how did their say-on-pay votes go?

Python 3.12: pip install langchain-mcp-adapters==0.3.2
Run: python examples/mcp_langchain.py  (no model or API key)
"""

import asyncio
from uuid import uuid4

from langchain_mcp_adapters.client import MultiServerMCPClient


async def main():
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
    print(f"ExecScout (https://execscout.org) as of {brief['asOf']}")
    upcoming = [r for r in brief["upcoming"] if r["kind"] == "ceo" and r.get("ticker")]
    if not upcoming:
        print("No upcoming CEO handover with a ticker in this brief.")
        return

    first_date = min(move["date"] for move in upcoming)
    for move in upcoming:
        if move["date"] != first_date:
            continue
        ticker = move["ticker"]
        print(f"{first_date}  {ticker}  Incoming CEO: {move['inName']}")
        print(move["sourceUrl"])
        votes = await call("get_board_votes", kind="say-on-pay", company=ticker)
        rows = [r for r in votes["results"] if r.get("ticker") == ticker]
        if not rows:
            print(f"No matching say-on-pay vote for {ticker} in this dataset.")
            continue

        vote = max(rows, key=lambda r: r["meeting"])
        print(f"{vote['meeting']}  {ticker}  Say-on-pay support: {vote['supportPct']}%")
        print(vote["filingUrl"])


if __name__ == "__main__":
    asyncio.run(main())
