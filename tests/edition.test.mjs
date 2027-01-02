import assert from 'node:assert/strict';
import test from 'node:test';
import { dataPackage, schemaMd } from '../scripts/docs.mjs';
import { filesOf, lost, rows, validate, votedYears } from '../scripts/edition.mjs';
import { nextEntry, tracked } from '../scripts/ledger.mjs';

const filing = 'https://example.org/filing', PAY = 'sp500/say-on-pay', BOARD = 'sp500/director-votes';
const cell = value => value == null ? '' : /[",\n]/.test(value) ? `"${String(value).replaceAll('"', '""')}"` : String(value);
const vote = (companyId, meeting, more) => ({ companyId, meeting, director: `Director of ${companyId}`, support: 90, filing, ...more });

/**
 * A whole edition of two companies. `years` has the votes by year; the newest is on show and a company without one is named. `change` gets
 * the JSON files before the CSV files and the manifest are written from them, and `spoil` the finished texts.
 */
function edition(asOf, years, { change = () => {}, spoil = () => {} } = {}) {
  const row = { id: 'one', companyId: 'a', roleKey: 'audit', personId: 'chair', announced: '2026-12-29', oldCeo: 'Old', fiscalYearEnd: '2025-12-31', ceo: 'Chief', filing, sources: [{ url: filing }], seats: [] };
  const all = Object.keys(years).map(Number).sort((a, b) => b - a), json = {};
  for (const id of ['persons', 'people-index', 'sectors', 'screener', 'sp500/governance-almanac', 'sp500/ceo-tenure', 'sp500/cfo-changes', ...tracked]) json[id] = { records: [{ ...row }] };
  json.companies = { records: [{ id: 'a' }, { id: 'b' }] };
  json['daily-brief'] = { asOf, upcoming: [], items: [{ sourceUrl: filing }], records: [{ sourceUrl: filing }] };
  json['daily-edition'] = { asOf, records: [{ sourceUrl: filing }] };
  json['governance-radar'].asOf = asOf;
  for (const id of [PAY, BOARD]) {
    for (const year of all) json[`${id}-${year}`] = { year, membership: '2026-11-27', companies: 2, years: all, ...(year < all[0] && { closed: true }), without: ['a', 'b'].filter(co => !years[year].some(v => v.companyId === co)), records: structuredClone(years[year]) };
    json[id] = json[`${id}-${all[0]}`];
  }
  for (const [id, file] of Object.entries(json)) Object.assign(file, { schemaVersion: 1, dataset: id.replace('/', '-').replace(/-\d{4}$/, '') });
  change(json);
  const files = {}, columns = id => id.startsWith(PAY) || id.startsWith(BOARD) ? ['companyId', 'meeting', 'director', 'support', 'filing', 'note'] : ['id', 'companyId', 'filing'];
  const entry = (id, yearly) => ({ count: json[id].records.length, path: `/api/v1/${id}.json`, csv: `/api/v1/${id}.csv`, ...yearly });
  files['data/manifest.json'] = JSON.stringify({ schemaVersion: 1, issuerCount: 2, datasets: Object.keys(json).filter(id => !/-\d{4}$/.test(id)).map(id => ({ id: id.replace('/', '-'), ...entry(id),
    ...([PAY, BOARD].includes(id) && { years: all.map(year => entry(`${id}-${year}`, { year })), coverage: { companies: 2, of: 2, membership: '2026-11-27' } }) })) });
  files['data/columns.json'] = JSON.stringify({ types: { string: 'Text.' }, files: Object.keys(json).filter(id => !/-\d{4}$/.test(id)).map(id => ({ id: id.replace('/', '-'), csv: `/api/v1/${id}.csv`, json: `/api/v1/${id}.json`, ...([PAY, BOARD].includes(id) && { yearly: `/api/v1/${id}-{year}.csv` }), title: id, row: 'One.', key: ['companyId'], columns: columns(id).map(name => ({ name, type: 'string', text: 'Text.' })) })) });
  for (const [name, path] of Object.entries(filesOf(all))) {
    const id = name.replace(/^data\/|\.\w+$/g, '');
    files[name] ??= name.endsWith('.csv') ? '\ufeff' + [columns(id), ...json[id].records.map(r => columns(id).map(c => cell(r[c])))].map(line => line.join() + '\n').join('')
      : name.endsWith('.json') ? JSON.stringify(json[id]) : name.endsWith('.atom') ? `<feed><entry><updated>${asOf}T12:00:00Z</updated></entry></feed>` : name.endsWith('.svg') ? `<svg >${asOf}</svg>` : 'Text';
  }
  spoil(files);
  return files;
}
const of2026 = [vote('a', '2026-05-01'), vote('b', '2026-06-01', { note: 'Counted twice,\nthe second time "by hand"' })];
const december = validate(edition('2026-12-29', { 2026: of2026 }));

test('a year that has just begun is an edition, and so is one nobody has voted in yet', () => {
  for (const votes of [[vote('a', '2027-01-20')], []]) {
    const files = edition('2027-01-29', { 2026: of2026, 2027: votes }), now = validate(files);
    assert.deepEqual([votedYears(files), now.json[PAY].year, now.json[PAY].records.length], [[2027, 2026], 2027, votes.length]);
    assert.deepEqual(lost(december.json, now.json), []);
    // The history follows every year: the list moving on removes nothing from it.
    const entry = nextEntry('2027-01-29', now.current, nextEntry('2026-12-29', december.current), december.current);
    assert.deepEqual([entry.counts[PAY], entry.changes.map(c => [c.dataset, c.key[1], c.before])], [2 + votes.length, votes.flatMap(v => [[BOARD, v.meeting, null], [PAY, v.meeting, null]])]);
  }
});

test('an edition cut short or mixed up is refused, also where it looks like an empty year', () => {
  const both = { 2026: of2026, 2027: [vote('a', '2027-01-20')] }, yearly = `${PAY}-2026`;
  for (const [name, error, years, how] of [
    ['an empty year that names no company', /without a row or a reason/, { 2026: of2026, 2027: [] }, { change: j => { j[PAY].without = []; } }],
    ['an empty list of changes, which can’t say why', /ceo-changes/, both, { change: j => { j['sp500/ceo-changes'].records = []; } }],
    ['a list with one company short', /without a row or a reason/, both, { change: j => { j[yearly].records.pop(); } }],
    ['fewer records than the manifest counts', /say-on-pay-2026\.json/, both, { spoil: f => { f[`data/${yearly}.json`] = JSON.stringify({ ...JSON.parse(f[`data/${yearly}.json`]), records: [] }); } }],
    ['a CSV file cut at a line', /CSV row count/, both, { spoil: f => { f[`data/${yearly}.csv`] = f[`data/${yearly}.csv`].split('\n').slice(0, 2).join('\n') + '\n'; } }],
    ['a CSV file from before a correction', /support of row 1 differs/, both, { spoil: f => { f[`data/${yearly}.csv`] = f[`data/${yearly}.csv`].replace(',90,', ',45,'); } }],
    ['an error page', /say-on-pay-2026/, both, { spoil: f => { f[`data/${yearly}.csv`] = '<!doctype html><title>Not found</title>'; } }],
    ['a vote listed twice', /Duplicate disclosure/, { 2026: [...of2026, of2026[0]] }, {}],
    ['one meeting in two years', /Duplicate disclosure/, { 2026: of2026, 2027: [of2026[0]] }, {}],
    ['the votes of another year', /another year/, both, { change: j => { j[yearly].year = 2025; } }],
    ['another index', /another index/, both, { change: j => { j[PAY].membership = '2027-01-08'; } }],
    ['another schema', /say-on-pay-2026/, both, { change: j => { j[yearly].schemaVersion = 2; } }],
    ['another dataset', /say-on-pay-2026/, both, { change: j => { j[yearly].dataset = 'sp500-ceo-pay'; } }],
    ['a list that isn’t the one of its year', /differs from the file of its year/, both, { change: j => { j[PAY] = { ...j[PAY], records: [vote('a', '2027-01-21')] }; } }],
    ['two lists of different years', /other years/, both, { change: j => { j[BOARD] = { ...j[BOARD], years: [2027] }; } }],
    ['a year nobody can have voted in', /Years of the votes/, both, { change: j => { j[PAY].years = [2027, '../x']; } }],
    ['columns in another order', /Columns of/, both, { spoil: f => { f['data/columns.json'] = f['data/columns.json'].replace('"name":"meeting"', '"name":"day"'); } }],
  ]) assert.throws(() => validate(edition('2027-01-29', years, how)), error, name);
});

test('a year stays once it is published, and with it every row', () => {
  const missing = validate(edition('2027-05-20', { 2027: [vote('a', '2027-01-20')] })).json;
  assert.deepEqual(lost(december.json, missing), [`${PAY}-2026: missing, 2 before`, `${BOARD}-2026: missing, 2 before`]);
  // One row in twenty is less than a tenth. In the year on show that can be a correction, in a year that is over somebody has to say so.
  const many = Array.from({ length: 20 }, (_, i) => vote(`c${i}`, '2026-05-01')), cut = many.slice(1), named = { change: j => { for (const id of [PAY, BOARD]) j[`${id}-2026`].companies = 19; } };
  const before = validate(edition('2027-05-01', { 2026: many })).json, open = validate(edition('2027-05-02', { 2026: cut }, { change: j => { for (const id of [PAY, BOARD]) j[id].companies = 2; } })).json;
  assert.deepEqual(lost(before, open), []);
  const closed = validate(edition('2027-05-20', { 2026: cut, 2027: [vote('a', '2027-01-20')] }, named)).json;
  assert.deepEqual(lost(before, closed), [`${PAY}-2026: 19 records, 20 before`, `${BOARD}-2026: 19 records, 20 before`]);
});

test('a cell can hold a comma, a quote and a line break, and its row still counts once', () => {
  assert.deepEqual(rows('\ufeffa,b\r\n1,"x, ""y""\r\nz"\r\n,\r\n'), [['a', 'b'], ['1', 'x, "y"\r\nz'], ['', '']]);
  assert.equal(rows(edition('2026-12-29', { 2026: of2026 })[`data/${PAY}.csv`]).length, 3);
});

test('the field reference and the data package name the file of each year', () => {
  const files = edition('2027-01-29', { 2026: of2026, 2027: [] }), columns = JSON.parse(files['data/columns.json']);
  assert.ok(schemaMd(columns, files).includes('One. `yearly`: [2027](data/sp500/say-on-pay-2027.csv), [2026](data/sp500/say-on-pay-2026.csv). Key:'));
  const { resources } = JSON.parse(dataPackage(columns, files, { asOf: '2027-01-29', companies: 2, covered: 2 })), names = resources.map(r => r.name);
  assert.deepEqual(resources.filter(r => r.name.startsWith('sp500-say-on-pay')).map(r => [r.name, r.path, r.title]), [['sp500-say-on-pay', 'data/sp500/say-on-pay.csv', PAY], ['sp500-say-on-pay-2027', 'data/sp500/say-on-pay-2027.csv', `${PAY}, 2027`], ['sp500-say-on-pay-2026', 'data/sp500/say-on-pay-2026.csv', `${PAY}, 2026`]]);
  assert.equal(new Set(names).size, names.length);
});
