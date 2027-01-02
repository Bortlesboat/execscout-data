// Validates all JSON and CSV datasets in data/ for schema integrity, non-empty records, and HTTPS filing links.
// Whether an edition lost rows is for the sync, which has the edition before to compare with.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { rows, votedYears } from './edition.mjs';

const root = new URL('../', import.meta.url);
const text = p => readFile(new URL(p, root), 'utf8');
const readJson = async p => JSON.parse(await text(p));

const manifest = await readJson('data/manifest.json');
assert.equal(manifest.schemaVersion, 1);
assert.ok(manifest.datasets.length >= 10, 'expected at least 10 datasets');

const pay = 'data/sp500/say-on-pay.json', years = votedYears({ [pay]: await text(pay) });
const checks = ['sp500/ceo-changes', 'sp500/cfo-changes', 'changes', 'sp500/ceo-tenure', 'sp500/say-on-pay', 'sp500/director-votes', 'sp500/ceo-pay',
  'interlocks', 'committee-chairs', ...years.flatMap(year => [`sp500/say-on-pay-${year}`, `sp500/director-votes-${year}`])];

for (const id of checks) {
  const jsonPath = `data/${id}.json`, csvPath = `data/${id}.csv`;
  const j = await readJson(jsonPath);
  assert.equal(j.schemaVersion, 1, jsonPath);
  // A list can be empty when it names every company as having no row yet, as the votes of a new year do.
  assert.ok(Array.isArray(j.records) && (j.records.length > 0 || j.companies > 0 && j.without?.length === j.companies), `${jsonPath}: no records`);
  const csvText = await text(csvPath);
  assert.ok(csvText.startsWith('\ufeff'), `${csvPath}: missing UTF-8 BOM`);
  assert.equal(rows(csvText).length, j.records.length + 1, `${csvPath}: CSV row count mismatch`);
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
const atom = await text('feeds/daily.atom');
assert.match(atom, /^<\?xml version="1\.0" encoding="utf-8"\?>/);
assert.match(atom, /<entry>/);
console.log('OK  feeds/daily.atom');
console.log('All ExecScout Open Data checks passed.');
