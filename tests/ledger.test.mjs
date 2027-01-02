import assert from 'node:assert/strict';
import test from 'node:test';
import { entryName, nextEntry, snapshot, tracked, verifyEntry } from '../scripts/ledger.mjs';

const day = '2026-12-29';
const filing = 'https://example.org/filing';
const move = { id: 'a:move', effective: null, sources: [{ url: filing }] };
const vote = { companyId: 'a', meeting: day, director: 'Director A', support: 74, filing };
const seats = [{ path: '/a/board#director' }, { path: '/b/board#director' }];
const inputs = {
  changes: [{ id: 'a:person:CFO:appointment:2026-12-29', person: 'Person', effective: day, filing }],
  'role-stints': [{ id: 'a:role', checkedThrough: day, rawTitle: 'CFO' }],
  'roster-events': [move],
  interlocks: [{ id: 'director', seats }],
  'committee-chairs': [{ companyId: 'b', roleKey: 'audit', personId: 'chair', tenureYears: 1 }],
  'sp500/ceo-changes': [{ companyId: 'a', announced: day, oldCeo: null, newCeo: 'CEO A', filing }],
  'sp500/ceo-pay': [{ companyId: 'a', fiscalYearEnd: '2025-12-31', ceo: 'CEO A', total: 100, filing }],
  'sp500/say-on-pay': [{ companyId: 'a', meeting: day, support: 45, filing }],
  'sp500/director-votes': [vote],
  'governance-radar': [{ id: 'signal', sources: [{ url: filing }], headline: 'Support below 80%' }],
};
const first = snapshot(inputs);
const baseline = nextEntry(day, first);

test('the baseline records counts and the following day records zero changes when only metadata changes', () => {
  assert.deepEqual(Object.keys(baseline.counts), tracked);
  assert.equal(baseline.parent, null);
  assert.deepEqual(baseline.changes, []);
  const update = structuredClone(inputs);
  update['role-stints'][0].checkedThrough = '2026-12-30';
  update['committee-chairs'][0].tenureYears++;
  update.interlocks[0].seats.reverse();
  const next = snapshot(update);
  assert.equal(nextEntry(day, next, baseline, first), null);
  const tomorrow = nextEntry('2026-12-30', next, baseline, first);
  assert.equal(entryName(tomorrow), 'ledger/2026-12-30.001.json');
  assert.deepEqual(tomorrow.changes, []);
  verifyEntry(tomorrow, baseline);
});

test('same-day corrections and reversals append dated before/after values with evidence', () => {
  const changed = snapshot({ ...inputs, 'sp500/director-votes': [{ ...vote, support: 79 }] });
  const correction = nextEntry(day, changed, baseline, first);
  assert.equal(entryName(correction), 'ledger/2026-12-29.002.json');
  assert.deepEqual(correction.changes, [{ dataset: 'sp500/director-votes',
    key: ['a', day, 'Director A'], before: vote, after: { ...vote, support: 79 } }]);
  const reversal = nextEntry(day, first, correction, changed);
  assert.equal(reversal.revision, 3);
  assert.equal(reversal.parent, correction.digest);
  assert.equal(reversal.changes[0].before.support, 79);
  assert.equal(nextEntry(day, first, reversal, first), null);
  verifyEntry(reversal, correction);
});

test('archive includes seat paths, filing links and removals without inferring an exit', () => {
  const updated = structuredClone(inputs);
  updated.interlocks[0].seats.push({ path: '/c/board#director' });
  updated['roster-events'][0].effective = '2027-01-01';
  updated['sp500/ceo-pay'][0].total = 110;
  updated['governance-radar'] = [];
  const changes = nextEntry(day, snapshot(updated), baseline, first).changes;
  assert.equal(changes.length, 4);
  assert.equal(changes.find(c => c.dataset === 'interlocks').after.seats[2].path, 'https://execscout.org/c/board#director');
  assert.equal(changes.find(c => c.dataset === 'roster-events').after.sources[0].url, filing);
  assert.equal(changes.find(c => c.dataset === 'sp500/ceo-pay').before.total, 100);
  assert.equal(changes.find(c => c.dataset === 'governance-radar').after, null);
});

test('a new field and a new dataset are no corrections, and a correction beside them still is', () => {
  const older = Object.keys(inputs).filter(id => id !== 'changes');
  const start = nextEntry(day, snapshot(inputs, older)), before = snapshot(inputs, Object.keys(start.counts));
  const update = structuredClone(inputs);
  update['sp500/director-votes'][0].directorId = 'director-a';
  update['sp500/say-on-pay'][0].ceoPayName = null;
  const grown = nextEntry('2026-12-30', snapshot(update), start, before);
  assert.deepEqual([grown.changes, grown.fields], [[], { 'sp500/director-votes': ['directorId'], 'sp500/say-on-pay': ['ceoPayName'] }]);
  assert.ok(!('changes' in start.counts) && grown.counts.changes === 1);
  verifyEntry(grown, start);
  update['sp500/say-on-pay'][0].support = 46;
  const [change, ...others] = nextEntry('2026-12-30', snapshot(update), start, before).changes;
  assert.deepEqual([change.before.support, change.after.support, change.after.ceoPayName, others.length], [45, 46, null, 0]);
  // Only one of two rows has it: that says something about the company.
  const two = structuredClone(inputs);
  two['roster-events'].push({ ...move, id: 'b:move' });
  const both = snapshot(two);
  two['roster-events'][1].withdrawn = true;
  assert.deepEqual(nextEntry('2026-12-30', snapshot(two), nextEntry(day, both), both).changes.map(c => c.key), [['b:move']]);
});

test('the first row of a list that was empty is news, unlike a list counted for the first time', () => {
  const empty = snapshot({ ...inputs, 'governance-radar': [] });
  const { counts, changes } = nextEntry('2026-12-30', first, nextEntry(day, empty), empty);
  assert.deepEqual([counts['governance-radar'], changes.map(c => [c.dataset, c.before])], [1, [['governance-radar', null]]]);
});

test('fail closed on stale, incomplete, ambiguous or edited input', () => {
  assert.throws(() => nextEntry('2026-12-28', first, baseline, first), /older edition/);
  assert.throws(() => snapshot({ ...inputs, 'sp500/ceo-pay': undefined }), /Missing records/);
  assert.throws(() => snapshot({ ...inputs, 'roster-events': [move, move] }), /Duplicate/);
  const changed = snapshot({ ...inputs, 'roster-events': [] });
  assert.throws(() => nextEntry(day, first, baseline, changed), /differs/);
  assert.throws(() => verifyEntry({ ...baseline, changes: ['edited'] }, null), /modified/);
  assert.throws(() => verifyEntry(nextEntry(day, changed, baseline, first), null), /Broken ledger/);
});
