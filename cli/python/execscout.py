"""Python client for ExecScout's public, read-only MCP server."""

import argparse
import http.client
import json
import os
import sys
from urllib.parse import urlsplit

__version__ = "0.1.0"
ORIGIN = "https://execscout.org"


class ExecScoutError(RuntimeError):
    """A request failed or ExecScout could not resolve the lookup."""


def _origin(value):
    if value in (ORIGIN, ORIGIN + "/"):
        return urlsplit(ORIGIN)
    url = urlsplit(value)
    if (url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1")
            and url.username is None and url.password is None and url.path in ("", "/")
            and not url.query and not url.fragment and url.port != 0):
        return url
    raise ExecScoutError("EXECSCOUT_ORIGIN must be https://execscout.org or an HTTP loopback origin")


def _request(path, message=None, protocol=None):
    """Accept JSON from ExecScout's stateless MCP endpoint or a public SVG. Never follow redirects."""
    url = _origin(os.environ.get("EXECSCOUT_ORIGIN") or ORIGIN)
    connection = http.client.HTTPSConnection if url.scheme == "https" else http.client.HTTPConnection
    conn = connection(url.hostname, url.port, timeout=15)
    headers = {"User-Agent": f"execscout-python/{__version__}", "Accept": "image/svg+xml"}
    body = None
    if message is not None:
        body = json.dumps(message, allow_nan=False).encode()
        headers.update({"Content-Type": "application/json", "Accept": "application/json, text/event-stream"})
        if protocol:
            headers["MCP-Protocol-Version"] = protocol
    try:
        conn.request("POST" if body else "GET", path, body, headers)
        response = conn.getresponse()
        if response.status != 200:
            raise ExecScoutError(f"HTTP {response.status} from {path}")
        mime = response.headers.get_content_type()
        if message is None and mime == "image/svg+xml":
            return response.read()
        if message is not None and mime == "application/json":
            reply = json.load(response)
            if isinstance(reply, dict) and reply.get("jsonrpc") == "2.0" and reply.get("id") == message["id"]:
                return reply
        raise ExecScoutError(f"Unexpected response from {path} ({mime})")
    except (OSError, http.client.HTTPException, ValueError) as exc:
        raise ExecScoutError(f"Cannot read {path} ({exc})") from exc
    finally:
        conn.close()


def call(name, **arguments):
    """Return the structured result of a named ExecScout tool, preserving its source links."""
    reply = _request("/mcp", {"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                              "params": {"name": name, "arguments": arguments}})
    if "error" in reply:
        raise ExecScoutError(reply["error"]["message"])
    result = reply.get("result") or {}
    if result.get("isError"):
        text = next((part["text"] for part in result.get("content", []) if "text" in part), "Lookup failed")
        raise ExecScoutError(text)
    if not isinstance(result.get("structuredContent"), dict):
        raise ExecScoutError(f"Missing structured result for {name}")
    return result["structuredContent"]


def _error(req_id, code, message):
    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": code, "message": message}}


def _frame(line, protocol=None):
    try:
        msg = json.loads(line)
    except ValueError:
        return _error(None, -32700, "Parse error")
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return _error(None, -32600, "Invalid request")
    if "id" not in msg:
        return None  # The server is stateless and notifications have no reply.
    req_id, method, params = msg["id"], msg["method"], msg.get("params", {})
    if type(req_id) not in (int, str):
        return _error(None, -32600, "Invalid request ID")
    if not isinstance(params, dict):
        return _error(req_id, -32602, "Invalid params")
    # Only relay fields the server needs. Keep client names, local roots and metadata private.
    if method == "initialize":
        params = {"protocolVersion": params.get("protocolVersion"), "capabilities": {},
                  "clientInfo": {"name": "execscout-python", "version": __version__}}
    elif method == "tools/call":
        params = {"name": params.get("name"), "arguments": params.get("arguments", {})}
    elif method == "resources/read":
        params = {"uri": params.get("uri")}
    elif method in ("tools/list", "resources/list", "resources/templates/list", "ping"):
        params = {}
    else:
        return _error(req_id, -32601, f"Method not found: {method}")
    try:
        # Use a transport-local request ID to avoid forwarding client-specific identifiers.
        reply = _request("/mcp", {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}, protocol)
        return {**reply, "id": req_id}
    except (ExecScoutError, ValueError) as exc:
        return _error(req_id, -32603, str(exc))


def _stdio():
    protocol = None
    for line in sys.stdin.buffer:
        if not line.strip():
            continue
        reply = _frame(line, protocol)
        if reply is not None:
            protocol = reply.get("result", {}).get("protocolVersion", protocol)
            print(json.dumps(reply, separators=(",", ":")), flush=True)


def _options(argv):
    parser = argparse.ArgumentParser(prog="execscout", description=__doc__)
    parser.add_argument("--version", action="version", version=__version__)
    sub = parser.add_subparsers(dest="command")
    sub.add_parser("brief", help="daily SEC filing wire and announced CEO handovers")
    sub.add_parser("who", help="company leadership and board record").add_argument("company", nargs="+")
    sub.add_parser("search", help="search people and companies").add_argument("query", nargs="+")
    sub.add_parser("revolts", help="director support <=80%% and advisory pay support <=70%%")
    path = sub.add_parser("path", help="find direct or two-hop shared-director paths")
    path.add_argument("start")
    path.add_argument("end")
    radar = sub.add_parser("radar", help="filing-backed governance signals")
    radar.add_argument("company", nargs="?")
    radar.add_argument("--kind", choices=("pay", "succession", "bylaw", "votes", "buys"))
    radar.add_argument("--limit", type=int, metavar="1-100")
    sub.add_parser("card", help="write the current daily brief SVG to stdout")
    sub.add_parser("mcp", help="bridge MCP over stdio to the public ExecScout service")
    args = parser.parse_args(argv or ["--help"])
    if args.command == "radar" and args.limit is not None and not 1 <= args.limit <= 100:
        parser.error("--limit must be between 1 and 100")
    return args


def _queries(args):
    """Map CLI arguments to the server's tool names and parameters."""
    if args.command == "brief":
        return {"brief": ("get_daily_brief", {})}
    if args.command == "who":
        return {"who": ("get_company", {"company": " ".join(args.company)})}
    if args.command == "search":
        return {"search": ("search_execscout", {"query": " ".join(args.query)})}
    if args.command == "path":
        return {"path": ("find_board_paths", {"from": args.start, "to": args.end})}
    if args.command == "radar":
        filters = {k: v for k, v in vars(args).items() if k != "command" and v is not None}
        return {"radar": ("get_governance_radar", filters)}
    if args.command == "revolts":
        return {
            "director": ("get_board_votes", {"kind": "directors", "max_support": 80, "limit": 50}),
            "sayOnPay": ("get_board_votes", {"kind": "say-on-pay", "max_support": 70, "limit": 50}),
        }
    raise ExecScoutError(f"Unknown command {args.command}")


def main():
    args = _options(sys.argv[1:])
    try:
        if args.command == "mcp":
            _stdio()
        elif args.command == "card":
            sys.stdout.buffer.write(_request("/api/v1/daily-brief.svg"))
        else:
            results = {key: call(name, **params) for key, (name, params) in _queries(args).items()}
            print(json.dumps(results.get(args.command, results), indent=2))
    except (ExecScoutError, ValueError) as exc:
        print(f"execscout: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
