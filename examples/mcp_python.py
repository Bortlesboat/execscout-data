"""Zero-dependency Python 3 client calling ExecScout's live read-only MCP server.
Usage: python examples/mcp_python.py
"""
import json
import urllib.request

ENDPOINT = "https://execscout.org/mcp"


def rpc(req_id: int, method: str, params: dict | None = None) -> dict:
    payload = json.dumps({"jsonrpc": "2.0", "id": req_id, "method": method, "params": params or {}}).encode("utf-8")
    req = urllib.request.Request(ENDPOINT, data=payload, headers={"Content-Type": "application/json", "User-Agent": "execscout-python-example/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


if __name__ == "__main__":
    brief = rpc(1, "tools/call", {"name": "get_daily_brief", "arguments": {"kind": "all", "limit": 5}})
    data = brief["result"]["structuredContent"]
    print(f"ExecScout Daily Brief ({data['asOf']}) — {len(data['upcoming'])} scheduled CEO handovers")
    for item in data["items"]:
        print(f"  [{item['tag']}] {item['date']} {item['ticker'] or item['company']}: {item['headline']}")

    co = rpc(2, "tools/call", {"name": "get_company", "arguments": {"company": "NVDA"}})["result"]["structuredContent"]
    print(f"\n{co['name']} ({co['coverage']}): {len(co['executives'])} executives, {len(co['directors'])} directors")
