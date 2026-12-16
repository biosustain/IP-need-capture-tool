#!/usr/bin/env node
// Checks versions of one capture: fingerprints, the export stamp, and merging an edit back.
// Usage: node scripts/test-versions.mjs   (no dependencies; Node 18+)

import assert from 'node:assert/strict';
import * as V from '../js/versions.js';

let pass = 0;
const t = (name, fn) => { try { fn(); pass++; console.log(`  ok  ${name}`); } catch (e) { console.error(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; } };

const need = (o = {}) => ({ need: { need_id: 'NEED-0007', need_description: 'Find runs.', C5: '', C6: '', C7: 'Before Q2 2027.', C11: 'Not the analysis.', C0: { a: true, b: false }, ...o } });
const doc = (needs, project = {}) => ({ capture_details: { project_id: 'P2.3', ...project }, needs });
const key = (p) => JSON.stringify(p);

console.log('fingerprints');
t('blank answers and key order do not change it', () => {
  const a = { s: { x: 'one', y: '', z: [] }, needs: [{ n: { c: { a: false } } }] };
  const b = { needs: [{}], s: { x: 'one' } };
  assert.equal(V.fingerprint(a), V.fingerprint(b));
});
t('an answer does', () => assert.notEqual(V.fingerprint({ s: { x: 'one' } }), V.fingerprint({ s: { x: 'two' } })));
t('trailing spaces do not', () => assert.equal(V.fingerprint({ s: { x: 'one ' } }), V.fingerprint({ s: { x: 'one' } })));

console.log('changed questions');
t('a question per need is its own path', () => {
  const p = V.changedPaths(doc([need()]), doc([need({ C5: 'A check.' })]));
  assert.deepEqual(p, [['needs', 0, 'need', 'C5']]);
});
t('a checklist is one answer', () => {
  const p = V.changedPaths(doc([need()]), doc([need({ C0: { a: true, b: true } })]));
  assert.deepEqual(p, [['needs', 0, 'need', 'C0']]);
});
t('project questions come before need questions', () => {
  const p = V.changedPaths(doc([need()]), doc([need({ C5: 'x' })], { project_id: 'P9' }));
  assert.equal(p[0][0], 'capture_details');
});

console.log('three-way merge');
const base = doc([need()]);
const mine = doc([need({ C7: 'Before the March pilot.', C11: 'Not the analysis, not LIMS.' })]);
const theirs = doc([need({ C7: 'Before Q2; pilot in April.', C5: 'S-0412 lists every run.', C6: 'Maria Keller' })]);
const rows = V.merge3(base, mine, theirs);
const status = Object.fromEntries(rows.map((r) => [r.path[3], r.status]));
t('changed only in theirs is taken', () => { assert.equal(status.C5, 'theirs'); assert.equal(status.C6, 'theirs'); });
t('changed only in mine is kept', () => assert.equal(status.C11, 'mine'));
t('changed on both sides is a conflict', () => assert.equal(status.C7, 'conflict'));
t('untouched questions are not listed', () => assert.equal(rows.length, 4));
t('the same change on both sides needs no decision', () => {
  const r = V.merge3(base, doc([need({ C5: 'Same.' })]), doc([need({ C5: 'Same.' })]));
  assert.deepEqual(r.map((x) => x.status), ['both']);
});
t('without a base every difference is a conflict', () => {
  const r = V.merge3(null, mine, theirs);
  assert.ok(r.length && r.every((x) => x.status === 'conflict'));
});

console.log('applying a merge');
t('undecided conflicts keep yours', () => {
  const out = V.applyMerge(mine, rows);
  assert.equal(out.needs[0].need.C7, 'Before the March pilot.');
  assert.equal(out.needs[0].need.C5, 'S-0412 lists every run.');
  assert.equal(out.needs[0].need.C11, 'Not the analysis, not LIMS.');
});
t('theirs, or a written answer, when chosen', () => {
  const k = key(['needs', 0, 'need', 'C7']);
  assert.equal(V.applyMerge(mine, rows, { [k]: 'theirs' }).needs[0].need.C7, 'Before Q2; pilot in April.');
  assert.equal(V.applyMerge(mine, rows, { [k]: { value: 'Both.' } }).needs[0].need.C7, 'Both.');
});
t('mine is not changed in place', () => {
  V.applyMerge(mine, rows, {});
  assert.equal(mine.needs[0].need.C5, '');
});
t('a need they added comes in', () => {
  const t2 = doc([need(), need({ need_id: 'NEED-0008' })]);
  const out = V.applyMerge(base, V.merge3(base, base, t2));
  assert.equal(out.needs.length, 2);
  assert.equal(out.needs[1].need.need_id, 'NEED-0008');
});
t('an answer they cleared is cleared', () => {
  const out = V.applyMerge(base, V.merge3(base, base, doc([need({ C11: '' })])));
  assert.equal(out.needs[0].need.C11, '');
});

console.log('the stamp');
const versions = [
  { rev: 1, hash: V.fingerprint(doc([need({ C7: '' })])), by: 'Ding', at: '2026-12-02T10:00:00Z', note: 'Start', answers: doc([need({ C7: '' })]) },
  { rev: 2, hash: V.fingerprint(base), parent: null, by: 'Ding', at: '2026-12-09T10:00:00Z', note: 'Sent', answers: base },
];
versions[1].parent = versions[0].hash;
const sent = { meta: { revision: V.revisionStamp('cap-1', versions[1]), history: V.historyStamp(versions.slice(0, 1), versions[1].hash) }, answers: base };
t('a file says which version it is and what came before', () => {
  assert.equal(sent.meta.revision.lineage, 'cap-1');
  assert.equal(sent.meta.revision.rev, 2);
  assert.equal(sent.meta.revision.parent, versions[0].hash);
  assert.deepEqual(sent.meta.history.map((x) => x.rev), [1]);
  assert.equal(sent.meta.history[0].answers, undefined);
});
t('an untouched file reads as that version', () => {
  const st = V.readStamp(sent);
  assert.equal(st.editedOutside, false);
  assert.equal(st.hash, versions[1].hash);
});
t('an edited file made in the app finds its base through its parent', () => {
  const back = { meta: { revision: { lineage: 'cap-1', rev: 3, hash: V.fingerprint(theirs), parent: versions[1].hash, by: 'Maria' } }, answers: theirs };
  assert.equal(V.findBase(V.readStamp(back), versions).rev, 2);
});
t('a file edited in a text editor is an edit of the version it is stamped with', () => {
  const hand = { meta: { ...sent.meta }, answers: theirs };
  const st = V.readStamp(hand);
  assert.equal(st.editedOutside, true);
  assert.equal(st.by, '');
  assert.equal(V.findBase(st, versions).rev, 2);
});
t('a version you already have is its own base, so nothing in it is new', () => {
  const st = V.readStamp(sent);
  assert.equal(V.findBase(st, versions).rev, 2);
  const r = V.merge3(V.findBase(st, versions).answers, mine, sent.answers);
  assert.ok(r.every((x) => x.status === 'mine'));
});
t('a file without a stamp has no lineage and no base', () => {
  const st = V.readStamp({ meta: {}, answers: base });
  assert.equal(st.lineage, null);
  assert.equal(V.findBase(st, versions), null);
});
t('a base whose answers are not here is passed over for an older one', () => {
  const thin = [{ ...versions[0] }, { ...versions[1], answers: null }];
  const back = { meta: { revision: { lineage: 'cap-1', rev: 3, hash: 'x', parent: versions[1].hash }, history: sent.meta.history }, answers: theirs };
  assert.equal(V.findBase(V.readStamp(back), thin).rev, 1);
});

console.log('copies of one need');
const keysOf = (x) => x.keys;
t('items sharing a key are one group, in the order they came', () => {
  const g = V.groupCopies([{ id: 'a', keys: ['N:7'] }, { id: 'b', keys: ['N:8'] }, { id: 'c', keys: ['N:7'] }], keysOf);
  assert.deepEqual(g.map((x) => x.map((y) => y.id).join('')), ['ac', 'b']);
});
t('a shared key joins groups transitively', () => {
  const g = V.groupCopies([{ id: 'a', keys: ['L:1'] }, { id: 'b', keys: ['N:7'] }, { id: 'c', keys: ['L:1', 'N:7'] }], keysOf);
  assert.equal(g.length, 1);
});
t('an item with no keys stays on its own', () => {
  const g = V.groupCopies([{ id: 'a', keys: [null] }, { id: 'b', keys: [] }], keysOf);
  assert.equal(g.length, 2);
});

console.log('word differences');
t('marks what was taken out and put in', () => {
  const d = V.wordDiff('Before Q2 2027.', 'Before the April pilot.');
  assert.equal(d.filter((r) => r.op !== '+').map((r) => r.text).join(''), 'Before Q2 2027.');
  assert.equal(d.filter((r) => r.op !== '-').map((r) => r.text).join(''), 'Before the April pilot.');
  assert.equal(d[0].op, '=');
});
t('from nothing is all added', () => assert.deepEqual(V.wordDiff('', 'New'), [{ op: '+', text: 'New' }]));

console.log(`\n${pass} passed${process.exitCode ? ', some FAILED' : ''}`);
