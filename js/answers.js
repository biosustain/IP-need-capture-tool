// Answer values, export (YAML / JSON / Markdown) and import.
//
// Answer shape: answers[sectionKey][slotKey] =
//   text      -> "string"
//   choice    -> "Option"            (or { choice, note } when the prompt has a note part)
//   multi     -> [ "Option", ... ]    (a choice list written `[Any of: A / B / C]`)
//   grid      -> [ { columnKey: value, ... }, ... ]
//   checklist -> { itemKey: true|false }

import { dump, load, loadAll } from '../vendor/js-yaml.mjs';
import { blockToMarkdown, tableToMarkdown } from './markdown.js';
import { initialRows, rowSpecs } from './template.js';

export const APP_ID = 'ip-requirements-app';
export const FORMAT_VERSION = 1;

export function getValue(answers, section, slot) {
  const v = answers?.[section.key]?.[slot.key];
  if (v !== undefined) return reshape(slot, v);
  if (slot.kind === 'grid') return initialRows(slot.item);
  if (slot.kind === 'multi') return [];
  if (slot.kind === 'checklist') return Object.fromEntries(slot.item.options.map((o) => [o.key, !!o.checked]));
  if (slot.kind === 'choice' && slot.item.input.note) return { choice: '', note: '' };
  return '';
}

/**
 * An answer already saved, read into the shape its question has now. Rewording a question
 * leaves its answers alone, but changing what it asks *for* can strand them: a question that
 * was free text and is now a choice with a note box would otherwise show a sentence as a pill
 * of its own, with nowhere to edit it. The sentence is something a person wrote — it belongs
 * in the note. Nothing is written back; the draft takes this shape the next time it is saved.
 */
function reshape(slot, v) {
  const spec = slot.item?.input;
  if (slot.kind === 'choice' && spec?.note && typeof v === 'string' && v.trim()) {
    const picked = spec.options.find((o) => norm(o) === norm(v));
    return picked ? { choice: picked, note: '' } : { choice: '', note: v };
  }
  // The other way round: a choice that is free text now reads as the line it exports as.
  if (slot.kind === 'text' && v && typeof v === 'object' && 'choice' in v) return choiceText(v);
  return v;
}

export function choiceText(v) {
  if (Array.isArray(v)) return v.filter((x) => x && String(x).trim()).join('; ');
  if (v && typeof v === 'object') return [v.choice, v.note].filter((x) => x && String(x).trim()).join('; ');
  return v ?? '';
}

/** A multi-select answer as a list, however it arrived (a list, or one value from an older file). */
export function selected(v) {
  if (Array.isArray(v)) return v.map((x) => String(x ?? '').trim()).filter(Boolean);
  const one = String(v ?? '').trim();
  return one ? [one] : [];
}

export function filledCell(v) {
  if (Array.isArray(v)) return selected(v).length > 0;
  return v && typeof v === 'object' ? !!(v.choice || (v.note && v.note.trim())) : !!String(v ?? '').trim();
}

export function isFilled(slot, v) {
  if (slot.kind === 'grid') {
    const fixedFirst = new Set(Object.keys(slot.item.presets));
    return Array.isArray(v) && v.some((row) => slot.item.columns.some((c, i) => {
      if (i === 0 && fixedFirst.has(row[c.key])) return false; // preset label, not an answer
      if (i === slot.item.idColumn) return false;
      return filledCell(row[c.key]);
    }));
  }
  if (slot.kind === 'checklist') return v && Object.values(v).some(Boolean);
  return filledCell(v);
}

const norm = (v) => String(v ?? '').trim().toLowerCase();

/**
 * Is a conditional section currently being asked? Sections without a `when`, and
 * ones whose condition names a question the template does not define, always are.
 */
export function isAsked(section, answers) {
  const w = section.when;
  if (!w || w.missing || !w.slot) return true;
  const v = getValue(answers, w.section, w.slot);
  if (w.op === 'answered') return isFilled(w.slot, v);
  if (w.op === 'includes') {
    if (Array.isArray(v)) { const on = selected(v).map(norm); return w.values.some((x) => on.includes(norm(x))); }
    return w.values.some((x) => !!(v && typeof v === 'object' && v[x]));
  }
  // On a choice with a note box, the choice is the answer and the note is commentary:
  // test the pills, or typing in the box would be enough to change what is asked.
  const cur = norm(v && typeof v === 'object' && 'choice' in v ? v.choice : choiceText(v));
  const hit = w.values.some((x) => norm(x) === cur);
  return w.op === 'isnot' ? !hit : hit;
}

/** The sections actually asked for these answers, in template order. */
export function askedSections(tpl, answers) {
  return tpl.sections.filter((s) => isAsked(s, answers));
}

// ---------- repeated groups ----------
//
// A template may mark a run of sections as repeating (one per need). Those sections'
// answers live in `answers[<key>][i]` rather than at the top level. Reads go through
// `scope()`, which overlays one instance on the project-level answers, so everything
// downstream — getValue, isAsked, progress, the review view — works unchanged.

/** Project-level answers with one repeat instance overlaid. */
export function scope(tpl, answers, i) {
  if (i == null || !tpl?.repeat) return answers || {};
  return { ...(answers || {}), ...((answers?.[tpl.repeat.key] || [])[i] || {}) };
}

export function needsOf(tpl, answers) {
  if (!tpl?.repeat) return [];
  const a = answers || {};
  if (!Array.isArray(a[tpl.repeat.key]) || !a[tpl.repeat.key].length) a[tpl.repeat.key] = [{}];
  return a[tpl.repeat.key];
}

export const needCount = (tpl, answers) => (tpl?.repeat ? needsOf(tpl, answers).length : 0);
export const addNeed = (tpl, answers) => needsOf(tpl, answers).push({}) - 1;

export function removeNeed(tpl, answers, i) {
  const arr = needsOf(tpl, answers);
  arr.splice(i, 1);
  if (!arr.length) arr.push({});
}

/** `raw_notes` used to mean the session; it now means this need's own notes. */
export function migrateNotes(tpl, answers) {
  const closing = answers?.closing_the_capture;
  if (!closing || closing.session_notes !== undefined) return answers;
  if (typeof closing.raw_notes === 'string') {
    closing.session_notes = closing.raw_notes;
    delete closing.raw_notes;
  }
  return answers;
}

/** Answers saved before the template repeated: fold the group's sections into need 1. */
export function migrateNeeds(tpl, answers) {
  if (!tpl?.repeat || !answers || Array.isArray(answers[tpl.repeat.key])) return answers;
  const inGroup = new Set(tpl.repeat.sections.map((s) => s.key));
  const need = {};
  for (const k of Object.keys(answers)) if (inGroup.has(k)) { need[k] = answers[k]; delete answers[k]; }
  answers[tpl.repeat.key] = [need];
  return answers;
}

/**
 * The questionnaire as it is actually walked: project sections in template order, with
 * the repeated block expanded once per need at the point where it sits.
 */
export function flow(tpl, answers) {
  const r = tpl.repeat;
  const out = [];
  tpl.sections.forEach((s, i) => {
    if (r && i === r.first) {
      for (let n = 0; n < needCount(tpl, answers); n++) {
        const sc = scope(tpl, answers, n);
        for (const gs of r.sections) {
          if (isAsked(gs, sc)) out.push({ section: gs, need: n, key: `${gs.key}#${n}`, index: tpl.sections.indexOf(gs) });
        }
      }
    }
    if (r && i >= r.first && i <= r.last) return; // expanded above
    if (isAsked(s, answers)) out.push({ section: s, need: null, key: s.key, index: i });
  });
  return out;
}

export function progress(tpl, answers) {
  return flow(tpl, answers).map((st) => {
    const sc = scope(tpl, answers, st.need);
    const total = st.section.slots.length;
    const done = st.section.slots.filter((sl) => isFilled(sl, getValue(sc, st.section, sl))).length;
    return { key: st.key, total, done, need: st.need };
  });
}

/** Template-ordered answers, including empty ones, plus any keys the template doesn't know. */
export function normalizeAnswers(tpl, answers = {}) {
  const r = tpl.repeat;
  const inGroup = new Set(r ? r.sections.map((s) => s.key) : []);
  const sectionObj = (s, src) => {
    const sec = {};
    for (const sl of s.slots) sec[sl.key] = clone(getValue(src, s, sl));
    for (const [k, v] of Object.entries(src[s.key] || {})) if (!(k in sec)) sec[k] = clone(v);
    return sec;
  };
  const out = {};
  for (const s of tpl.sections) {
    if (!s.slots.length || inGroup.has(s.key)) continue;
    out[s.key] = sectionObj(s, answers);
  }
  if (r) {
    out[r.key] = needsOf(tpl, answers).map((_, i) => {
      const sc = scope(tpl, answers, i);
      const o = {};
      for (const s of r.sections) if (s.slots.length) o[s.key] = sectionObj(s, sc);
      return o;
    });
  }
  for (const [k, v] of Object.entries(answers)) {
    if (k in out || inGroup.has(k) || (r && k === r.key)) continue;
    out[k] = clone(v);
  }
  return out;
}

/** Answers present in a document that the template doesn't define. */
export function unknownAnswers(tpl, answers = {}) {
  const secs = Object.fromEntries(tpl.sections.map((s) => [s.key, s]));
  const scan = (src, into) => {
    for (const [k, v] of Object.entries(src || {})) {
      if (tpl.repeat && k === tpl.repeat.key) continue; // the repeat container, scanned per need
      const s = secs[k];
      if (!s) { into[k] = v; continue; }
      const slotKeys = new Set(s.slots.map((x) => x.key));
      for (const [fk, fv] of Object.entries(v || {})) if (!slotKeys.has(fk)) (into[k] ||= {})[fk] = fv;
    }
  };
  const extra = {};
  scan(answers, extra);
  if (tpl.repeat) {
    (answers[tpl.repeat.key] || []).forEach((need, i) => {
      const inNeed = {};
      scan(need, inNeed);
      if (Object.keys(inNeed).length) (extra[`${tpl.repeat.label} ${i + 1}`] = inNeed);
    });
  }
  return extra;
}

const cap1 = (x) => String(x).charAt(0).toUpperCase() + String(x).slice(1);
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export function buildDocument(tpl, answers, meta = {}) {
  return {
    template: { id: tpl.id, title: tpl.title, version: tpl.version, source: tpl.path },
    meta: { app: APP_ID, format_version: FORMAT_VERSION, exported_at: new Date().toISOString(), ...meta },
    answers: normalizeAnswers(tpl, answers),
  };
}

export function toYAML(doc) {
  const head = `# ${doc.template?.title || 'Answers'}\n# Answers collected with the Informatics Platform requirements app.\n`;
  return head + dump(doc, { lineWidth: -1, noRefs: true });
}

export function toJSON(doc) {
  return JSON.stringify(doc, null, 2) + '\n';
}

// ---------- questionnaire.yaml (the playbook's hand-off format) ----------
//
// One file per need: identity fields hoisted to the top level, every other answer
// in a flat map keyed by its question ID, exactly as Part 3 "Output format" sets out.
// This is what the DRS drafting agent reads; `toYAML` above stays the app's own
// round-trippable format.

/** Hoisted out of `answers:`, in the order the playbook prints them. */
const TOP_LEVEL = ['need_id', 'need_description', 'project_id', 'project', 'bright_mission', 'portfolio_manager', 'mode', 'date', 'participants'];
// The long form calls the project's name `project_name`; the hand-off key stays `project`.
const EXPORT_ALIAS = { project_name: 'project' };
// The long form has no `need_description` field: C3, "why do you need that", is the need
// statement. Copy it into the hand-off header the playbook expects, and keep it in `answers`
// too, so the question it was an answer to does not go missing.
const EXPORT_COPY = { C3: 'need_description' };
/** Written as a YAML list in the hand-off, whatever the form collected. */
const LIST_FIELDS = new Set(['participants', 'mode']);
/** Free text the hand-off splits into a list on commas. */
const SPLIT_FIELDS = new Set(['participants']);
const LOWER_FIELDS = new Set(['mode']);

/** One hoisted identity field, in the shape the playbook prints it. */
function topLevelValue(key, v) {
  if (SPLIT_FIELDS.has(key)) return String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  const cast = (x) => (LOWER_FIELDS.has(key) ? String(x ?? '').toLowerCase() : x);
  if (LIST_FIELDS.has(key)) return selected(v).map(cast);
  return cast(v);
}
/** Free text that closes the file rather than sitting in the ID-keyed answer map. */
const TRAILING = ['raw_notes'];
/** Captured in the app, but not part of a single need's hand-off. */
const NOT_EXPORTED = new Set(['session_notes']);

/** The question as it was put, so the file reads without the template beside it. */
function questionOf(slot) {
  const base = slot.item.question || slot.item.label || '';
  if (slot.kind !== 'checklist') return base;
  const opts = (slot.item.options || []).map((o) => o.label).join('; ');
  return opts ? `${base} — ${opts}` : base;
}

/** One answer as the hand-off format wants it: scalars, or a list for multi-select. */
function exportValue(slot, v) {
  if (slot.kind === 'checklist') return Object.entries(v || {}).filter(([, on]) => on).map(([k]) => k);
  if (slot.kind === 'multi') return selected(v);
  if (slot.kind === 'grid') {
    return (Array.isArray(v) ? v : [])
      .map((row) => Object.fromEntries(Object.entries(row).filter(([, cell]) => filledCell(cell))))
      .filter((row) => Object.keys(row).length);
  }
  return choiceText(v);
}

/**
 * Advisory only. A need should be small enough to carry one acceptance check and
 * one tester; these flag the shapes that usually mean two needs wearing one coat.
 */
export function needWarnings(tpl, answers, i) {
  if (!tpl?.repeat) return [];
  const sc = scope(tpl, answers, i);
  const find = (key) => {
    for (const s of tpl.sections) {
      const sl = s.slots.find((x) => x.key === key);
      if (sl) return { section: s, slot: sl };
    }
    return null;
  };
  const val = (key) => { const t = find(key); return t ? getValue(sc, t.section, t.slot) : undefined; };
  const filled = (key) => { const t = find(key); return t ? isFilled(t.slot, getValue(sc, t.section, t.slot)) : false; };

  const out = [];
  const streams = Object.entries(val('C0') || {}).filter(([, on]) => on).map(([k]) => k);
  if (streams.length > 1) {
    out.push(`C0 selects ${streams.length} streams, so this becomes a requirement bundle. That is allowed — but if the parts have different testers or different acceptance checks, they are two needs.`);
  }
  if (!filled('C5')) out.push('No acceptance check (C5). A need that cannot be tested cannot be closed.');
  if (!filled('C11')) out.push('Nothing marked out of scope (C11). Naming the boundary is usually what keeps a need small.');
  if (!filled('C6')) out.push('No tester named (C6).');
  return out;
}

export function toQuestionnaireYAML(tpl, answers, needIndex = null) {
  const scoped = scope(tpl, answers, needIndex ?? (tpl.repeat ? 0 : null));
  const out = {};
  const body = {};
  const notes = {}; // raw_notes for this need, session_notes for the interview

  for (const s of askedSections(tpl, scoped)) {
    for (const sl of s.slots) {
      const v = exportValue(sl, getValue(scoped, s, sl));
      // Only questions pinned with {#ID} belong in an ID-keyed map; slugged
      // helpers such as the prep checklist are interviewer process, not need data.
      if (!tpl.idKeys?.has(sl.key) || NOT_EXPORTED.has(sl.key)) continue;
      if (TRAILING.includes(sl.key)) { notes[sl.key] = String(v || ''); continue; }
      const key = EXPORT_ALIAS[sl.key] || sl.key;
      if (TOP_LEVEL.includes(key)) {
        out[key] = topLevelValue(key, v);
        continue;
      }
      if (EXPORT_COPY[key] && !out[EXPORT_COPY[key]]) out[EXPORT_COPY[key]] = v;
      body[key] = { question: questionOf(sl), answer: v };
    }
  }

  // Fixed key order: identity, then answers, then notes.
  const doc = {};
  for (const k of TOP_LEVEL) doc[k] = out[k] ?? (LIST_FIELDS.has(k) ? [] : '');
  doc.answers = body;
  for (const k of TRAILING) if (notes[k]?.trim()) doc[k] = notes[k];
  return dump(doc, { lineWidth: -1, noRefs: true });
}

export function parseDocument(text) {
  let doc;
  try { doc = load(text); } catch (e) { throw new Error(`Not a valid YAML/JSON file: ${e.message.split('\n')[0]}`); }
  if (!doc || typeof doc !== 'object' || !doc.answers || typeof doc.answers !== 'object') {
    throw new Error('This file does not look like an answers file (no "answers" section).');
  }
  doc.template ||= {};
  doc.meta ||= {};
  return doc;
}

// ---------- Markdown export (the template, filled in) ----------

export function toMarkdown(tpl, answers, meta = {}) {
  const out = [`# ${tpl.title}`];
  const stamp = [`Template \`${tpl.id}\` (version ${tpl.version})`];
  if (meta.submitted_by?.name) stamp.push(`submitted by ${meta.submitted_by.name}`);
  stamp.push(`exported ${new Date().toISOString().slice(0, 10)}`);
  out.push(`<!-- ${stamp.join(', ')} -->`);
  for (const b of tpl.intro) out.push(blockToMarkdown(b));
  const walk = tpl.repeat
    ? flow(tpl, answers).map((st) => ({ s: st.section, src: scope(tpl, answers, st.need), need: st.need }))
    : tpl.sections.map((s) => ({ s, src: answers, need: null }));
  let lastNeed;
  // `answers` is deliberately shadowed per step, so the body below reads the
  // right need instance without threading an index through every getValue call.
  for (const { s, src: answers, need } of walk) {
    if (need !== lastNeed) { if (need != null) out.push(`# ${cap1(tpl.repeat.label)} ${need + 1}`); lastNeed = need; }
    out.push(`## ${s.title}`);
    const slotOf = (key) => s.slots.find((x) => x.key === key);
    for (const it of s.items) {
      if (it.type === 'content') out.push(blockToMarkdown(it.block));
      else if (it.type === 'subheading') out.push(`${'#'.repeat(it.level)} ${it.text}`);
      else if (it.type === 'field') {
        const v = choiceText(getValue(answers, s, slotOf(it.key)));
        const shown = v.trim() ? v.replace(/\r?\n/g, '  \n') : it.raw;
        out.push(it.source === 'list' ? `- **${it.label}:** ${shown}` : `**${it.label}:** ${shown}`);
      } else if (it.type === 'kv') {
        out.push(tableToMarkdown(it.header, it.rows.map((r) => {
          if (!r.field) return [r.label, r.value];
          const v = choiceText(getValue(answers, s, slotOf(r.field.key)));
          return [r.label, v.trim() ? v : r.field.raw];
        })));
      } else if (it.type === 'grid') {
        const sl = slotOf(it.key);
        const rows = getValue(answers, s, sl);
        out.push(isFilled(sl, rows)
          ? tableToMarkdown(it.header, rows.map((r) => it.columns.map((c) => choiceText(r[c.key]))))
          : tableToMarkdown(it.header, it.rawRows));
      } else if (it.type === 'checklist') {
        const v = getValue(answers, s, slotOf(it.key));
        out.push(it.options.map((o) => `- [${v[o.key] ? 'x' : ' '}] ${o.label}`).join('\n'));
      }
    }
  }
  return out.join('\n\n') + '\n';
}

// ---------- bundles (many questionnaires in one file) ----------
//
// A bundle is one file holding several questionnaires, so a whole browser's worth of
// captures can be moved in one step — to a colleague, to another machine, or into a
// backup. Each entry under `documents:` is exactly what a single export writes, with
// the draft's own identity kept under `meta.draft` so a restore comes back named and
// dated as it left. That makes a bundle splittable: lift one entry out and it is a
// valid answers file on its own.

export const BUNDLE_KIND = 'need-capture-bundle';

/** One questionnaire inside a bundle: a normal document, plus who it was. */
export function buildBundleDocument(tpl, answers, draft = {}) {
  const doc = buildDocument(tpl, answers, {});
  doc.meta.draft = draftMeta(draft);
  return doc;
}

/**
 * The same, for a draft whose template could not be loaded. The answers are written
 * through untouched rather than normalised — a template that is missing today may be
 * back tomorrow, and a bulk export must never be the step that drops someone's work.
 */
export function buildRawBundleDocument(draft) {
  return {
    template: { id: draft.templateId || '', version: draft.version || null },
    meta: { app: APP_ID, format_version: FORMAT_VERSION, exported_at: new Date().toISOString(), template_unavailable: true, draft: draftMeta(draft) },
    answers: clone(draft.answers) || {},
  };
}

function draftMeta(draft) {
  return {
    id: draft.id || null,
    title: draft.title || '',
    created_at: draft.createdAt || null,
    updated_at: draft.updatedAt || null,
  };
}

export function buildBundle(documents) {
  return {
    meta: {
      app: APP_ID,
      format_version: FORMAT_VERSION,
      kind: BUNDLE_KIND,
      exported_at: new Date().toISOString(),
      count: documents.length,
    },
    documents,
  };
}

export function toBundleYAML(bundle) {
  const n = bundle.documents?.length || 0;
  const head = `# ${n} questionnaire${n === 1 ? '' : 's'} exported from the Informatics Platform need capture app.\n`
    + '# Import it back on the start page to restore them, or lift one entry out as its own answers file.\n';
  return head + dump(bundle, { lineWidth: -1, noRefs: true });
}

export const toBundleJSON = (bundle) => JSON.stringify(bundle, null, 2) + '\n';

/**
 * Every questionnaire in a file, whatever shape it arrives in: a bundle, a single
 * answers file, or several YAML documents concatenated with `---`. Being forgiving
 * here is the point — people will drop in whatever the app gave them last.
 */
export function parseBundle(text) {
  let docs;
  try { docs = loadAll(text); } catch (e) { throw new Error(`Not a valid YAML/JSON file: ${e.message.split('\n')[0]}`); }
  const out = [];
  let handoff = 0;
  const take = (d) => {
    if (!d || typeof d !== 'object' || !d.answers || typeof d.answers !== 'object') return;
    if (isHandoff(d)) { handoff++; return; }
    out.push(shape(d));
  };
  for (const d of docs) {
    if (!d || typeof d !== 'object') continue;
    if (Array.isArray(d.documents)) d.documents.forEach(take); else take(d);
  }
  if (!out.length && handoff) {
    throw new Error('This is a questionnaire.yaml written for the DRS agent — a one-way hand-off keyed by question ID. Import the YAML this app exports instead.');
  }
  if (!out.length) throw new Error('No answers found in this file. Export one from this app first.');
  return out;
}

/**
 * The DRS hand-off format also has an `answers:` key, so it would otherwise be read
 * as a questionnaire and imported as an empty one. It is recognisable: no template,
 * and every answer is a `{ question, answer }` pair rather than a section of them.
 */
function isHandoff(d) {
  if (d.template?.id) return false;
  const vals = Object.values(d.answers);
  return vals.length > 0 && vals.every((v) => v && typeof v === 'object' && !Array.isArray(v) && 'question' in v && 'answer' in v);
}

function shape(doc) {
  doc.template ||= {};
  doc.meta ||= {};
  return doc;
}

/** A bundle entry as a draft record. `id` is what it was; the caller decides if it keeps it. */
export function draftFromDocument(doc) {
  const d = (doc.meta && doc.meta.draft) || {};
  return {
    id: typeof d.id === 'string' && d.id ? d.id : null,
    templateId: doc.template?.id || '',
    title: typeof d.title === 'string' ? d.title : '',
    answers: doc.answers && typeof doc.answers === 'object' ? doc.answers : {},
    createdAt: d.created_at || doc.meta?.exported_at || null,
    updatedAt: d.updated_at || doc.meta?.exported_at || null,
    version: doc.template?.version || undefined,
    // Which need this is a version of, across browsers and people (`meta.revision`, by the versions feature).
    lineage: typeof doc.meta?.revision?.lineage === 'string' && doc.meta.revision.lineage ? doc.meta.revision.lineage : null,
  };
}

/**
 * What an import would do, decided before anything is written. `mode` settles the
 * drafts this browser already holds under the same id: 'replace' overwrites them,
 * 'keep' brings them in alongside as separate copies, 'skip' leaves them alone.
 */
export function planImport(incoming, existingIds, mode = 'replace') {
  const have = existingIds instanceof Set ? existingIds : new Set(existingIds || []);
  return incoming.map((draft) => {
    if (!draft.templateId) return { draft, action: 'invalid', reason: 'names no template, so there is nothing to open it with' };
    if (!draft.id || !have.has(draft.id)) return { draft, action: 'add', clash: false };
    if (mode === 'skip') return { draft, action: 'skip', clash: true };
    if (mode === 'keep') return { draft, action: 'add', clash: true };
    return { draft, action: 'replace', clash: true };
  });
}

export { rowSpecs };
