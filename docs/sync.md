# Daily editions and corrections

The [weekday sync](https://github.com/Bortlesboat/execscout-data/actions/workflows/daily-sync.yml)
starts at 12:35 UTC. It checks the [published edition](https://execscout.org/api/v1/daily-edition.json)
against the daily brief, Atom feed, graphic and governance radar. A stale edition or a
failed validation stops publication. So does a CSV file that differs from its JSON file,
and one that lost more than a tenth of its rows since the edition before, unless it starts a
new year. The release date uses New York time. Each disclosure keeps its own reporting dates.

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
time is counted and has no changes yet. `fields` names the fields that every row gained in
that edition: they say something about the file, not about a company.
Routine rechecks, elapsed tenure and display order do not count as changes. The rolling
news feed and daily graphic stay in Git history. Days without a sync have no entry.

## Reproduce an edition

Use Node 22 in a clean checkout. The first command previews changes without writing.

```sh
node scripts/sync.mjs
node --test tests/ledger.test.mjs
node scripts/sync.mjs --today --write
node scripts/validate.mjs
node scripts/sync.mjs --files
```

The sync downloads a fixed list of public JSON, CSV, Markdown, text, SVG and Atom files
from execscout.org. It writes [SCHEMA.md](../SCHEMA.md) and [datapackage.json](../datapackage.json)
from the column descriptions in [data/columns.json](../data/columns.json), and stops if a CSV
file has other columns. It leaves examples, other prose, scripts and GitHub settings intact.
Use `--dist PATH` to check a local site build without writing. For a correction, update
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
