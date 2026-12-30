import contextlib
import io
import unittest

from execscout import ExecScoutError, _frame, _options, _origin, _queries


class ClientTests(unittest.TestCase):
    def test_origins(self):
        for origin in ("https://execscout.org", "http://localhost:5184", "http://127.0.0.1", "http://[::1]"):
            self.assertTrue(_origin(origin).hostname)
        for origin in ("http://execscout.org", "https://execscout.org.example", "http://example",
                       "http://user@127.0.0.1", "http://localhost/path", "http://localhost?token=test"):
            with self.subTest(origin=origin), self.assertRaises(ExecScoutError):
                _origin(origin)

    def test_path_direction_and_names(self):
        self.assertEqual(_queries(_options(["path", "NKE", "JPMorgan Chase"]))["path"],
                         ("find_board_paths", {"from": "NKE", "to": "JPMorgan Chase"}))
        self.assertEqual(_queries(_options(["search", "Tim", "Cook"]))["search"],
                         ("search_execscout", {"query": "Tim Cook"}))

    def test_separate_shareholder_vote_thresholds(self):
        queries = _queries(_options(["revolts"]))
        self.assertEqual(queries["director"], ("get_board_votes", {"kind": "directors", "max_support": 80, "limit": 50}))
        self.assertEqual(queries["sayOnPay"], ("get_board_votes", {"kind": "say-on-pay", "max_support": 70, "limit": 50}))

    def test_radar_omits_absent_filters(self):
        self.assertEqual(_queries(_options(["radar"]))["radar"], ("get_governance_radar", {}))
        self.assertEqual(_queries(_options(["radar", "NKE", "--kind", "votes", "--limit", "5"]))["radar"],
                         ("get_governance_radar", {"company": "NKE", "kind": "votes", "limit": 5}))

    def test_reject_malformed_commands_before_lookup(self):
        for argv in (["path", "NKE"], ["who"], ["radar", "--kind", "other"], ["radar", "--limit", "101"]):
            with self.subTest(argv=argv), contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as error:
                _options(argv)
            self.assertEqual(error.exception.code, 2)

    def test_mcp_notifications_and_invalid_frames(self):
        self.assertIsNone(_frame(b'{"jsonrpc":"2.0","method":"notifications/initialized"}'))
        self.assertEqual(_frame(b"{")["error"]["code"], -32700)
        self.assertEqual(_frame(b"[]")["error"]["code"], -32600)
        reply = _frame(b'{"jsonrpc":"2.0","method":"unknown","id":"original"}')
        self.assertEqual(reply["id"], "original")
        self.assertEqual(reply["error"]["code"], -32601)
