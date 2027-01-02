// Validates all JSON and CSV datasets in data/ for schema integrity, non-empty records, and HTTPS filing links.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const readJson = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'));

const manifest = await readJson('data/manifest.json');
assert.equal(manifest.schemaVersion, 1);
assert.ok(manifest.datasets.length >= 10, 'expected at least 10 datasets');

const checks = [
  ['data/sp500/ceo-changes.json', 'data/sp500/ceo-changes.csv', 50],
  ['data/sp500/cfo-changes.json', 'data/sp500/cfo-changes.csv', 50],
  ['data/changes.json', 'data/changes.csv', 1000],
  ['data/sp500/ceo-tenure.json', 'data/sp500/ceo-tenure.csv', 480],
  ['data/sp500/say-on-pay.json', 'data/sp500/say-on-pay.csv', 400],
  ['data/sp500/director-votes.json', 'data/sp500/director-votes.csv', 4000],
  ['data/sp500/ceo-pay.json', 'data/sp500/ceo-pay.csv', 400],
  ['data/interlocks.json', 'data/interlocks.csv', 500],
  ['data/committee-chairs.json', 'data/committee-chairs.csv', 300],
];

for (const [jsonPath, csvPath, minRows] of checks) {
  const j = await readJson(jsonPath);
  assert.equal(j.schemaVersion, 1, jsonPath);
  assert.ok(Array.isArray(j.records) && j.records.length >= minRows, `${jsonPath}: expected >= ${minRows} rows, got ${j.records?.length}`);
  const csvText = await readFile(new URL(csvPath, root), 'utf8');
  assert.ok(csvText.startsWith('\ufeff'), `${csvPath}: missing UTF-8 BOM`);
  const lines = csvText.trimEnd().split(/\r?\n/);
  assert.equal(lines.length, j.records.length + 1, `${csvPath}: CSV row count mismatch`);
  for (const r of j.records) {
    if (r.filing) assert.match(r.filing, /^https:\/\//, `${jsonPath}: non-HTTPS filing URL`);
  }
  console.log(`OK  ${jsonPath} (${j.records.length} records) + ${csvPath}`);
}

for (const jsonPath of ['data/companies.json', 'data/persons.json', 'data/role-stints.json', 'data/roster-events.json', 'data/people-index.json', 'data/daily-brief.json']) {
  const j = await readJson(jsonPath);
  assert.equal(j.schemaVersion, 1, jsonPath);
  assert.ok(Array.isArray(j.records) && j.records.length > 0, jsonPath);
  console.log(`OK  ${jsonPath} (${j.records.length} records)`);
}
const atom = await readFile(new URL('feeds/daily.atom', root), 'utf8');
assert.match(atom, /^<\?xml version="1\.0" encoding="utf-8"\?>/);
assert.match(atom, /<entry>/);
console.log('OK  feeds/daily.atom');
console.log('All ExecScout Open Data checks passed.');
