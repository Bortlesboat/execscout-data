// Validates all JSON and CSV datasets in data/ for schema integrity, non-empty records, and HTTPS filing links.
// Whether an edition lost rows is for the sync, which has the edition before to compare with.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const readJson = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'));

const manifest = await readJson('data/manifest.json');
assert.equal(manifest.schemaVersion, 1);
assert.ok(manifest.datasets.length >= 10, 'expected at least 10 datasets');

const checks = [
  ['data/sp500/ceo-changes.json', 'data/sp500/ceo-changes.csv'],
  ['data/sp500/cfo-changes.json', 'data/sp500/cfo-changes.csv'],
  ['data/changes.json', 'data/changes.csv'],
  ['data/sp500/ceo-tenure.json', 'data/sp500/ceo-tenure.csv'],
  ['data/sp500/say-on-pay.json', 'data/sp500/say-on-pay.csv'],
  ['data/sp500/director-votes.json', 'data/sp500/director-votes.csv'],
  ['data/sp500/ceo-pay.json', 'data/sp500/ceo-pay.csv'],
  ['data/interlocks.json', 'data/interlocks.csv'],
  ['data/committee-chairs.json', 'data/committee-chairs.csv'],
];

for (const [jsonPath, csvPath] of checks) {
  const j = await readJson(jsonPath);
  assert.equal(j.schemaVersion, 1, jsonPath);
  assert.ok(Array.isArray(j.records) && j.records.length > 0, `${jsonPath}: no records`);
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
