# Data Dictionary & Schema Reference

All JSON files follow schema version `1` and expose a top-level `records` array alongside metadata (`checked` / `asOf`, `year`). All CSV files are RFC 4180 compliant with a UTF-8 BOM so international names open cleanly in Excel, DuckDB, Polars, and pandas.

## S&P 500 Datasets (`data/sp500/`)

### `ceo-changes.csv` / `ceo-changes.json`
| Column | Type | Meaning |
| --- | --- | --- |
| `ticker` | string | Primary exchange ticker |
| `company` | string | Everyday company name |
| `companyId` | string | ExecScout URL slug (`https://execscout.org/{companyId}`) |
| `sector` | string | GICS sector |
| `newCeo` | string \| null | Incoming CEO name (null if departure announced without successor) |
| `cameFrom` | string \| null | Disclosed prior role or employer |
| `origin` | string \| null | `inside`, `board`, or `outside` |
| `interim` | boolean | Whether the appointment is interim/acting |
| `newRole` | string \| null | `CEO` or `co-CEO` |
| `oldCeo` | string \| null | Outgoing CEO name |
| `oldCeoNext` | string \| null | Disclosed post-CEO role (e.g., `Executive Chair`, `Retiring`, `Adviser`) |
| `announced` | string | Filing announcement date (`YYYY-MM-DD`) |
| `effective` | string \| null | Effective handover date (`YYYY-MM-DD` or `YYYY-MM`) |
| `filing` | string | Direct SEC Form 8-K / disclosure URL |

### `cfo-changes.csv` / `cfo-changes.json`
The columns of `ceo-changes`, for chief financial officers: `newCfo`, `oldCfo` and `oldCfoNext` stand in for `newCeo`, `oldCeo` and `oldCeoNext`. `newRole` and `oldRole` are `CFO`, or `principal financial officer` for whoever signs the reports at a company without a CFO.

### `changes.csv` / `changes.json`
One record for each person and change at every company covered, newest announcement first.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | string | Company, person, office, kind and date |
| `announced`, `effective` | string \| null | Day of the filing or press release, or an earlier one it gives. The first news can be a few days older, and for a CEO or CFO who hands over it can be the day the successor was named; the new holder's first day or the last day of whoever leaves, as exact as the filing |
| `company`, `ticker`, `companyId`, `person`, `personId` | string \| null | Who and where. `personId` is empty for someone who no longer appears on the company's page. |
| `office` | string | `CEO`, `CFO`, `executive` or `director` |
| `kind` | string | `appointment`, `departure` (from the office or the seat) or `role-change` |
| `title`, `interim` | string \| null, boolean | The office in the filing's words |
| `succeeds`, `before`, `next` | string \| null | Predecessor, previous job and next job, for CEOs and CFOs |
| `headline`, `detail` | string | The change in one line, and a fuller sentence where the record has one |
| `filing`, `path` | string | The filing (where there is none, the company's own notice or page, or a press report), and the page on ExecScout |

### `ceo-tenure.csv` / `ceo-tenure.json`
| Column | Type | Meaning |
| --- | --- | --- |
| `ticker`, `company`, `companyId`, `sector` | string | Issuer identifiers |
| `rank` | number | Place by time in office, longest first. CEOs who began on the same date share it. |
| `ceo`, `ceoId` | string | Chief executive in office on `asOf` |
| `role` | string | `CEO`, `co-CEO`, `interim CEO` or the office the company gives its principal executive officer |
| `since` | string | Start of the current term in that office, as precise as the filing (`YYYY`, `YYYY-MM` or `YYYY-MM-DD`) |
| `years` | number | Years in office, in full tenths. A year or a month alone counts from its middle. |
| `chair` | boolean | Whether the CEO also chairs the board |
| `note`, `noteFiling` | string \| null | Interim, co-CEO, predecessor-company or earlier terms, which `years` leaves out, and a filing for them where it is not `filing` |
| `filing` | string | SEC filing that gives the start date |

### `say-on-pay.csv` / `say-on-pay.json`
| Column | Type | Meaning |
| --- | --- | --- |
| `ticker`, `company`, `companyId`, `sector` | string | Issuer identifiers |
| `meeting` | string | Shareholder meeting date (`YYYY-MM-DD`) |
| `support` | number | `for / (for + against)` as a percentage (0–100) |
| `previous` | number \| null | Prior year's say-on-pay support percentage |
| `change` | number \| null | Year-over-year percentage-point change |
| `ceoPay` | number \| null | CEO total compensation (USD) for the fiscal year voted on |
| `for`, `against`, `abstain` | number \| null | Reported share counts |
| `filing` | string | Direct SEC Form 8-K Item 5.07 URL |

### `director-votes.csv` / `director-votes.json`
| Column | Type | Meaning |
| --- | --- | --- |
| `ticker`, `company`, `companyId`, `sector` | string | Issuer identifiers |
| `director` | string | Nominee name |
| `directorId` | string \| null | ExecScout profile/anchor ID |
| `meeting` | string | Shareholder meeting date (`YYYY-MM-DD`) |
| `support` | number | `for / (for + against + withheld)` as a percentage (0–100) |
| `for`, `against`, `withheld`, `abstain` | number \| null | Reported share counts |
| `filing` | string | Direct SEC Form 8-K Item 5.07 URL |

### `ceo-pay.csv` / `ceo-pay.json`
| Column | Type | Meaning |
| --- | --- | --- |
| `ticker`, `company`, `companyId`, `sector` | string | Issuer identifiers |
| `ceo` | string | Principal Executive Officer name from the Summary Compensation Table |
| `successor` | string \| null | Successor name if a permanent handover has taken effect since fiscal year end |
| `fiscalYearEnd` | string | Fiscal year end date (`YYYY-MM-DD`) |
| `total` | number | Total reported compensation in USD (Summary Compensation Table) |
| `actuallyPaid` | number \| null | SEC compensation actually paid in USD. This measure adjusts for the value of equity and pensions and may be negative. |
| `payNote` | string, optional | Context for the reported pay or returns |
| `ratioFiling`, `performanceFiling` | string, optional | Supplemental filings where the pay ratio or performance measure has a different source |
| `ratio` | number \| null | Disclosed CEO-to-median-employee pay ratio |
| `ratioBasis`, `ratioPay` | string, number, optional | Who or what the company used for the ratio and the amount it disclosed in USD |
| `ratioMismatch` | boolean, optional | The reported ratio differs from the two printed amounts by more than one ratio point |
| `medianEmployee` | number \| null | Disclosed median employee annual pay (USD) |
| `tsr` | number \| null | Value of $100 invested over the proxy's pay-vs-performance window (typically 5 years) |
| `support` | number \| null | Matching say-on-pay support percentage for that fiscal year |
| `filing` | string | Primary SEC filing for the reported total |

## Governance & Cross-Company Datasets (`data/`)

### `interlocks.csv` / `interlocks.json`
- `records[]`: Multi-board directors serving on 2+ covered boards (`id`, `name`, `seatCount`, `primaryPath`, `seats[]`).
- `pairs[]` (JSON): Company pairs sharing 1+ active directors (`companies[]`, `sharedCount`, `directors[]`).

### `committee-chairs.csv` / `committee-chairs.json`
- `records[]`: Audit Chairs, Compensation Chairs, Nominating & Governance Chairs, and Lead Independent Directors across full-dossier companies (`company`, `ticker`, `roleKey`, `roleLabel`, `committee`, `name`, `since`, `tenureYears`, `supportPct`, `supportChangePts`, `meeting`, `path`, `filing`).

### `people-index.json`, `companies.json`, `persons.json`, `role-stints.json`, `roster-events.json`
- `people-index.json`: Index of all unified cross-company person ledgers at `https://execscout.org/people/{id}` and `https://execscout.org/api/v1/people/{id}.json`.
- `companies.json`: Full-dossier issuer metadata, stock listings, verification dates, Atom feed URLs, and full `sources[]` registers.
- `persons.json`, `role-stints.json`, `roster-events.json`: Normalized relational exports derived from the full company dossiers.

### `governance-radar.json`
Each record has a stable `id`, `companyId`, `ticker`, `kind`, `headline`, `date`, relative `path` and `sources` with document titles and URLs. The date identifies the event or latest supporting source check. Pay committee links and repeat votes include short boards. Succession, advance notice and insider clusters use the full dossiers. [Selection rules](https://execscout.org/governance/radar).

### `daily-brief.json` and `daily-edition.json`
The brief has an `asOf` date, `upcoming` handovers, vote `flashpoints` and a dated `records` list. The edition contains the suggested `caption`, `graphic`, destination `url` and up to five underlying rows with `sourceUrl`. Its `calendar` flag distinguishes scheduled effective dates from the recent filing list. [Change log format](docs/sync.md).
