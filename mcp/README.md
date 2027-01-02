# ExecScout MCP Server (Model Context Protocol)

Connect any MCP-compatible AI client directly to **`https://execscout.org/mcp`** — free, stateless, read-only Streamable HTTP, CORS-enabled, no API key required.

- **Endpoint:** `https://execscout.org/mcp`
- **Discovery JSON:** `https://execscout.org/.well-known/mcp.json`
- **Protocol versions:** `2025-06-18`, `2025-03-26`, `2024-11-05`

## Claude Code

```bash
claude mcp add --transport http execscout https://execscout.org/mcp
```

## Claude Desktop / Cursor / Windsurf

Add to your MCP settings JSON (see [claude-desktop.json](claude-desktop.json)):

```json
{
  "mcpServers": {
    "execscout": {
      "url": "https://execscout.org/mcp"
    }
  }
}
```

## Quick curl Test

```bash
curl -s -X POST https://execscout.org/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"find_board_interlocks","arguments":{"min_seats":4}}}'
```

## Available Tools (16)

| Tool | Description |
| --- | --- |
| `search_execscout` | Search all 542 covered public companies (161 full dossiers and 381 S&P 500 short records) and 7,500+ executives and directors by name, ticker, or company. |
| `get_company` | Get a public company’s executives, board of directors, tenure, committees, compensation, recent leadership changes, and primary SEC filing links. Works for all 542 covered companies (full dossiers and S&P 500 short pages). |
| `get_person` | Look up an executive or board director across all covered companies, unifying multi-company roles, board seats, committees, career history, education, compensation, shareholder votes, and SEC filing URLs. |
| `get_board_votes` | Query 2026 S&P 500 director election tallies (4,809 nominees) and say-on-pay votes (487 companies), plus multi-year director election history for full-dossier companies. Every result links to its SEC filing. |
| `list_ceo_changes` | Query S&P 500 CEO handovers in effect or announced (2026–2027), including upcoming transitions, internal vs external hires, outgoing CEO board roles, and SEC Form 8-K links. |
| `list_cfo_changes` | Every S&P 500 chief financial officer change of 2026 in effect or announced for later: who left and where to, who took over and where from, interim CFOs, dates, and the SEC filing behind each. |
| `list_leadership_changes` | Who took, left or changed an executive office or a board seat at any covered company since January 1, 2026, newest first, with the day announced, the day in effect and the source. Covers CEOs, CFOs, other executives and directors. |
| `rank_ceo_tenure` | Every S&P 500 chief executive in office today, longest-serving or newest first: start date, years in office, rank, whether they also chair the board, and the filing that gives the date. Includes the median and average CEO tenure. |
| `rank_ceo_pay` | Rank S&P 500 CEOs by reported total compensation, pay ratio, shareholder return or say-on-pay support. The separate SEC compensation actually paid figure includes changes in award values. |
| `find_board_interlocks` | Find directors serving on 2 or more public company boards and pairs of companies sharing directors across all 542 covered issuers. |
| `list_committee_chairs` | Query Audit Chairs, Compensation Chairs, Nominating & Governance Chairs, and Lead Independent Directors across covered boards with board tenure and shareholder vote support. |
| `get_leadership_wire` | Query reviewed leadership moves, director election dissent signals, and Form 4 open-market insider purchases with SEC filing links. |
| `get_sec_filings` | Search 28,000+ quoted SEC filing passages across 530 companies covering role changes, scheduled transitions, board service, leadership, and career history, each linked to the original EDGAR filing. |
| `find_board_paths` | Find a shared director or trace two boards through one intermediary. |
| `get_governance_radar` | Filter dated, sourced signals by company or by pay committees, succession, bylaws, votes or insider purchases. |
| `get_daily_brief` | Get the latest daily SEC filing wire (CEO transitions, executive moves, board appointments/exits, shareholder vote revolts, open-market Form 4 buys, governance watch events), imminent CEO handover countdowns, and lowest 2026 shareholder votes. |
