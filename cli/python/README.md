# ExecScout for Python

Look up a public company's board, trace shared directors and check shareholder votes against the filings. Python 3.10+ with no runtime dependencies or API key.

Install from [PyPI](https://pypi.org/project/execscout/) in your virtual environment.

```sh
python -m pip install execscout
execscout who NVDA
execscout path AAPL NKE
execscout search "Tim Cook"
execscout brief
execscout revolts
execscout radar --kind votes --limit 5
execscout card > daily.svg
```

Use `python -m execscout` if the Node CLI also owns the `execscout` command. Lookups print JSON. `card` downloads the dated [daily brief SVG](https://execscout.org/api/v1/daily-brief.svg). A failed lookup exits with a nonzero status.

## Query from a notebook

```python
import execscout

votes = execscout.call("get_board_votes", company="NVDA", kind="directors")
for vote in votes["results"]:
    print(vote["meeting"], vote["director"], vote["supportPct"], vote["filingUrl"])
```

`call` accepts a [public MCP tool](https://execscout.org/data#mcp) and its named arguments. It returns the tool's structured result and raises `execscout.ExecScoutError` on lookup or network failure.

- `path` shows direct or two-hop links among covered boards. An empty result leaves longer paths and uncovered companies unresolved.
- `revolts` returns up to 50 director elections at or below 80% support and 50 advisory pay votes at or below 70%. Check each report's `totalMatches`. Both are shareholder votes.
- `radar [company]` accepts a ticker or company slug, an optional `--kind` of `pay`, `succession`, `bylaw`, `votes` or `buys`, and `--limit` from 1 to 100. Review the evidence before drawing conclusions.

## Connect a stdio MCP client

```json
{"mcpServers":{"execscout":{"command":"python","args":["-m","execscout","mcp"]}}}
```

Use the virtual environment's Python executable when your client has a different PATH. The bridge forwards tool arguments and resource URIs to [ExecScout](https://execscout.org/mcp). It requires internet access. Only send public queries. For development, `EXECSCOUT_ORIGIN` also accepts a local HTTP loopback server.

The [data](https://github.com/Bortlesboat/execscout-data/blob/main/LICENSE) are available under CC BY 4.0. Credit ExecScout and retain the underlying filing links when reusing records.

To work from source, run `python -m pip install ./cli/python` from the [repository](https://github.com/Bortlesboat/execscout-data) root. Run `python -m unittest -v` from this directory for the offline tests.
