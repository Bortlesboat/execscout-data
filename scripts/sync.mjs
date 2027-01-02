// The file list is deliberately independent of the downloaded manifest.
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { dataPackage, localPath, schemaMd } from './docs.mjs';
import { entryName, nextEntry, snapshot, tracked, verifyEntry } from './ledger.mjs';

const root = new URL('../', import.meta.url);
const site = 'https://execscout.org';
const { values: opts } = parseArgs({ options: {
  write: { type: 'boolean' }, today: { type: 'boolean' },
  dist: { type: 'string' }, files: { type: 'boolean' },
} });
assert.ok(!opts.write || (!opts.dist && !opts.files), 'Only a live sync can write');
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

const types = { '.json': 'application/json', '.csv': 'text/csv', '.svg': 'image/svg+xml',
  '.md': 'text/markdown', '.txt': 'text/plain', '.atom': 'application/atom+xml' };
async function download(path) {
  if (opts.dist) return readFile(resolve(opts.dist, path.slice(1)), 'utf8');
  const res = await fetch(site + path, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  assert.equal(res.status, 200, `${path}: HTTP ${res.status}`);
  assert.equal(res.headers.get('content-type')?.split(';')[0], types[extname(path)], path);
  // Response.text() strips the UTF-8 BOM that the CSV downloads carry.
  return Buffer.from(await res.arrayBuffer()).toString('utf8');
}

/** The rows of a CSV file: a quoted cell can hold a comma, a quote or a line break. */
function rows(text) {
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

/** What the field reference and the data package say of these files. */
const docs = files => {
  const columns = JSON.parse(files['data/columns.json']), { asOf } = JSON.parse(files['data/daily-brief.json']);
  return { 'SCHEMA.md': schemaMd(columns, files), 'datapackage.json': dataPackage(columns, files, { asOf, companies: JSON.parse(files['data/companies.json']).records.length, covered: JSON.parse(files['data/screener.json']).records.length }) };
};

/** An edition that lost a tenth of a file is a mistake, not news. A list of one year starts again with the year. */
function lost(before, now) {
  return Object.entries(now).filter(([id]) => before[id] && !/^(?:daily-|governance-radar)/.test(id) && before[id].year === now[id].year && now[id].records.length < before[id].records.length * 0.9)
    .map(([id]) => `${id}: ${now[id].records.length} records, ${before[id].records.length} before`);
}

/** `before` is the copy in the repository: a file just added to the list isn't there until its first sync. `datasets` are those of its ledger entry. */
function validate(files, before = false, datasets = tracked) {
  const manifest = JSON.parse(files['data/manifest.json']);
  assert.equal(manifest.schemaVersion, 1);
  const tables = {};
  const json = {};
  for (const [name, path] of Object.entries(paths)) {
    const text = files[name];
    if (before && text === undefined && !tracked.some(id => name === `data/${id}.json`)) continue;
    assert.ok(text?.trim() && !/^\s*(?:<!doctype html|<html)/i.test(text), name);
    if (!name.endsWith('.json') || ['data/manifest.json', 'data/columns.json'].includes(name)) continue;
    const meta = manifest.datasets.find(item => item.path === path);
    assert.ok(meta, `Missing from manifest: ${name}`);
    const data = JSON.parse(text);
    assert.equal(data.schemaVersion, 1, name);
    assert.equal(data.dataset, meta.id, name);
    assert.ok(Array.isArray(data.records) && data.records.length === meta.count, name);
    assert.ok(meta.count > 0 || ['governance-radar', 'daily-edition'].includes(meta.id), name);
    const id = name.slice('data/'.length, -'.json'.length);
    json[id] = data;
    tables[id] = data.records;
    const csv = files[`data/${id}.csv`];
    if (csv !== undefined) {
      assert.equal(meta.csv, paths[`data/${id}.csv`]);
      assert.ok(csv.startsWith('\ufeff'), `Missing CSV BOM: ${id}`);
      agree(id, csv, data.records);
    }
    for (const row of data.records) if (row.filing) assert.match(row.filing, /^https:\/\//, name);
  }
  if (files['data/columns.json']) {
    const described = new Map(JSON.parse(files['data/columns.json']).files.map(f => [localPath(f.csv), f.columns.map(c => c.name).join()]));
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

async function optionalRead(path, reader) {
  try { return await reader(new URL(path, root), 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
const ledger = (await optionalRead('ledger/', readdir) ?? [])
  .filter(n => /^\d{4}-\d{2}-\d{2}\.\d{3,}\.json$/.test(n))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(n => 'ledger/' + n);
let last = null;
for (const name of ledger) {
  const entry = JSON.parse(await readFile(new URL(name, root), 'utf8'));
  verifyEntry(entry, last);
  assert.equal(entryName(entry), name);
  last = entry;
}
const existing = {};
for (const name of Object.keys(paths)) existing[name] = await optionalRead(name, readFile);

if (opts.files) {
  const { asOf, current } = validate(existing, false, Object.keys(last.counts));
  assert.equal(last.snapshot, current.digest, 'Unrecorded data changes');
  assert.equal(last.asOf, asOf);
  for (const [name, text] of Object.entries(docs(existing))) assert.equal((await readFile(new URL(name, root), 'utf8')).replaceAll('\r\n', '\n'), text, `${name} is written from data/columns.json`);
  console.log(JSON.stringify([...Object.keys(paths), ...ledger]));
} else {
  const incoming = {};
  for (const [name, path] of Object.entries(paths)) incoming[name] = (await download(path)).replaceAll('\r\n', '\n');
  const { asOf, json, current } = validate(incoming);
  if (opts.today) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    assert.equal(asOf, day, 'Today’s edition has not been deployed');
  }
  const previous = existing['data/daily-brief.json'];
  if (previous) assert.ok(asOf >= JSON.parse(previous).asOf, 'Refusing an older edition');
  const before = last && validate(existing, true, Object.keys(last.counts));
  if (before) assert.deepEqual(lost(before.json, json), [], 'Records are missing');
  const entry = nextEntry(asOf, current, last, before?.current);
  Object.assign(incoming, docs(incoming));
  for (const name of ['SCHEMA.md', 'datapackage.json']) existing[name] = await optionalRead(name, readFile);
  const changed = Object.keys(incoming).filter(name => existing[name]?.replaceAll('\r\n', '\n') !== incoming[name]);
  console.log(JSON.stringify({ asOf, files: Object.keys(paths).length, changed,
    ledger: entry && entryName(entry), disclosuresChanged: entry?.changes.length ?? 0, write: !!opts.write }));
  if (opts.write) {
    if (entry) await mkdir(new URL('ledger/', root), { recursive: true });
    for (const name of changed) await writeFile(new URL(name, root), incoming[name]);
    if (entry) await writeFile(new URL(entryName(entry), root), JSON.stringify(entry, null, 2) + '\n', { flag: 'wx' });
  }
}
