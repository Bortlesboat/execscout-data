import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// A key identifies a disclosure, not a row position or a value that can be corrected.
const keys = {
  changes: ['id'],
  'role-stints': ['id'],
  'roster-events': ['id'],
  interlocks: ['id'],
  'committee-chairs': ['companyId', 'roleKey', 'personId'],
  'sp500/ceo-changes': ['companyId', 'announced', 'oldCeo'],
  'sp500/ceo-pay': ['companyId', 'fiscalYearEnd', 'ceo'],
  'sp500/say-on-pay': ['companyId', 'meeting'],
  'sp500/director-votes': ['companyId', 'meeting', 'director'],
  'governance-radar': ['id'],
};
export const tracked = Object.keys(keys);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function normalize(value, field) {
  if (Array.isArray(value)) {
    const items = value.map(v => normalize(v));
    // Order in a director's seat list or a list of citations carries no meaning.
    if (['seats', 'sources', 'canonicalRoles'].includes(field)) {
      items.sort((a, b) => compare(JSON.stringify(a), JSON.stringify(b)));
    }
    return items;
  }
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, normalize(value[key], key)]));
}
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

/** `datasets`: those an entry counted, to check the files behind it. A dataset added to the keys since then isn't in it. */
export function snapshot(tables, datasets = tracked) {
  const rows = new Map();
  const counts = {};
  for (const dataset of datasets) {
    const records = tables[dataset];
    assert.ok(Array.isArray(records), `Missing records for ${dataset}`);
    counts[dataset] = records.length;
    for (const record of records) {
      const key = keys[dataset].map(k => record[k]);
      // A CEO appointment need not name a predecessor.
      assert.ok(key.every((v, i) => v || keys[dataset][i] === 'oldCeo'), `Missing key in ${dataset}`);
      const id = JSON.stringify([dataset, ...key]);
      assert.ok(!rows.has(id), `Duplicate disclosure ${id}`);
      const row = { ...record };
      if (dataset === 'role-stints') delete row.checkedThrough;
      if (dataset === 'committee-chairs') delete row.tenureYears;
      if (dataset === 'interlocks') {
        // Link to each disclosed seat. The first display profile can change with sort order.
        delete row.primaryPath;
        row.seats = row.seats.map(s => ({ ...s, path: new URL(s.path, 'https://execscout.org').href }));
      }
      rows.set(id, normalize(row));
    }
  }
  const ordered = new Map([...rows].sort(([a], [b]) => compare(a, b)));
  return { rows: ordered, counts, digest: hash([...ordered]) };
}

export function verifyEntry(entry, previous) {
  const { digest, ...body } = entry;
  assert.equal(digest, hash(body), 'Ledger entry has been modified');
  assert.equal(body.parent, previous?.digest ?? null, 'Broken ledger chain');
  assert.equal(body.revision, previous?.asOf === body.asOf ? previous.revision + 1 : 1);
  if (previous) assert.ok(body.asOf >= previous.asOf, 'Ledger dates out of order');
}

export function nextEntry(asOf, current, last = null, prior = null) {
  assert.match(asOf, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(asOf).toISOString().slice(0, 10), asOf);
  if (last) {
    assert.ok(asOf >= last.asOf, 'Refusing an older edition');
    assert.equal(prior.digest, last.snapshot, 'Existing data differs from the last ledger snapshot');
    if (last.asOf === asOf && current.digest === last.snapshot) return null;
  }
  const changes = [];
  const added = {};
  if (last && current.digest !== last.snapshot) {
    const byDataset = rows => Map.groupBy(rows.entries(), ([id]) => JSON.parse(id)[0]);
    const had = byDataset(prior.rows);
    // A field that no row had and every row has now is new to the file. It is no news about a company.
    for (const [dataset, rows] of byDataset(current.rows)) {
      const before = new Set((had.get(dataset) ?? []).flatMap(([, row]) => Object.keys(row)));
      const news = Object.keys(rows[0][1]).filter(field => before.size && !before.has(field) && rows.every(([, row]) => field in row));
      if (news.length) added[dataset] = news;
    }
    const known = (dataset, row) => row && Object.fromEntries(Object.entries(row).filter(([field]) => !added[dataset]?.includes(field)));
    const ids = new Set([...prior.rows.keys(), ...current.rows.keys()]);
    for (const id of [...ids].sort()) {
      const [dataset, ...key] = JSON.parse(id);
      if (!(dataset in last.counts)) continue;   // counted for the first time: nothing to compare
      const before = prior.rows.get(id) ?? null;
      const after = current.rows.get(id) ?? null;
      if (JSON.stringify(before) !== JSON.stringify(known(dataset, after))) changes.push({ dataset, key, before, after });
    }
  }
  const body = {
    schemaVersion: 1, asOf, revision: last?.asOf === asOf ? last.revision + 1 : 1,
    parent: last?.digest ?? null, snapshot: current.digest, counts: current.counts, ...(Object.keys(added).length && { fields: added }), changes,
  };
  return { ...body, digest: hash(body) };
}

export const entryName = entry => `ledger/${entry.asOf}.${String(entry.revision).padStart(3, '0')}.json`;
