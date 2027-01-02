# Daily editions and corrections

The [weekday sync](https://github.com/Bortlesboat/execscout-data/actions/workflows/daily-sync.yml)
starts at 12:35 UTC. It checks the [published edition](https://execscout.org/api/v1/daily-edition.json)
against the daily brief, Atom feed, graphic and governance radar. A stale edition or a
failed validation stops publication. So does a CSV file that differs from its JSON file,
and one that lost more than a tenth of its rows since the edition before. The release date
uses New York time. Each disclosure keeps its own reporting dates.

## Votes by year

`say-on-pay` and `director-votes` show one year and move on to the next one in May. Each year
also has files of its own, such as [say-on-pay-2026.csv](../data/sp500/say-on-pay-2026.csv),
and those stay. The sync takes the years from the lists and checks that

- the list on show is the same as the file of its year, and both lists have the same years
- every company of the index has a row or is named in `without`, which tells a year that has
  just begun, even one without a vote, from a file that was cut short
- the number of companies and the date of the index are those in the manifest
- no published year goes missing, and a year that is over keeps every row

A row can be taken out for a good reason. The sync stops all the same and prints a line such as
`sp500/say-on-pay-2026: 486 records, 487 before`. Find out what happened, then start the
workflow by hand and give it that line as `accept`. On your own machine it is
`node scripts/sync.mjs --accept "LINE"`.

## Read the change history

Each file in [ledger/](../ledger/) describes one observed edition. The first file records
the baseline counts and a SHA-256 digest. The Git commit that introduced it holds the
starting rows. A file ending in `.002.json` records a second observation on the same day.
Follow `parent` to the preceding file's `digest`. These links help detect accidental edits.

Each `changes` row gives the dataset, its key, and the before and after values. A null
value means the row was absent from that edition. It does not establish when a person left
a board. Use the dates and filing links in the row to check what happened. Interlocks link
to the underlying seat profiles. Corrections to key fields appear as a removal and an addition.

The history covers role stints, roster events, every executive and director change, CEO
changes, shared directors, committee chairs, governance radar findings, CEO pay, say-on-pay
and director elections. `counts` lists what an entry covers. A file covered for the first
time is counted and has no changes yet. The votes of all years count together, so a list that
moves on to the next year removes nothing. `fields` names the fields that every row gained in
that edition: they say something about the file, not about a company.
Routine rechecks, elapsed tenure and display order do not count as changes. The rolling
news feed and daily graphic stay in Git history. Days without a sync have no entry.

## Follow one correction

On January 2, 2027 one row of the pay votes changed: Copart, meeting of December 1, 2026.

1. The [report on the vote of 2025](https://www.sec.gov/Archives/edgar/data/900075/000119312525315830/d53415d8k.htm)
   gives 770,518,442 votes for, 63,624,957 against and 1,744,104 "withheld". The list counted
   withheld as against, so `previous` was 92.1797.
2. The [report of 2026](https://www.sec.gov/Archives/edgar/data/900075/000119312526489724/d191794d8k.htm)
   calls the same column "Abstentions". Abstentions don't count in `support`. That makes
   770,518,442 ÷ (770,518,442 + 63,624,957) = 92.3724%.
3. [ledger/2027-01-02.005.json](../ledger/2027-01-02.005.json) has the row before and after.
   `previous` and `change` are new, the key is the same.

## A question without an answer

Jonathan Biller was the chief legal officer of Vertex. The annual report of February 13, 2026
still names him. His successor's [first insider form](https://www.sec.gov/Archives/edgar/data/875320/000087532026000132/xslF345X02/wk-form3_1772574110.xml)
puts her in the office on March 1, and we found no filing that announces the change. The record
`vertex-pharmaceuticals:jonathan-biller:executive:departure:2026-03-01` in
[data/changes.json](../data/changes.json) rests on that form and says so in `detail`. A field stays
empty where nothing gives its value. If you know a source, [send it](https://github.com/Bortlesboat/execscout-data/issues/new?template=data-correction.yml).

## Reproduce an edition

Use Node 22 in a clean checkout. The first command previews changes without writing.

```sh
node scripts/sync.mjs
node --test tests/*.test.mjs
node scripts/sync.mjs --today --write
node scripts/validate.mjs
node scripts/sync.mjs --files
```

The sync downloads a fixed list of public JSON, CSV, Markdown, text, SVG and Atom files
from execscout.org, and the votes of each year. It writes [SCHEMA.md](../SCHEMA.md) and [datapackage.json](../datapackage.json)
from the column descriptions in [data/columns.json](../data/columns.json), and stops if a CSV
file has other columns. It leaves examples, other prose, scripts and GitHub settings intact.
Use `--dist PATH` to check a local site build without writing. To collect something new, release
the site with it first, then the scripts here, and then run the sync. Older scripts leave out
what they don't know. For a correction, update
the source record upstream and sync again. Editing an archived row breaks the digest check.

## Hugging Face mirror

A separate weekday job copies the verified GitHub edition to the
[Hugging Face dataset](https://huggingface.co/datasets/bortles/execscout-sp500-leadership).
Compare `data/daily-edition.json` in both places to check their dates.

The GitHub workflow also supports an optional upload using a repository secret named
`HF_TOKEN` with write access to that dataset. With this option disabled the data sync
still runs and reports that it skipped the upload. When enabled it checks the exact
Git revision from the sync, even when that run had no new changes.

`python3 scripts/sync-hf.py` previews differences using public file metadata. For a manual
upload, use `huggingface_hub==2.8.0`, provide the token through the environment and add
`--write`. Only the generated files, ledger, selected documentation and preview images
are eligible. The upload uses the [Hub client's parent revision check](https://huggingface.co/docs/huggingface_hub/en/package_reference/hf_api#huggingface_hub.HfApi.create_commit)
and verifies each changed file against the returned revision. It never deletes remote files
or replaces an existing ledger entry. After an interrupted upload, preview again before retrying.
