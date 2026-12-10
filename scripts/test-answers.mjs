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

const automationOf = () => long.sections.find((s) => s.title.startsWith('Automation'));

console.log('the long form');
const mode = find(long, 'mode');
const c9 = find(long, 'C9');
t('mode is a multiple choice', () => assert.equal(mode.slot.kind, 'multi'));
t('C9 is a choice with a note box', () => {
  assert.equal(c9.slot.kind, 'choice');
  assert.deepEqual(c9.slot.item.input.options, ['Yes', 'No', 'Unsure']);
  assert.ok(c9.slot.item.input.note);
});
t('unanswered, it is an empty choice and an empty note', () => assert.deepEqual(A.getValue({}, c9.section, c9.slot), { choice: '', note: '' }));
t('an answer saved while it was free text lands in the note, not a pill', () => {
  // The question changed shape under drafts people already had open.
  const saved = { [c9.section.key]: { C9: 'Read the run index only; a person approves any write.' } };
  assert.deepEqual(A.getValue(saved, c9.section, c9.slot), { choice: '', note: 'Read the run index only; a person approves any write.' });
});
t('unless what was saved is one of the options', () => {
  const saved = { [c9.section.key]: { C9: 'yes' } };
  assert.deepEqual(A.getValue(saved, c9.section, c9.slot), { choice: 'Yes', note: '' });
});
t('and the section it gates opens on that', () => {
  assert.equal(A.isAsked(automationOf(), { [c9.section.key]: { C9: 'yes' } }), true);
  assert.equal(A.isAsked(automationOf(), { [c9.section.key]: { C9: 'a person does it by hand' } }), false);
});
t('the hand-off writes the choice and its note as one line', () => {
  const a = { [c9.section.key]: { C9: { choice: 'Yes', note: 'Read the run index; a person approves any write.' } } };
  assert.match(A.toQuestionnaireYAML(long, a, 0), /answer: Yes; Read the run index; a person approves any write\./);
});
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
const automation = automationOf();
const saidC9 = (choice, note = '') => ({ [c9.section.key]: { C9: { choice, note } } });
t('Automation opens on C9 yes, and on nothing else', () => {
  assert.equal(automation.when.op, 'is');
  assert.deepEqual(automation.when.values, ['yes']);
  assert.equal(A.isAsked(automation, {}), false);
  assert.equal(A.isAsked(automation, saidC9('Yes')), true);
  assert.equal(A.isAsked(automation, saidC9('No')), false);
  assert.equal(A.isAsked(automation, saidC9('Unsure')), false);
});
t('the pills decide it, not the note', () => {
  // `is yes` tests the choice alone; against the choice and note joined it would never match.
  assert.equal(A.isAsked(automation, saidC9('Yes', 'read only, and only the run index')), true);
  assert.equal(A.isAsked(automation, saidC9('', 'yes')), false);
});

/** A condition the template does not currently use, built by hand to keep the operator honest. */
const when = (ref, op, values, target) => ({ ref, op, values, src: `${ref} ${op}`, section: target.section, slot: target.slot });
t('`includes` reads a multiple choice as well as a checkbox list', () => {
  const w = when('mode', 'includes', ['Agent'], mode);
  assert.equal(A.isAsked({ when: w }, answers), true);
  assert.equal(A.isAsked({ when: w }, { [mode.section.key]: { mode: ['Interview'] } }), false);
});
t('`answered` reads free text', () => {
  const c11 = find(long, 'C11');
  const w = when('C11', 'answered', [], c11);
  assert.equal(A.isAsked({ when: w }, {}), false);
  assert.equal(A.isAsked({ when: w }, { [c11.section.key]: { C11: 'Anything the LIMS already does.' } }), true);
});

console.log(`\n${pass} passed`);
