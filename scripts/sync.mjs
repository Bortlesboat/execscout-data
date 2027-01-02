// Copies the published edition into this repository: collects its files, checks them (edition.mjs) and records what changed (ledger.mjs).
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { dataPackage, schemaMd } from './docs.mjs';
import { filesOf, lost, validate, votedYears } from './edition.mjs';
import { entryName, nextEntry, verifyEntry } from './ledger.mjs';

const root = new URL('../', import.meta.url);
const site = 'https://execscout.org';
const { values: opts } = parseArgs({ options: {
  write: { type: 'boolean' }, today: { type: 'boolean' },
  dist: { type: 'string' }, files: { type: 'boolean' },
  accept: { type: 'string', multiple: true, default: [] },
} });
assert.ok(!opts.write || (!opts.dist && !opts.files), 'Only a live sync can write');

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
/** The files of an edition: those that are always there, and then the ones of each year it has votes of. */
async function collect(read) {
  const files = {};
  const add = async years => { for (const [name, path] of Object.entries(filesOf(years))) if (!(name in files)) files[name] = await read(name, path); };
  await add([]);
  await add(votedYears(files));
  return files;
}

/** What the field reference and the data package say of these files. */
const docs = files => {
  const columns = JSON.parse(files['data/columns.json']), { asOf } = JSON.parse(files['data/daily-brief.json']);
  return { 'SCHEMA.md': schemaMd(columns, files), 'datapackage.json': dataPackage(columns, files, { asOf, companies: JSON.parse(files['data/companies.json']).records.length, covered: JSON.parse(files['data/screener.json']).records.length }) };
};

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
const existing = await collect(name => optionalRead(name, readFile));

if (opts.files) {
  const { asOf, current } = validate(existing, false, Object.keys(last.counts));
  assert.equal(last.snapshot, current.digest, 'Unrecorded data changes');
  assert.equal(last.asOf, asOf);
  for (const [name, text] of Object.entries(docs(existing))) assert.equal((await readFile(new URL(name, root), 'utf8')).replaceAll('\r\n', '\n'), text, `${name} is written from data/columns.json`);
  console.log(JSON.stringify([...Object.keys(existing), ...ledger]));
} else {
  const incoming = await collect(async (name, path) => (await download(path)).replaceAll('\r\n', '\n')), files = Object.keys(incoming).length;
  const { asOf, json, current } = validate(incoming);
  if (opts.today) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    assert.equal(asOf, day, 'Today’s edition has not been deployed');
  }
  const previous = existing['data/daily-brief.json'];
  if (previous) assert.ok(asOf >= JSON.parse(previous).asOf, 'Refusing an older edition');
  const before = last && validate(existing, true, Object.keys(last.counts));
  // `--accept` takes the line of a loss that was looked into and is right, word for word.
  if (before) assert.deepEqual(lost(before.json, json).filter(line => !opts.accept.includes(line)), [], 'Records are missing');
  const entry = nextEntry(asOf, current, last, before?.current);
  Object.assign(incoming, docs(incoming));
  for (const name of ['SCHEMA.md', 'datapackage.json']) existing[name] = await optionalRead(name, readFile);
  const changed = Object.keys(incoming).filter(name => existing[name]?.replaceAll('\r\n', '\n') !== incoming[name]);
  console.log(JSON.stringify({ asOf, files, changed,
    ledger: entry && entryName(entry), disclosuresChanged: entry?.changes.length ?? 0, write: !!opts.write }));
  if (opts.write) {
    if (entry) await mkdir(new URL('ledger/', root), { recursive: true });
    for (const name of changed) await writeFile(new URL(name, root), incoming[name]);
    if (entry) await writeFile(new URL(entryName(entry), root), JSON.stringify(entry, null, 2) + '\n', { flag: 'wx' });
  }
}
