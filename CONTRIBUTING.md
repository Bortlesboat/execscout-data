# Contributing to ExecScout Open Data

Thank you for helping make public corporate leadership, board history, and shareholder vote data accurate and accessible.

## How You Can Help

1. **Report a filing correction** — Use the [Data Correction issue form](https://github.com/Bortlesboat/execscout-data/issues/new?template=data-correction.yml) if a title, start/end date, compensation figure, committee seat, or vote tally disagrees with the primary SEC filing or company report.
2. **Submit a leadership or board change** — Use the [Missing Move issue form](https://github.com/Bortlesboat/execscout-data/issues/new?template=missing-move.yml) when a company files a Form 8-K (Item 5.02 / 5.07), DEF 14A, or Form 6-K announcing a CEO, CFO, or board change.
3. **Link multi-board directors & Wikidata QIDs** — Use the [Identity Match issue form](https://github.com/Bortlesboat/execscout-data/issues/new?template=identity-match.yml) to verify that two listings refer to the same director (backed by age/bio/other-boards disclosure) or to contribute a verified Wikidata QID.
4. **Contribute examples, notebooks, or queries** — Pull requests adding clean Python, R, SQL/DuckDB, or MCP client examples under `examples/` are very welcome.

## Evidence Rules (Strict)

- **Primary sources only:** Every factual correction or addition must link directly to a primary SEC filing (EDGAR URL), stock-exchange disclosure, or official issuer annual report/press release.
- **No inferred dates or votes:** If a filing does not state a start month or day, keep the precision stated (`YYYY` or `YYYY-MM`). Never infer an individual director's internal boardroom vote from attendance or press coverage.
- **No private or confidential documents:** Never submit non-public documents, personal email addresses, or private contact information.

## Running Local Validation Before Opening a PR

```bash
node scripts/validate.mjs
```

The GitHub Actions workflow runs this same validator on every pull request.
