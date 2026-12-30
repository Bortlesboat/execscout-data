---
name: execscout
description: Research public company executives, board seats, shared directors, CEO pay, leadership changes and shareholder votes with ExecScout records and cited SEC filings.
---

# ExecScout

Use the connected ExecScout MCP tools if available. Otherwise use the installed `execscout` CLI or fetch the public [dataset manifest](https://execscout.org/api/v1/manifest.json) and follow the matching dataset path on `https://execscout.org`. Only submit public search terms. No API key is required.

| Question | Lookup |
| --- | --- |
| Which person or issuer is this? | `search_execscout` or `execscout search "Tim Cook"`. Match the issuer, role and profile ID before joining records. |
| Who leads the company or sits on its board? | `get_company` or `execscout who NVDA`. Use `get_person` with a profile ID and company for career history. Check the dated board at `/{companyId}/board/history`. |
| What changed? | `get_daily_brief` or `execscout brief`. Check `list_ceo_changes` for announcement and effective dates. Use `get_sec_filings` to locate the relevant filing passage. |
| Which directors connect two boards? | `find_board_paths` or `execscout path AAPL NKE`. Report each company and the named director at each step. Cite the returned path URL and supporting board records. |
| How much did holders support a nominee or pay proposal? | `get_board_votes` with `kind` set to `directors` or `say-on-pay`. For CEO pay, use `rank_ceo_pay` and check the fiscal year and currency. |
| Which disclosures warrant review? | `get_governance_radar` or `execscout radar`. Quote each measured condition with its date and filing. Avoid speculation about motives. |

## Reporting the evidence

- Lead with the finding, issuer and observation date. Link the ExecScout record and the primary disclosure behind each material claim. Follow `sourceUrl`, `filingUrl`, `filing` or the issuer's source register. Check the original filing when the title, date, vote or amount matters.
- Separate announced appointments from roles in effect. Preserve dates at their published precision. “On the board by” only establishes membership on the observation date. Keep the current term separate from earlier service.
- Directors share seats across issuers. A path alone cannot establish communication or influence. An empty search only rules out matches within the returned scope.
- Shareholders elect directors and vote on compensation. A director's own vote requires a named board-resolution record. Distinguish reported total compensation from SEC compensation actually paid.
- Compare returned rows with `totalMatches` or `total` before claiming full coverage. State the period and denominator. Preserve missing values and flag conflicts, stale records or partial results.
