#!/usr/bin/env node
// Checks the answer shapes the template language produces, and the one that is easiest
// to get wrong: a multiple choice (`[Any of: A / B / C]`), which answers into a list.
// Usage: node scripts/test-answers.mjs   (no dependencies; Node 18+)

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTemplate, interpret } from '../js/template.js';
import * as A from '../js/answers.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const long = buildTemplate(readFileSync(`${ROOT}/templates/need-capture-template.md`, 'utf8'),
  { id: 'need-capture-template', path: 'templates/need-capture-template.md' });

let pass = 0;
const t = (name, fn) => { try { fn(); pass++; console.log(`  ok  ${name}`); } catch (e) { console.error(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; } };

/** The section and slot a question key belongs to, wherever the template puts it. */
const find = (tpl, key) => {
  for (const s of tpl.sections) { const sl = s.slots.find((x) => x.key === key); if (sl) return { section: s, slot: sl }; }
  throw new Error(`no question "${key}" in ${tpl.id}`);
};

console.log('reading the prompt');
t('`Any of:` makes a multiple choice', () => {
  const spec = interpret('Any of: Interview / Agent / Self-service');
  assert.equal(spec.kind, 'multi');
  assert.deepEqual(spec.options, ['Interview', 'Agent', 'Self-service']);
});
t('without it the same list is a single choice', () => assert.equal(interpret('Interview / Agent / Self-service').kind, 'choice'));
t('prose that happens to contain a slash is still text', () => assert.equal(interpret('Any of: what you do today, and what breaks.').kind, 'text'));

console.log('the long form');
const mode = find(long, 'mode');
const c9 = find(long, 'C9');
t('mode is a multiple choice', () => assert.equal(mode.slot.kind, 'multi'));
t('C9 is free text', () => assert.equal(c9.slot.kind, 'text'));
t('an unanswered multiple choice is an empty list', () => assert.deepEqual(A.getValue({}, mode.section, mode.slot), []));
t('and counts as unanswered', () => assert.equal(A.isFilled(mode.slot, []), false));

const answers = {};
answers[mode.section.key] = { mode: ['Interview', 'Agent'] };
t('two options count as answered', () => assert.equal(A.isFilled(mode.slot, ['Interview', 'Agent']), true));
t('it reads back as text where one string is wanted', () => assert.equal(A.choiceText(['Interview', 'Agent']), 'Interview; Agent'));
t('the hand-off writes it as a lower-case list', () => {
  const doc = A.toQuestionnaireYAML(long, answers, 0);
  assert.match(doc, /mode:\n {2}- interview\n {2}- agent\n/);
});
t('an option the template does not offer is kept, not dropped', () => {
  // The form lets someone add one; nothing downstream may quietly lose it.
  const own = { [mode.section.key]: { mode: ['Interview', 'Workshop'] } };
  assert.match(A.toQuestionnaireYAML(long, own, 0), /mode:\n {2}- interview\n {2}- workshop\n/);
  assert.equal(A.choiceText(['Interview', 'Workshop']), 'Interview; Workshop');
});
t('a single value from an older file still opens', () => {
  const old = { [mode.section.key]: { mode: 'Interview' } };
  assert.equal(A.isFilled(mode.slot, 'Interview'), true);
  assert.match(A.toQuestionnaireYAML(long, old, 0), /mode:\n {2}- interview\n/);
});

console.log('conditions');
const moduleD = long.sections.find((s) => s.title.startsWith('Module D'));
t('Module D hangs off the routing answer', () => {
  assert.equal(moduleD.when.op, 'includes');
  assert.deepEqual(moduleD.when.values, ['a']);
});
t('and is not asked until that box is ticked', () => {
  const routing = find(long, 'C0');
  assert.equal(A.isAsked(moduleD, {}), false);
  assert.equal(A.isAsked(moduleD, { [routing.section.key]: { C0: { a: true } } }), true);
});

/** A condition the template does not currently use, built by hand to keep the operator honest. */
const when = (ref, op, values, target) => ({ ref, op, values, src: `${ref} ${op}`, section: target.section, slot: target.slot });
t('`includes` reads a multiple choice as well as a checkbox list', () => {
  const w = when('mode', 'includes', ['Agent'], mode);
  assert.equal(A.isAsked({ when: w }, answers), true);
  assert.equal(A.isAsked({ when: w }, { [mode.section.key]: { mode: ['Interview'] } }), false);
});
t('`answered` reads free text', () => {
  const w = when('C9', 'answered', [], c9);
  assert.equal(A.isAsked({ when: w }, {}), false);
  assert.equal(A.isAsked({ when: w }, { [c9.section.key]: { C9: 'Read only; a person approves writes.' } }), true);
});

console.log(`\n${pass} passed`);
