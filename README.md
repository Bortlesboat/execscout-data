---
license: cc-by-4.0
task_categories:
  - tabular-classification
  - question-answering
language:
  - en
tags:
  - corporate-governance
  - sec-filings
  - sec-edgar
  - sp500
  - executive-compensation
  - board-of-directors
  - say-on-pay
  - finance
  - open-data
  - mcp
pretty_name: ExecScout — S&P 500 Executives, Boards, Pay & Shareholder Votes
size_categories:
  - 1K<n<10K
configs:
  - config_name: ceo_changes
    default: true
    data_files:
      - split: train
        path: data/sp500/ceo-changes.csv
  - config_name: cfo_changes
    data_files:
      - split: train
        path: data/sp500/cfo-changes.csv
  - config_name: executive_and_director_changes
    data_files:
      - split: train
        path: data/changes.csv
  - config_name: ceo_tenure
    data_files:
      - split: train
        path: data/sp500/ceo-tenure.csv
  - config_name: say_on_pay
    data_files:
      - split: train
        path: data/sp500/say-on-pay.csv
  - config_name: director_votes
    data_files:
      - split: train
        path: data/sp500/director-votes.csv
  - config_name: ceo_pay
    data_files:
      - split: train
        path: data/sp500/ceo-pay.csv
  - config_name: board_interlocks
    data_files:
      - split: train
        path: data/interlocks.csv
  - config_name: committee_chairs
    data_files:
      - split: train
        path: data/committee-chairs.csv
---

# ExecScout Open Data

[![Live Site](https://img.shields.io/badge/Live_Directory-execscout.org-111827)](https://execscout.org)
[![Daily Atom Feed](https://img.shields.io/badge/Daily_Feed-Atom_1.0-d97706)](https://execscout.org/feeds/daily.atom)
[![MCP Server](https://img.shields.io/badge/MCP_Server-16_Tools_(No_Key)-2563eb)](https://execscout.org/data#mcp)
[![Add to Claude](https://img.shields.io/badge/Add_to-Claude-D97757?logo=claude&logoColor=white)](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=ExecScout&connectorUrl=https%3A%2F%2Fexecscout.org%2Fmcp)
[![Glama MCP Connector](https://glama.ai/mcp/connectors/io.github.Bortlesboat/execscout/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.Bortlesboat/execscout)
[![Hugging Face Dataset](https://img.shields.io/badge/Hugging_Face-Dataset-f59e0b?logo=huggingface&logoColor=white)](https://huggingface.co/datasets/bortles/execscout-sp500-leadership)
[![License: CC BY 4.0](https://img.shields.io/badge/License-CC_BY_4.0-059669.svg)](LICENSE)
[![Validate Data](https://github.com/Bortlesboat/execscout-data/actions/workflows/validate-data.yml/badge.svg)](https://github.com/Bortlesboat/execscout-data/actions/workflows/validate-data.yml)

Search 542 public companies. Trace a connection between two boards, compare consecutive director elections, or check a leadership change against the original filing.

Who connects Apple and Nike? Try it with [Python](https://pypi.org/project/execscout/).

```sh
python -m pip install execscout
execscout path AAPL NKE
```

Or run the same lookup with Node 20 or newer.

```sh
npx --yes github:Bortlesboat/execscout-data#cli-v0.1.0 path AAPL NKE
```

[Try the path finder](https://execscout.org/boards/interlocks?view=path&a=apple&b=nike) · [Governance radar](https://execscout.org/governance/radar) · [Node CLI](https://github.com/Bortlesboat/execscout-data/tree/main/cli) · [Python](https://github.com/Bortlesboat/execscout-data/tree/main/cli/python) · [Agent skill](https://github.com/Bortlesboat/execscout-data/blob/main/skills/execscout/SKILL.md)

<p align="center">
  <a href="https://execscout.org">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/daily-brief-dark.png">
      <source media="(prefers-color-scheme: light)" srcset="assets/daily-brief-light.png">
      <img src="assets/daily-brief-light.png" alt="ExecScout daily brief with recent leadership changes, SEC filings and upcoming CEO handovers" width="100%">
    </picture>
  </a>
</p>

- **Daily SEC filing brief:** [https://execscout.org](https://execscout.org) · **Atom 1.0 RSS feed:** [`https://execscout.org/feeds/daily.atom`](https://execscout.org/feeds/daily.atom) · **JSON:** [`data/daily-brief.json`](data/daily-brief.json)
- **Free read-only MCP server (no API key):** `https://execscout.org/mcp` ([setup guide](mcp/README.md))
- **Live CORS-open JSON & CSV API:** [https://execscout.org/data](https://execscout.org/data) · **Markdown index:** [`llms.txt`](https://execscout.org/llms.txt) · [`llms-full.txt`](https://execscout.org/llms-full.txt)
- **Daily editions** · [Shareable graphic](assets/daily-brief.svg) · [Caption and sources](data/daily-edition.json) · [Change history](ledger/) · [Refresh checks](docs/sync.md)
- **Follow a company or person** · [Atom, Slack and webhook setup](https://github.com/Bortlesboat/execscout-data/tree/main/alerts) · [Sample person feed](https://execscout.org/feeds/people/tim-cook.atom)

## Snapshot (2027-01-02)

For the latest counts, see the [dataset manifest](data/manifest.json) and the [dated change history](ledger/).

| Benchmark | Headline Figure | Interactive Hub | Raw Files |
| --- | --- | --- | --- |
| **Daily SEC filing brief** | **142** curated moves, board exits, revolts & Form 4 buys | [Daily Brief](https://execscout.org/) · [Atom feed](https://execscout.org/feeds/daily.atom) | [JSON](data/daily-brief.json) · [Atom](feeds/daily.atom) |
| **Executive and director changes** | **1,737** since January 1, 2026 at 542 companies | [Atom feed](https://execscout.org/feeds/changes.atom) · [What counts](https://execscout.org/data#changes) | [CSV](data/changes.csv) · [JSON](data/changes.json) |
| **S&P 500 CEO changes (2026–2027)** | **62** in effect, **21** announced (**9** in Jan 2027) | [CEO changes](https://execscout.org/sp500/ceo-changes) · [Jan 2027 brief](https://execscout.org/reports/january-2027-ceo-handovers) | [CSV](data/sp500/ceo-changes.csv) · [JSON](data/sp500/ceo-changes.json) |
| **S&P 500 CFO changes (2026–2027)** | **111** in effect, **25** announced. Of all 136, 112 are lasting appointments, **50** of them from outside | [CFO changes](https://execscout.org/sp500/cfo-changes) | [CSV](data/sp500/cfo-changes.csv) · [JSON](data/sp500/cfo-changes.json) |
| **S&P 500 CEO tenure** | Longest: **Stephen A. Schwarzman** of Blackstone, since 1985. Median **5.0** years, average **7.2**; **112** of 504 CEOs at 10 years or more | [CEO tenure](https://execscout.org/sp500/ceo-tenure) | [CSV](data/sp500/ceo-tenure.csv) · [JSON](data/sp500/ceo-tenure.json) |
| **S&P 500 say-on-pay (2026)** | **5** failed (<50%), **25** under 70%, median **93.3%** across 487 votes | [Say on pay](https://execscout.org/sp500/say-on-pay/2026) | [CSV](data/sp500/say-on-pay-2026.csv) · [JSON](data/sp500/say-on-pay-2026.json) |
| **S&P 500 director votes (2026)** | **3** under 50%, **24** under 70%, **76** under 80%, median **98.1%** across 4,813 nominees | [Director votes](https://execscout.org/sp500/director-votes/2026) | [CSV](data/sp500/director-votes-2026.csv) · [JSON](data/sp500/director-votes-2026.json) |
| **S&P 500 CEO pay** | Median **$18.5M** across 497 companies, median pay ratio **204:1**, **33** at $50M+ | [CEO pay](https://execscout.org/sp500/ceo-pay) | [CSV](data/sp500/ceo-pay.csv) · [JSON](data/sp500/ceo-pay.json) |
| **Board interlocks** | **838** multi-board directors (**123** on 3+ boards), **1,097** shared boardroom pairs | [Board interlocks](https://execscout.org/boards/interlocks) | [CSV](data/interlocks.csv) · [JSON](data/interlocks.json) |
| **Board committee chairs** | **1,824** key seats (508 Comp, 523 Audit, 509 Nom/Gov, 284 Lead Directors) | [Committee chairs](https://execscout.org/boards/chairs) | [CSV](data/committee-chairs.csv) · [JSON](data/committee-chairs.json) |
| **People** | **6,869** executives and directors, one record a person: career, pay, board seats, votes and shared boards | [People](https://execscout.org/people) | [JSON index](data/people-index.json) |
| **Full company dossiers & stints** | **161** companies, **2,985** people, **3,817** role stints, **860** leadership events | [All companies](https://execscout.org/companies) | [JSON manifest](data/manifest.json) |

See [SCHEMA.md](SCHEMA.md) for the complete field-by-field data dictionary and [briefs/](briefs/) for readable Markdown tables.

---

## Quick Start

### 1. Python (zero-key fetch directly from ExecScout or local clone)

```python
import pandas as pd

# Read straight from the live public API (or replace with local data/sp500/*.csv). Python's default user agent gets a 403, so send one of your own.
api, agent = "https://execscout.org/api/v1", {"User-Agent": "my-research"}
pay = pd.read_csv(f"{api}/sp500/ceo-pay.csv", storage_options=agent)
votes = pd.read_csv(f"{api}/sp500/director-votes.csv", storage_options=agent)
interlocks = pd.read_csv(f"{api}/interlocks.csv", storage_options=agent)

print("Failed director votes (<50%):")
print(votes[votes["support"] < 50][["company", "ticker", "director", "support", "filing"]])
```

More examples: [Jupyter notebook](https://github.com/Bortlesboat/execscout-data/blob/main/examples/sp500_governance_explorer.ipynb) (renders directly on GitHub), [examples/python_quickstart.py](https://github.com/Bortlesboat/execscout-data/blob/main/examples/python_quickstart.py), [examples/mcp_python.py](https://github.com/Bortlesboat/execscout-data/blob/main/examples/mcp_python.py), and [examples/duckdb_queries.sql](https://github.com/Bortlesboat/execscout-data/blob/main/examples/duckdb_queries.sql).

### 2. DuckDB SQL (query live CSVs with zero downloads)

```sql
SELECT company, ticker, newCeo, oldCeo, oldCeoNext, effective, filing
FROM read_csv_auto('https://execscout.org/api/v1/sp500/ceo-changes.csv')
WHERE effective LIKE '2027-01%'
ORDER BY effective, company;
```

### 3. Connect AI Agents via MCP (Claude Code, Codex, Cursor, VS Code, Claude Desktop)

ExecScout runs a free, stateless, read-only Streamable HTTP **Model Context Protocol** server at `https://execscout.org/mcp` with **16 tools** — no API key required:

```bash
# Claude Code (1 command)
claude mcp add --transport http execscout https://execscout.org/mcp

# Codex CLI (1 command)
codex mcp add execscout --url https://execscout.org/mcp
```

**Cursor / Claude Desktop / Windsurf / VS Code (`mcp.json`):**

```json
{
  "mcpServers": {
    "execscout": {
      "url": "https://execscout.org/mcp"
    }
  }
}
```

| Tool | What it queries |
| --- | --- |
| `search_execscout` | Search all 542 covered public companies (161 full dossiers and 381 S&P 500 short records) and 7,500+ executives and directors by name, ticker, or company. |
| `get_company` | Get a public company’s executives, board of directors, tenure, committees, compensation, recent leadership changes, and primary SEC filing links. Works for all 542 covered companies (full dossiers and S&P 500 short pages). |
| `get_person` | Look up an executive or board director across all covered companies, unifying multi-company roles, board seats, committees, career history, education, compensation, shareholder votes, and SEC filing URLs. |
| `get_board_votes` | Query the S&P 500 director elections and say-on-pay votes of a year, 2026 or later. Name a company for its results over several years, or to see how funds voted there. Every result links to its SEC filing. |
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

See [mcp/README.md](mcp/README.md) for full client setup and curl examples, or run `node examples/mcp_client.mjs` / `python examples/mcp_python.py`. With LangChain: [`examples/mcp_langchain.py`](examples/mcp_langchain.py).

---

## Methodology & Data Integrity

1. **Primary sources only:** Every substantive fact cites a primary SEC filing (DEF 14A, Form 8-K, 10-K, 20-F, 6-K) or official company disclosure.
2. **Three vote types kept strictly distinct:**
   - **Director elections** (`director-votes`) are *shareholder* votes to elect nominees (`for / (for + against + withheld)`; abstentions and broker non-votes excluded).
   - **Say on pay** (`say-on-pay`) are advisory *shareholder* votes on executive compensation.
   - **Boardroom roll calls** (individual directors' votes on board resolutions) are shown only where a company explicitly discloses named roll-call votes.
3. **Unknowns stay null:** Missing start dates, ages, or counts are never guessed or inferred. Dates preserve the precision stated in the filing (`YYYY`, `YYYY-MM`, or `YYYY-MM-DD`).
4. **Returning directors:** Current term start (`since`) is tracked separately from cumulative board tenure (excluding time away).

---

## Contributing

Spotted a filing correction, a newly announced CEO/CFO/board change, a missing multi-board director match, or a Wikidata link? **Contributions are welcome — even a single sourced issue helps make public corporate governance data cleaner for everyone.**

- [Report a filing correction](https://github.com/Bortlesboat/execscout-data/issues/new?template=data-correction.yml)
- [Submit a CEO / CFO / board change](https://github.com/Bortlesboat/execscout-data/issues/new?template=missing-move.yml)
- [Link a multi-board director or Wikidata QID](https://github.com/Bortlesboat/execscout-data/issues/new?template=identity-match.yml)
- [Request a dataset, metric, or MCP tool](https://github.com/Bortlesboat/execscout-data/issues/new?template=dataset-request.yml)

Read [CONTRIBUTING.md](CONTRIBUTING.md) for evidence standards and validation steps.

---

## Citation & License

All datasets in this repository are released under **[Creative Commons Attribution 4.0 International (CC BY 4.0)](LICENSE)**. Please cite ExecScout (`https://execscout.org`) alongside the underlying primary SEC filing URL in each record (see [CITATION.cff](CITATION.cff) or GitHub's **"Cite this repository"** button). Not investment advice.
