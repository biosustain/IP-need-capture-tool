#!/usr/bin/env node
// Checks the ordering of the start page's "In progress" list.
// Usage: node scripts/test-sort.mjs   (no dependencies; Node 18+)

import assert from 'node:assert/strict';
import { SORTS, sortRows, normalizeSort, describeSort, sortByKey } from '../js/sort.js';

let pass = 0;
const t = (name, fn) => { try { fn(); pass++; console.log(`  ok  ${name}`); } catch (e) { console.error(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; } };

const row = (id, o = {}) => ({
  id, label: id, needId: '', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', done: 0, total: 20, ...o,
});
const ids = (rows, sort) => sortRows(rows, sort).map((r) => r.id).join(',');

console.log('dates');
const byDate = [
  row('old', { updatedAt: '2026-02-01T00:00:00.000Z', createdAt: '2026-05-01T00:00:00.000Z' }),
  row('new', { updatedAt: '2026-04-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z' }),
  row('mid', { updatedAt: '2026-03-01T00:00:00.000Z', createdAt: '2026-03-01T00:00:00.000Z' }),
];
t('last saved, newest first by default', () => assert.equal(ids(byDate, { key: 'saved' }), 'new,mid,old'));
t('last saved, oldest first', () => assert.equal(ids(byDate, { key: 'saved', dir: 'asc' }), 'old,mid,new'));
t('date started is its own order, not last saved', () => assert.equal(ids(byDate, { key: 'created' }), 'old,mid,new'));

console.log('need numbering');
const byNeed = [
  row('ten', { needId: 'NEED-10' }),
  row('two', { needId: 'NEED-2' }),
  row('one', { needId: 'NEED-1' }),
];
t('NEED-2 comes before NEED-10, not after', () => assert.equal(ids(byNeed, { key: 'need' }), 'one,two,ten'));
t('and reverses cleanly', () => assert.equal(ids(byNeed, { key: 'need', dir: 'desc' }), 'ten,two,one'));
t('case does not split the numbering', () => {
  const mixed = [row('b', { needId: 'need-0002' }), row('a', { needId: 'NEED-0001' })];
  assert.equal(ids(mixed, { key: 'need' }), 'a,b');
});
t('a capture with no need ID sorts last, ascending', () => {
  const rows = [row('blank'), ...byNeed];
  assert.equal(ids(rows, { key: 'need' }), 'one,two,ten,blank');
});
t('... and still last descending, not first', () => {
  const rows = [row('blank'), ...byNeed];
  assert.equal(ids(rows, { key: 'need', dir: 'desc' }), 'ten,two,one,blank');
});

console.log('name');
const byName = [row('c', { label: 'Zebra' }), row('a', { label: 'apple' }), row('b', { label: 'Banana' })];
t('A to Z ignores case', () => assert.equal(ids(byName, { key: 'name' }), 'a,b,c'));
t('Z to A', () => assert.equal(ids(byName, { key: 'name', dir: 'desc' }), 'c,b,a'));
t('an unnamed capture sorts last either way', () => {
  const rows = [row('blank', { label: '' }), ...byName];
  assert.equal(ids(rows, { key: 'name' }), 'a,b,c,blank');
  assert.equal(ids(rows, { key: 'name', dir: 'desc' }), 'c,b,a,blank');
});

console.log('progress');
const byProgress = [
  row('half', { done: 10, total: 20 }),
  row('none', { done: 0, total: 20 }),
  row('full', { done: 20, total: 20 }),
];
t('least answered first', () => assert.equal(ids(byProgress, { key: 'progress' }), 'none,half,full'));
t('most answered first', () => assert.equal(ids(byProgress, { key: 'progress', dir: 'desc' }), 'full,half,none'));
t('it is a share, not a count', () => {
  const rows = [row('big', { done: 10, total: 100 }), row('small', { done: 5, total: 10 })];
  assert.equal(ids(rows, { key: 'progress' }), 'big,small');
});
t('an untouched capture is 0%, not blank-last', () => {
  const rows = [row('zero', { done: 0, total: 0 }), row('some', { done: 1, total: 10 })];
  assert.equal(ids(rows, { key: 'progress' }), 'zero,some');
});

console.log('stability');
t('ties fall back to newest saved, then name', () => {
  const rows = [
    row('a', { needId: 'NEED-1', updatedAt: '2026-01-01T00:00:00.000Z', label: 'A' }),
    row('b', { needId: 'NEED-1', updatedAt: '2026-06-01T00:00:00.000Z', label: 'B' }),
  ];
  assert.equal(ids(rows, { key: 'need' }), 'b,a');
});
t('sorting does not mutate the list it was given', () => {
  const rows = [row('b', { label: 'B' }), row('a', { label: 'A' })];
  sortRows(rows, { key: 'name' });
  assert.equal(rows.map((r) => r.id).join(','), 'b,a');
});
t('an empty list is fine', () => assert.deepEqual(sortRows([], { key: 'need' }), []));

console.log('the stored choice');
t('a known key and direction survive', () => assert.deepEqual(normalizeSort({ key: 'need', dir: 'desc' }), { key: 'need', dir: 'desc' }));
t('an unknown key falls back to last saved', () => assert.deepEqual(normalizeSort({ key: 'nonsense', dir: 'asc' }), { key: 'saved', dir: 'asc' }));
t('a junk direction falls back to the key default', () => assert.deepEqual(normalizeSort({ key: 'need', dir: 'sideways' }), { key: 'need', dir: 'asc' }));
t('nothing stored yet is the default', () => assert.deepEqual(normalizeSort(null), { key: 'saved', dir: 'desc' }));
t('a corrupt value does not throw', () => assert.deepEqual(normalizeSort('not an object'), { key: 'saved', dir: 'desc' }));

console.log('labels');
t('every sort names both its directions', () => {
  for (const s of SORTS) {
    assert.ok(s.label, `${s.key} has a label`);
    assert.ok(s.dirs.asc && s.dirs.desc, `${s.key} names both directions`);
  }
});
t('the control can describe the current choice', () => {
  assert.equal(describeSort({ key: 'saved', dir: 'desc' }), 'Newest first');
  assert.equal(describeSort({ key: 'progress', dir: 'asc' }), 'Least answered first');
});
t('an unknown key still describes something', () => assert.equal(describeSort({ key: 'gone' }), 'Newest first'));
t('sortByKey falls back rather than returning nothing', () => assert.equal(sortByKey('gone').key, 'saved'));

console.log(`\n${pass} passed${process.exitCode ? ', FAILURES above' : ''}`);
