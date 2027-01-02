// What an edition is made of and the checks it has to pass. Pure: sync.mjs downloads it, and the tests make small ones of their own.
// The file list is deliberately independent of the downloaded manifest.
import assert from 'node:assert/strict';
import { localPath } from './docs.mjs';
import { snapshot, tracked } from './ledger.mjs';

const lists = ['ceo-changes', 'cfo-changes', 'ceo-pay', 'ceo-tenure', 'director-votes', 'say-on-pay'];
const paths = {
  'feeds/daily.atom': '/feeds/daily.atom',
  'assets/daily-brief.svg': '/api/v1/daily-brief.svg',
  'llms.txt': '/llms.txt',
  'llms-full.txt': '/llms-full.txt',
  'data/columns.json': '/api/v1/columns.json',
  'briefs/board-interlocks.md': '/boards/interlocks.md',
  'briefs/committee-chairs.md': '/boards/chairs.md',
  'briefs/january-2027-ceo-handovers.md': '/reports/january-2027-ceo-handovers.md',
  'briefs/sp500-governance-2026.md': '/reports/sp500-governance-2026.md',
};
for (const id of lists) paths[`briefs/sp500-${id}.md`] = `/sp500/${id}.md`;
for (const id of ['manifest', 'daily-brief', 'daily-edition', 'companies', 'persons', 'people-index',
  'sectors', 'screener', 'sp500/governance-almanac', 'sp500/ceo-tenure', 'sp500/cfo-changes', ...tracked]) {
  paths[`data/${id}.json`] = `/api/v1/${id}.json`;
}
for (const id of ['changes', 'interlocks', 'committee-chairs', ...lists.map(id => 'sp500/' + id)]) {
  paths[`data/${id}.csv`] = `/api/v1/${id}.csv`;
}

/** These two show one year and move on to the next. Each year also stays in files of its own, `sp500/say-on-pay-2026.json` and `.csv`. */
const votes = ['sp500/say-on-pay', 'sp500/director-votes'];
/** The years an edition has votes of, the newest first. None before they had files of their own. */
export function votedYears(files) {
  const { years = [] } = JSON.parse(files[`data/${votes[0]}.json`] ?? '{}');
  assert.ok(Array.isArray(years) && years.every(y => Number.isInteger(y) && y >= 2026 && y < 2100), 'Years of the votes');
  return years;
}
/** Every file of an edition with votes of these years: its path here and on the site. */
export function filesOf(years) {
  const files = { ...paths };
  for (const id of votes) for (const year of years) for (const ext of ['json', 'csv']) files[`data/${id}-${year}.${ext}`] = `/api/v1/${id}-${year}.${ext}`;
  return files;
}

/** The rows of a CSV file: a quoted cell can hold a comma, a quote or a line break. */
export function rows(text) {
  const out = [[]];
  for (const [, quoted, plain, end] of text.slice(1).matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    out.at(-1).push(quoted?.replaceAll('""', '"') ?? plain);
    if (end !== ',') out.push([]);
  }
  return out.filter(r => r.length > 1);
}
/** The CSV and the JSON file of one dataset tell the same: a download can catch one of them from before an update. */
function agree(id, csv, records) {
  const [columns, ...lines] = rows(csv);
  assert.equal(lines.length, records.length, `CSV row count: ${id}`);
  lines.forEach((line, i) => columns.forEach((column, c) => {
    if (column in records[i]) assert.equal(line[c], String(records[i][column] ?? ''), `${id}: ${column} of row ${i + 1} differs between the CSV and the JSON file`);
  }));
}

/** An edition that lost a tenth of a file is a mistake, not news. A list that moved on to another year starts again. A year that is over keeps every row. */
export function lost(before, now) {
  return Object.entries(before).filter(([id, was]) => {
    const is = now[id];
    return !is || !/^(?:daily-|governance-radar)/.test(id) && was.year === is.year && is.records.length < was.records.length * (was.closed || is.closed ? 1 : 0.9);
  }).map(([id, was]) => `${id}: ${now[id] ? `${now[id].records.length} records` : 'missing'}, ${was.records.length} before`);
}

/** `before` is the copy in the repository: a file just added to the list isn't there until its first sync. `datasets` are those of its ledger entry. */
export function validate(files, before = false, datasets = tracked) {
  const manifest = JSON.parse(files['data/manifest.json']);
  assert.equal(manifest.schemaVersion, 1);
  const years = votedYears(files);
  // The manifest lists the files of each year with the list they belong to.
  const listed = new Map(manifest.datasets.flatMap(d => [d, ...(d.years ?? []).map(y => ({ ...y, id: d.id }))]).map(d => [d.path, d]));
  const tables = {};
  const json = {};
  for (const [name, path] of Object.entries(filesOf(years))) {
    const text = files[name];
    if (before && text === undefined && !tracked.some(id => name === `data/${id}.json`)) continue;
    assert.ok(text?.trim() && !/^\s*(?:<!doctype html|<html)/i.test(text), name);
    if (!name.endsWith('.json') || ['data/manifest.json', 'data/columns.json'].includes(name)) continue;
    const meta = listed.get(path);
    assert.ok(meta, `Missing from manifest: ${name}`);
    const data = JSON.parse(text);
    assert.equal(data.schemaVersion, 1, name);
    assert.equal(data.dataset, meta.id, name);
    assert.ok(Array.isArray(data.records) && data.records.length === meta.count, name);
    // Every company of an S&P 500 list has a row or is named as having none. That tells a year that has just begun from a file that was cut short.
    const everyone = data.membership && data.without;
    if (everyone) assert.ok(new Set(data.records.map(r => r.companyId)).size + data.without.length >= data.companies, `${name}: companies without a row or a reason`);
    assert.ok(meta.count > 0 || everyone || ['governance-radar', 'daily-edition'].includes(meta.id), name);
    if (meta.year) assert.equal(data.year, meta.year, `${name}: another year`);
    if (meta.coverage?.membership && data.membership) assert.deepEqual([data.companies, data.membership], [meta.coverage.of, meta.coverage.membership], `${name}: another index than in the manifest`);
    const id = name.slice('data/'.length, -'.json'.length);
    json[id] = data;
    tables[id] = data.records;
    const csv = files[`data/${id}.csv`];
    if (csv !== undefined) {
      assert.equal(meta.csv, path.replace(/json$/, 'csv'));
      assert.ok(csv.startsWith('\ufeff'), `Missing CSV BOM: ${id}`);
      agree(id, csv, data.records);
    }
    for (const row of data.records) if (row.filing) assert.match(row.filing, /^https:\/\//, name);
  }
  if (years.length) for (const id of votes) {
    assert.deepEqual(json[id].years, years, `${id}: other years`);
    assert.deepEqual(json[id].records, json[`${id}-${json[id].year}`]?.records, `${id} differs from the file of its year`);
    tables[id] = years.flatMap(year => tables[`${id}-${year}`]);   // the ledger follows every year, whichever one the list shows
  }
  if (files['data/columns.json']) {
    const described = new Map(JSON.parse(files['data/columns.json']).files.flatMap(f => [f.csv, ...(f.yearly ? years.map(y => f.yearly.replace('{year}', y)) : [])].map(csv => [localPath(csv), f.columns.map(c => c.name).join()])));
    for (const name of Object.keys(files).filter(n => n.endsWith('.csv') && files[n])) assert.equal(files[name].slice(1, files[name].search(/\r?\n/)), described.get(name), `Columns of ${name}`);
  }
  const { asOf, items, records } = json['daily-brief'];
  assert.equal(json['daily-edition'].asOf, asOf, 'Mixed edition dates');
  assert.equal(json['governance-radar'].asOf, asOf, 'Mixed radar dates');
  assert.deepEqual(items, records, 'Brief items differ from its public records');
  for (const row of tables['governance-radar']) {
    assert.ok(row.sources?.length, 'Radar row missing sources');
    for (const source of row.sources) assert.match(source.url, /^https:\/\//);
  }
  const disclosures = new Set([...items, ...json['daily-brief'].upcoming].map(row => row.sourceUrl));
  for (const row of tables['daily-edition']) {
    assert.match(row.sourceUrl, /^https:\/\//);
    assert.ok(disclosures.has(row.sourceUrl), 'Edition does not match brief');
  }
  assert.equal(manifest.issuerCount, tables.companies.length);
  const feed = files['feeds/daily.atom'];
  assert.ok(feed.includes('<entry>') && feed.trimEnd().endsWith('</feed>'), 'Incomplete Atom feed');
  assert.equal(feed.match(/<updated>([^T]+)T/)?.[1], asOf, 'Mixed Atom dates');
  const svg = files['assets/daily-brief.svg'];
  assert.ok(svg.startsWith('<svg ') && svg.includes(asOf) && svg.trimEnd().endsWith('</svg>'), 'Mixed SVG dates');
  assert.doesNotMatch(svg, /<script|<foreignObject|\son\w+\s*=|javascript:/i, 'Unexpected active SVG');
  return { asOf, json, current: snapshot(tables, datasets) };
}
