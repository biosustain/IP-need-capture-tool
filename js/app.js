import { inline, esc, renderBlock, plain } from './markdown.js';
import { loadTemplate, fetchText, rowSpecs, newRow, slug } from './template.js';
import * as A from './answers.js';
import * as S from './sort.js';
import * as V from './versions.js';

// ---------------------------------------------------------------- config & state

const DEFAULT_CONFIG = {
  title: 'Informatics Platform - Need Capture',
  organization: 'BRIGHT',
  contactEmail: '',   // single address; `contacts` takes precedence when set
  contacts: [],       // [{ name, email }] — the client picks one to send to
  templatesIndex: 'templates/index.json',
};

/** Config contacts, normalised; falls back to a lone `contactEmail`. */
function contactList(cfg) {
  const list = (Array.isArray(cfg.contacts) ? cfg.contacts : [])
    .map((c) => (typeof c === 'string' ? { name: '', email: c } : { name: c.name || '', email: c.email || '' }))
    .filter((c) => c.email);
  if (list.length) return list;
  return cfg.contactEmail ? [{ name: '', email: cfg.contactEmail }] : [];
}

const state = {
  config: DEFAULT_CONFIG,
  index: [],
  templates: new Map(), // template id -> Promise<template>
  loaded: new Map(),    // template id -> template, once resolved (for code that cannot await)
  drafts: new Map(),    // draft id -> { id, templateId, title, answers, createdAt, updatedAt, version }
  sort: null,           // how the start page's list is ordered; read from storage at boot
  opened: null,         // { doc, tpl, name }
  pendingMerge: null,   // { draftId, doc, name, baseHash, choices } — an edit being reviewed
  mergeQueue: [],       // further edits from the same import, reviewed one after another
};

const app = document.getElementById('app');

// ---------------------------------------------------------------- tiny DOM helper

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const md = (s, tag = 'span', cls) => h(tag, { class: cls, html: inline(s) });

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  keys(prefix) {
    try { return Object.keys(localStorage).filter((k) => k.startsWith(prefix)); } catch { return []; }
  },
};

function download(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function toast(msg, kind = 'info') {
  const t = h('div', { class: `toast toast-${kind}`, role: 'status' }, msg);
  document.getElementById('toasts').append(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3700);
}

const cap1 = (x) => String(x).charAt(0).toUpperCase() + String(x).slice(1);
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');

function autosize(root = document) {
  requestAnimationFrame(() => root.querySelectorAll('textarea.input').forEach(grow));
}
function grow(el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; }

// ---------------------------------------------------------------- boot & routing

async function boot() {
  try {
    const cfg = JSON.parse(await fetchText('config.json'));
    state.config = { ...DEFAULT_CONFIG, ...cfg };
  } catch { /* defaults */ }
  document.querySelector('[data-brand-title]').textContent = state.config.title;
  document.querySelector('[data-org]').textContent = state.config.organization;

  try {
    state.index = JSON.parse(await fetchText(state.config.templatesIndex));
  } catch { state.index = []; }

  migrateLegacyDrafts();
  state.sort = readSort();

  const q = new URLSearchParams(location.search).get('template');
  if (q && !location.hash) location.replace(`#/t/${encodeURIComponent(q)}`);
  window.addEventListener('hashchange', route);
  route();
}

function getTemplate(id) {
  if (!state.templates.has(id)) {
    const entry = state.index.find((t) => t.id === id) || { id, file: `templates/${id}.md` };
    const p = loadTemplate(entry);
    p.then((t) => state.loaded.set(id, t), () => state.templates.delete(id));
    state.templates.set(id, p);
  }
  return state.templates.get(id);
}

async function route() {
  flushSave?.();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [view, a, b] = parts;
  window.scrollTo(0, 0);
  document.title = state.config.title; // doc views set their own below
  try {
    // #/t/<templateId>[/new] — resolve to one questionnaire, then swap the URL for it.
    if (view === 't' && a) {
      await getTemplate(a); // fails loudly here if the template is unknown
      const mine = listDrafts(a);
      const target = b === 'new' || !mine.length ? createDraft(a) : (mine.length === 1 ? mine[0] : null);
      if (!target) return location.replace('#/');
      return location.replace(`#/q/${encodeURIComponent(target.id)}`);
    }
    if (view === 'q' && a) {
      const draft = readDraft(a);
      if (!draft) { toast('That questionnaire is no longer saved in this browser.', 'error'); return location.replace('#/'); }
      const tpl = await getTemplate(draft.templateId);
      A.migrateNeeds(tpl, draft.answers); // answers saved before the template repeated
      A.migrateNotes(tpl, draft.answers);  // ... and before the notes were split per need
      if (b === 'review') return renderDraftReview(draft, tpl);
      if (b === 'versions') return renderVersions(draft, tpl, parts[3] || null);
      if (b === 'merge') return renderMerge(draft, tpl);
      const idx = Math.max(0, parseInt(b || '0', 10) || 0);
      // Sections in the repeated block always address a need; default to the first.
      const repeats = !!tpl.repeat && tpl.repeat.sections.includes(tpl.sections[idx]);
      const need = repeats ? Math.max(0, parseInt(parts[3] ?? '0', 10) || 0) : null;
      return renderForm(draft, tpl, idx, need);
    }
    if (view === 'view') return state.opened ? renderOpened() : (location.hash = '#/');
    return renderHome();
  } catch (e) {
    console.error(e);
    mount(h('div', { class: 'page narrow' }, h('div', { class: 'card error' },
      h('h2', {}, 'Something went wrong'), h('p', {}, e.message || String(e)), h('a', { class: 'btn', href: '#/' }, 'Back to templates'))));
  }
}

/** Navigate, re-rendering even when the target is the hash we are already on. */
function goHash(target) {
  if (location.hash === target) route(); else location.hash = target;
}

function mount(...nodes) {
  app.replaceChildren(...nodes);
  autosize(app);
  app.querySelector('h1')?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- drafts
//
// One localStorage entry per in-progress questionnaire, so a template can be
// answered several times over (one per project) without the drafts colliding.

const PREFIX = 'ipreq.q.';
const draftKey = (id) => PREFIX + id;
const newId = (templateId) => `${templateId}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function readDraft(id) {
  if (state.drafts.has(id)) return state.drafts.get(id);
  let d = null;
  try { d = JSON.parse(store.get(draftKey(id)) || 'null'); } catch { d = null; }
  if (!d || !d.answers || !d.templateId) return null;
  state.drafts.set(id, d);
  return d;
}

function listDrafts(templateId = null) {
  const out = [];
  for (const k of store.keys(PREFIX)) {
    const d = readDraft(k.slice(PREFIX.length));
    if (d && (!templateId || d.templateId === templateId)) out.push(d);
  }
  return out.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

function createDraft(templateId, answers = {}) {
  const now = new Date().toISOString();
  const d = { id: newId(templateId), templateId, title: '', answers, createdAt: now, updatedAt: now };
  state.drafts.set(d.id, d);
  writeDraft(d);
  return d;
}

function deleteDraft(id) {
  // Drop any autosave still queued, or it would write the record straight back.
  clearTimeout(saveTimer);
  flushSave = null;
  state.drafts.delete(id);
  store.del(draftKey(id));
  store.del(VPREFIX + id);
  store.del(VTOP + id);
}

function duplicateDraft(d) {
  const copy = createDraft(d.templateId, JSON.parse(JSON.stringify(d.answers)));
  copy.title = d.title ? `${d.title} (copy)` : '';
  writeDraft(copy);
  return copy;
}

const writeDraft = (d) => store.set(draftKey(d.id), JSON.stringify(d));

let saveTimer = null;
function saveDraft(draft, immediate = false, version = null) {
  draft.updatedAt = new Date().toISOString();
  if (version) draft.version = version;
  clearTimeout(saveTimer);
  const doSave = () => {
    const ok = writeDraft(draft);
    const el = document.querySelector('[data-save-status]');
    if (el) el.textContent = ok ? `Saved in this browser · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Not saved (browser storage unavailable) — export to keep your answers';
  };
  flushSave = () => { clearTimeout(saveTimer); doSave(); flushSave = null; };
  immediate ? flushSave() : (saveTimer = setTimeout(flushSave, 350));
}
let flushSave = null;
window.addEventListener('pagehide', () => flushSave?.());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave?.(); });

/** Drafts written by the single-draft-per-template build: `ipreq.draft.<templateId>`. */
function migrateLegacyDrafts() {
  for (const k of store.keys('ipreq.draft.')) {
    const templateId = k.slice('ipreq.draft.'.length);
    let old = null;
    try { old = JSON.parse(store.get(k) || 'null'); } catch { old = null; }
    if (old && old.answers) {
      const d = createDraft(templateId, old.answers);
      d.createdAt = old.updatedAt || d.createdAt;
      d.updatedAt = old.updatedAt || d.updatedAt;
      d.version = old.version;
      writeDraft(d);
    }
    store.del(k);
  }
}

/** The project name, taken from the first answered free-text question. */
function firstAnswerText(tpl, answers) {
  return tpl.sections
    .flatMap((s) => s.slots.map((sl) => A.choiceText(A.getValue(answers, s, sl))))
    .find((v) => typeof v === 'string' && v.trim()) || '';
}

/** One answer by key, inside need `n` (or at capture level when `n` is null). */
function answerAt(tpl, answers, n, key) {
  const sc = A.scope(tpl, answers, n);
  for (const s of tpl.sections) {
    const sl = s.slots.find((x) => x.key === key);
    if (sl) return String(A.choiceText(A.getValue(sc, s, sl)) || '').trim();
  }
  return '';
}

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

// Questions carry a code — C0, C1, D4, IN2 — that the YAML files, the DRS hand-off and the
// requirements all cite. Showing it beside the label is what lets someone read a review comment
// about "C5" and find C5 on screen. Keys that are not codes (project_id, raw_notes) are left bare.
const QUESTION_ID = /^[A-Z]{1,2}\d+$/;
const questionId = (key) => (QUESTION_ID.test(String(key)) ? String(key) : '');
/** `C5` as a lead-in to a label, for the form and the review document alike. */
const withId = (key, label) => {
  const id = questionId(key);
  return id ? [h('span', { class: 'qid' }, id), ' ', label] : [label];
};

/** `NEED-0003 — One row per sample…`: what tells two single-need files apart. */
function needLabel(tpl, answers, n) {
  const id = answerAt(tpl, answers, n, 'need_id');
  const sc = A.scope(tpl, answers, n);
  // `need_description` by name; the long form dropped that field, so `C3` — why do you need
  // that — is the need statement there. Failing both, the first thing answered inside the need.
  const text = answerAt(tpl, answers, n, 'need_description')
    || answerAt(tpl, answers, n, 'C3')
    || (tpl.repeat?.sections || [])
      .flatMap((s) => s.slots.map((sl) => A.choiceText(A.getValue(sc, s, sl))))
      .find((v) => typeof v === 'string' && v.trim() && v.trim() !== id) || '';
  return [id, text && clip(text.replace(/\s+/g, ' ').trim(), 72)].filter(Boolean).join(' — ');
}

/**
 * What to call a document. A file holding one need is named after that need —
 * nineteen files all called "Need Capture — short form" tell you nothing.
 */
function docLabel(tpl, answers) {
  if (A.needCount(tpl, answers) === 1) {
    const one = needLabel(tpl, answers, 0);
    if (one) return one;
  }
  return answerAt(tpl, answers, null, 'project')
    || answerAt(tpl, answers, null, 'project_id')
    || firstAnswerText(tpl, answers).trim();
}

const labelFor = (d, tpl) => d.title?.trim() || (tpl ? docLabel(tpl, d.answers).trim() : '') || 'Untitled';
const hasContent = (tpl, d) => d && A.progress(tpl, d.answers).some((p) => p.done > 0);

// ---------------------------------------------------------------- home

async function renderHome() {
  const cfg = state.config;
  const drafts = listDrafts();

  // Progress needs the parsed template; getTemplate caches, so this is one load per template.
  const tpls = new Map();
  await Promise.all([...new Set(drafts.map((d) => d.templateId))].map(async (id) => {
    tpls.set(id, await getTemplate(id).catch(() => null));
  }));

  // Copies of one need show as one row; counts are of needs, not copies.
  const groups = groupDrafts(drafts, tpls);
  const copied = groups.filter((g) => g.length > 1);
  const counts = {};
  for (const g of groups) counts[g[0].templateId] = (counts[g[0].templateId] || 0) + 1;

  const fileInput = h('input', { type: 'file', accept: '.yaml,.yml,.json', class: 'visually-hidden', id: 'open-file', onChange: (e) => openFile(e.target.files[0]) });

  // A selection belongs to the visit, not to the browser: start with everything ticked.
  selected.clear();
  for (const d of drafts) selected.add(d.id);

  // The list is its own node so that re-sorting can replace just the rows, leaving
  // the rest of the page — and the ticks — where they are.
  const listHost = h('div', { class: 'q-list' });
  drawList(listHost, drafts, tpls);

  const cards = state.index.length
    ? state.index.map((t) => h('article', { class: 'card tpl-card' },
      h('div', { class: 'tpl-card-body' },
        h('h2', {}, t.title),
        t.description ? h('p', { class: 'muted' }, t.description) : null,
        h('p', { class: 'tpl-meta' },
          t.sections ? `${t.sections} sections` : null,
          t.questions ? ` · ${t.questions} questions` : null,
          counts[t.id] ? h('span', { class: 'badge' }, `${counts[t.id]} in progress`) : null)),
      h('div', { class: 'tpl-card-actions' },
        h('a', { class: 'btn primary', href: `#/t/${encodeURIComponent(t.id)}/new` }, counts[t.id] ? 'Start another' : 'Start'))))
    : [h('div', { class: 'card' }, h('p', {}, 'No templates found. Add a Markdown file to ', h('code', {}, 'templates/'), ' and list it in ', h('code', {}, 'templates/index.json'), '.'))];

  mount(h('div', { class: 'page' },
    h('section', { class: 'hero' },
      h('p', { class: 'eyebrow' }, cfg.organization),
      h('h1', { tabindex: '-1' }, 'Tell us what your project needs'),
      h('p', { class: 'lede' }, 'Pick a questionnaire and answer it section by section. Your answers are saved in this browser as you go, so you can stop and come back — and you can keep one going per project. When you are done, review your answers and send them to us, or export a copy as YAML or Markdown.')),
    drafts.length ? h('h2', { class: 'label-heading' }, 'In progress') : null,
    drafts.length ? bulkBar(drafts, tpls, listHost) : null,
    copied.length ? h('div', { class: 'note fold-note' },
      h('span', {}, copied.length === 1
        ? `One need is saved more than once (${copied[0].length} copies).`
        : `${copied.length} needs are saved more than once.`,
      ' Folding keeps the most recently saved copy and turns the others into its versions, where they can still be compared or restored.'),
      h('button', { class: 'btn small primary', type: 'button', onClick: () => openFoldDialog(copied, tpls) }, copied.length === 1 ? 'Fold into one need' : `Fold all ${copied.length}`)) : null,
    drafts.length ? listHost : null,
    h('h2', { class: 'label-heading' }, drafts.length ? 'Capture new needs' : 'Questionnaires'),
    h('div', { class: 'tpl-grid' }, cards),
    h('h2', { class: 'label-heading' }, 'Move captures between browsers'),
    transferCard(drafts, tpls),
    h('div', { class: 'card open-card' },
      h('div', {},
        h('h2', {}, 'Open an answers file'),
        h('p', { class: 'muted' }, 'View a YAML or JSON file exported from this app, then edit it or export it in another format. This one only looks — it does not add anything to the list above.')),
      h('label', { class: 'btn', for: 'open-file' }, 'Choose file…'), fileInput)));
}

// ---------------------------------------------------------------- bulk export / import
//
// Answers live in this browser's localStorage and nowhere else, so a browser is a
// dead end until its captures can leave in one piece. A bundle is that one piece:
// every selected questionnaire in a single file, importable here or in any other
// browser running this app.

/**
 * Draft ids ticked for bulk export. Always explicit, and refilled with everything
 * each time the start page renders — a selection is for the exchange you are doing
 * right now, not a setting that follows you around.
 */
const selected = new Set();

const selectedDrafts = (drafts) => drafts.filter((d) => selected.has(d.id));

/** Keeps the bar's labels honest without re-rendering the list under the cursor. */
function refreshBulkBar(drafts) {
  const n = selectedDrafts(drafts).length;
  const count = document.querySelector('[data-bulk-count]');
  if (count) count.textContent = n === drafts.length ? `All ${drafts.length} selected` : `${n} of ${drafts.length} selected`;
  document.querySelectorAll('[data-bulk-export]').forEach((b) => {
    b.textContent = `Export ${n === drafts.length ? 'all' : n} ▾`;
    b.classList.toggle('disabled', n === 0);
  });
  const del = document.querySelector('[data-bulk-delete]');
  if (del) {
    del.textContent = n === drafts.length ? `Delete all ${n}` : `Delete ${n}`;
    del.disabled = n === 0;
  }
  const box = document.querySelector('[data-select-all]');
  if (box) { box.checked = n > 0; box.indeterminate = n > 0 && n < drafts.length; }
}

// ---------------------------------------------------------------- ordering the list
//
// Captures arrive from storage newest-saved first, which answers "what was I just
// doing" but not "where is NEED-0007" or "what have I barely started". The choice is
// kept in this browser beside the drafts, because it is a property of how someone
// works rather than of the data.

const SORT_KEY = 'ipreq.sort';

function readSort() {
  try { return S.normalizeSort(JSON.parse(store.get(SORT_KEY) || 'null')); } catch { return S.normalizeSort(null); }
}
const writeSort = (sort) => store.set(SORT_KEY, JSON.stringify(sort));

/** A draft as the sorter sees it: no DOM, no template objects, just the keys. */
function sortRow(d, tpl) {
  const prog = tpl ? A.progress(tpl, d.answers) : null;
  return {
    id: d.id,
    label: labelFor(d, tpl),
    needId: tpl ? firstNeedId(tpl, d.answers) : '',
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    done: prog ? prog.reduce((a, p) => a + p.done, 0) : 0,
    total: prog ? prog.reduce((a, p) => a + p.total, 0) : 0,
  };
}

/** The first need ID a capture carries — what a multi-need capture files under. */
function firstNeedId(tpl, answers) {
  const n = A.needCount(tpl, answers);
  for (let i = 0; i < (n || 1); i++) {
    const id = answerAt(tpl, answers, n ? i : null, 'need_id');
    if (id) return id;
  }
  return '';
}

/** Order `drafts` by the stored choice and draw them into `host`. */
function drawList(host, drafts, tpls) {
  const groups = new Map(groupDrafts(drafts, tpls).map((g) => [g[0].id, g]));
  const order = S.sortRows([...groups.values()].map((g) => sortRow(g[0], tpls.get(g[0].templateId))), state.sort);
  host.replaceChildren(...order.map((r) => { const g = groups.get(r.id); return draftRow(g[0], tpls.get(g[0].templateId), g, tpls); }));
  autosize(host);
}

const flipHint = (sort) => `Sorted ${S.describeSort(sort).toLowerCase()} — click to reverse`;

function sortControl(drafts, tpls, listHost) {
  const redraw = () => {
    writeSort(state.sort);
    drawList(listHost, drafts, tpls);
    const sum = document.querySelector('[data-sort-key]');
    if (sum) sum.textContent = `Sort: ${S.sortByKey(state.sort.key).label} ▾`;
    const flip = document.querySelector('[data-sort-dir]');
    if (flip) {
      flip.textContent = `${S.describeSort(state.sort)} \u21c5`;
      flip.title = flipHint(state.sort);
      flip.setAttribute('aria-label', flipHint(state.sort));
    }
    refreshBulkBar(drafts);
  };
  const close = (e) => e.target.closest('details')?.removeAttribute('open');

  return [
    h('details', { class: 'menu' },
      h('summary', { class: 'btn ghost small', 'data-sort-key': true }, `Sort: ${S.sortByKey(state.sort.key).label} ▾`),
      h('div', { class: 'menu-list' }, S.SORTS.map((s) => h('button', {
        type: 'button', class: `menu-item${s.key === state.sort.key ? ' current' : ''}`,
        onClick: (e) => {
          // Picking the sort you are already on reverses it, which is what a second
          // click on a column header does everywhere else.
          state.sort = s.key === state.sort.key
            ? { key: s.key, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' }
            : { key: s.key, dir: s.dir };
          redraw(); close(e);
        },
      }, s.label)))),
    h('button', {
      class: 'btn ghost small', type: 'button', 'data-sort-dir': true,
      title: flipHint(state.sort), 'aria-label': flipHint(state.sort),
      onClick: () => { state.sort = { ...state.sort, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' }; redraw(); },
    }, `${S.describeSort(state.sort)} \u21c5`),
  ];
}

function bulkBar(drafts, tpls, listHost) {
  const selectAll = h('input', {
    type: 'checkbox', checked: true, 'data-select-all': true, 'aria-label': 'Select every questionnaire',
    onChange: (e) => {
      selected.clear();
      if (e.target.checked) for (const d of drafts) selected.add(d.id);
      document.querySelectorAll('[data-pick]').forEach((b) => { b.checked = e.target.checked; });
      refreshBulkBar(drafts);
    },
  });
  return h('div', { class: 'bulk-bar' },
    h('label', { class: 'bulk-select' }, selectAll, h('span', { 'data-bulk-count': true }, `All ${drafts.length} selected`)),
    h('div', { class: 'bulk-sort' }, drafts.length > 1 ? sortControl(drafts, tpls, listHost) : null),
    h('div', { class: 'bulk-actions' },
      h('button', {
        class: 'btn danger', type: 'button', 'data-bulk-delete': true,
        onClick: () => openDeleteDialog(selectedDrafts(drafts), tpls),
      }, `Delete all ${drafts.length}`),
      exportBundleMenu(drafts, tpls)));
}

/**
 * Deleting several at once is the one action here that destroys work, and these
 * answers exist in this browser and nowhere else. So it names what it is about to
 * take, and offers the backup before it does rather than after.
 */
function openDeleteDialog(picked, tpls) {
  if (!picked.length) return;
  const n = picked.length;
  const dlg = h('dialog', { class: 'dialog wide', 'aria-labelledby': 'delete-title' });
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove(), 0));

  const backup = () => {
    const docs = picked.map((d) => {
      const tpl = tpls.get(d.templateId);
      return tpl ? stampBundleDocument(A.buildBundleDocument(tpl, d.answers, d), tpl, d) : A.buildRawBundleDocument(d);
    });
    download(`need-capture-${n}-questionnaires-${new Date().toISOString().slice(0, 10)}.yaml`,
      A.toBundleYAML(A.buildBundle(docs)), 'application/yaml');
    toast('Backup downloaded — it imports back here');
  };

  dlg.append(h('div', { class: 'dialog-body' },
    h('h2', { id: 'delete-title' }, `Delete ${n} questionnaire${n === 1 ? '' : 's'}?`),
    h('ul', { class: 'import-list' }, picked.map((d) => {
      const tpl = tpls.get(d.templateId);
      const prog = tpl ? A.progress(tpl, d.answers) : null;
      const done = prog ? prog.reduce((a, p) => a + p.done, 0) : 0;
      return h('li', {},
        h('span', { class: 'import-name' }, labelFor(d, tpl)),
        done ? h('span', { class: 'badge' }, `${done} answered`) : null,
        h('span', { class: 'import-tpl small muted' },
          tpl?.title || state.index.find((t) => t.id === d.templateId)?.title || d.templateId,
          d.updatedAt ? ` · last saved ${fmtTime(d.updatedAt)}` : ''));
    })),
    h('div', { class: 'note' }, 'Their answers are saved in this browser only. Deleting them here deletes them everywhere, and it cannot be undone.'),
    h('div', { class: 'dialog-actions' },
      h('button', { class: 'btn', type: 'button', onClick: close }, 'Cancel'),
      h('button', { class: 'btn', type: 'button', onClick: backup }, 'Download a backup first'),
      h('button', {
        class: 'btn danger solid', type: 'button',
        onClick: () => { close(); deleteDrafts(picked.map((d) => d.id)); },
      }, `Delete ${n}`))));
  document.body.append(dlg);
  dlg.showModal();
}

function deleteDrafts(ids) {
  for (const id of ids) deleteDraft(id);
  selected.clear();
  toast(`${ids.length} questionnaire${ids.length === 1 ? '' : 's'} deleted`);
  route();
}

function exportBundleMenu(drafts, tpls) {
  const stamp = new Date().toISOString().slice(0, 10);
  const run = (fmt) => {
    const picked = selectedDrafts(drafts);
    if (!picked.length) return toast('Nothing selected to export.', 'error');
    const docs = picked.map((d) => {
      const tpl = tpls.get(d.templateId);
      return tpl ? stampBundleDocument(A.buildBundleDocument(tpl, d.answers, d), tpl, d) : A.buildRawBundleDocument(d);
    });
    const missing = docs.filter((x) => x.meta.template_unavailable).length;
    if (fmt === 'yaml') download(`need-capture-${picked.length}-questionnaires-${stamp}.yaml`, A.toBundleYAML(A.buildBundle(docs)), 'application/yaml');
    if (fmt === 'json') download(`need-capture-${picked.length}-questionnaires-${stamp}.json`, A.toBundleJSON(A.buildBundle(docs)), 'application/json');
    if (fmt === 'questionnaire') {
      // One YAML document per need, across every selected capture: splits into
      // conformant single-need files for the DRS drafting agent.
      const out = [];
      for (const d of picked) {
        const tpl = tpls.get(d.templateId);
        if (!tpl) continue; // the hand-off format needs the template's question IDs
        const n = A.needCount(tpl, d.answers);
        if (n) for (let i = 0; i < n; i++) out.push(A.toQuestionnaireYAML(tpl, d.answers, i));
        else out.push(A.toQuestionnaireYAML(tpl, d.answers, null));
      }
      if (!out.length) return toast('None of the selected questionnaires could be read with their template.', 'error');
      download(`need-capture-${out.length}-needs-${stamp}-questionnaire.yaml`, out.join('---\n'), 'application/yaml');
      return toast(`${out.length} need${out.length === 1 ? '' : 's'} exported`);
    }
    toast(missing ? `${picked.length} exported · ${missing} without its template` : `${picked.length} questionnaire${picked.length === 1 ? '' : 's'} exported`);
  };
  const close = (e) => e.target.closest('details')?.removeAttribute('open');
  return h('details', { class: 'menu' },
    h('summary', { class: 'btn', 'data-bulk-export': true }, 'Export all ▾'),
    h('div', { class: 'menu-list' },
      [
        ['yaml', 'Bundle (.yaml) — reopens in this app'],
        ['json', 'Bundle (.json)'],
        ['questionnaire', 'questionnaire.yaml — every need, for the DRS agent'],
      ].map(([k, label]) => h('button', { type: 'button', class: 'menu-item', onClick: (e) => { run(k); close(e); } }, label))));
}

function transferCard(drafts, tpls) {
  const input = h('input', {
    type: 'file', accept: '.yaml,.yml,.json', multiple: true, class: 'visually-hidden', id: 'import-file',
    onChange: (e) => { const files = [...e.target.files]; e.target.value = ''; importFiles(files); },
  });
  return h('div', { class: 'card open-card' },
    h('div', {},
      h('h2', {}, 'Export and import in bulk'),
      h('p', { class: 'muted' }, drafts.length
        ? `Your answers are saved in this browser and nowhere else. Export the ${drafts.length === 1 ? 'questionnaire' : 'ticked questionnaires'} as one file to move ${drafts.length === 1 ? 'it' : 'them'} to another browser, hand ${drafts.length === 1 ? 'it' : 'them'} to a colleague, or keep a backup. Importing adds questionnaires to the list above, ready to carry on answering.`
        : 'Nothing is saved in this browser yet. If you have a bundle exported from this app — or single answers files — import them here and they will appear above, ready to carry on answering.')),
    h('div', { class: 'bulk-actions' },
      drafts.length ? exportBundleMenu(drafts, tpls) : null,
      h('label', { class: 'btn primary', for: 'import-file' }, 'Import…'), input));
}

/** Read every chosen file, then show what would happen before writing anything. */
async function importFiles(files) {
  if (!files?.length) return;
  const incoming = [];
  const edits = [];
  const problems = [];
  const read = [];
  for (const f of files) {
    try {
      for (const doc of A.parseBundle(await f.text())) read.push({ doc, name: f.name });
    } catch (e) { problems.push(`${f.name}: ${e.message}`); }
  }
  // Need IDs are read through the template, for the files and for the captures already here.
  await Promise.all([...new Set([...read.map((r) => r.doc.template?.id), ...listDrafts().map((d) => d.templateId)].filter(Boolean))]
    .map((id) => getTemplate(id).catch(() => null)));
  for (const { doc, name } of read) {
    const d = A.draftFromDocument(doc);
    // Not a backup of a draft that is here, but another copy of a need that is: it becomes
    // a version of that need, and is merged if it has something new, rather than a second row.
    const target = !(d.id && readDraft(d.id)) ? findSameNeed(d.lineage, d.templateId, d.answers) : null;
    if (target) { edits.push({ draftId: target.id, doc, name }); continue; }
    d.doc = doc; // to seed its versions from the file's stamp; not stored
    d.fileName = name;
    incoming.push(d);
  }
  if (!incoming.length && !edits.length) {
    return toast(problems[0] || 'Nothing to import from those files.', 'error');
  }
  if (!incoming.length) {
    if (problems.length) toast(problems.join(' · '), 'error');
    return startMerges(edits);
  }
  // Titles come from the template where the file did not carry one.
  await Promise.all([...new Set(incoming.map((d) => d.templateId).filter(Boolean))]
    .map((id) => getTemplate(id).catch(() => null)));
  openImportDialog(incoming, problems, edits);
}

function openImportDialog(incoming, problems, edits = []) {
  const existing = new Set(listDrafts().map((d) => d.id));
  const clashes = incoming.filter((d) => d.id && existing.has(d.id)).length;
  let mode = 'replace';

  const dlg = h('dialog', { class: 'dialog wide', 'aria-labelledby': 'import-title' });
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove(), 0));

  const nameOf = (d) => {
    if (d.title?.trim()) return d.title.trim();
    const tpl = tplIfLoaded(d.templateId);
    return (tpl && docLabel(tpl, d.answers).trim()) || 'Untitled';
  };
  const tplNameOf = (d) => tplIfLoaded(d.templateId)?.title
    || state.index.find((t) => t.id === d.templateId)?.title
    || d.templateId || 'unknown template';

  // A copy the app could not match (a changed need ID, no stamp) can still be named a version by hand.
  const versionOf = new Map();
  const targetPick = (d) => {
    const mine = listDrafts(d.templateId).filter((x) => x.id !== d.id);
    if (!mine.length) return null;
    return h('label', { class: 'import-as small' },
      h('span', { class: 'muted' }, 'Save as'),
      h('select', { class: 'input', onChange: (e) => { if (e.target.value) versionOf.set(d, e.target.value); else versionOf.delete(d); } },
        h('option', { value: '' }, 'A new need'),
        mine.map((x) => h('option', { value: x.id }, `A version of ${clip(labelFor(x, tplIfLoaded(x.templateId)), 60)}`))));
  };
  const rows = incoming.map((d) => {
    const clash = d.id && existing.has(d.id);
    const usable = !!d.templateId;
    return h('li', { class: usable ? '' : 'muted' },
      h('span', { class: 'import-name' }, nameOf(d)),
      clash ? h('span', { class: 'badge' }, 'already here') : null,
      !usable ? h('span', { class: 'small danger-text' }, 'names no template, cannot be imported') : null,
      h('span', { class: 'import-tpl small muted' }, tplNameOf(d)),
      usable && !clash ? targetPick(d) : null);
  });

  const modeChoice = h('fieldset', { class: 'import-modes' },
    h('legend', {}, `${clashes} of these ${clashes === 1 ? 'is' : 'are'} already saved in this browser`),
    [
      ['replace', 'Replace the copy here', 'The version in the file wins. Use this when the file is newer.'],
      ['keep', 'Keep both', 'Imports as separate copies, so nothing here is overwritten.'],
      ['skip', 'Leave them alone', 'Only the ones that are new to this browser come in.'],
    ].map(([val, label, hint]) => h('label', { class: 'import-mode' },
      h('input', { type: 'radio', name: 'import-mode', value: val, checked: val === 'replace', onChange: () => { mode = val; } }),
      h('span', {}, h('strong', {}, label), h('span', { class: 'small muted' }, hint)))));

  const n = incoming.length;
  dlg.append(h('div', { class: 'dialog-body' },
    h('h2', { id: 'import-title' }, `Import ${n} questionnaire${n === 1 ? '' : 's'}?`),
    h('p', { class: 'small muted' }, 'They will be saved in this browser and appear under “In progress”.'),
    h('ul', { class: 'import-list' }, rows),
    problems.length ? h('div', { class: 'note' }, h('strong', {}, `${problems.length} file${problems.length === 1 ? '' : 's'} could not be read: `), problems.join(' · ')) : null,
    clashes ? modeChoice : null,
    edits.length ? h('div', { class: 'note' }, h('strong', {}, `${edits.length} ${edits.length === 1 ? 'is an edit' : 'are edits'} of ${edits.length === 1 ? 'a need' : 'needs'} you already have: `),
      edits.map((e) => labelFor(readDraft(e.draftId), tplIfLoaded(readDraft(e.draftId)?.templateId))).join(' · '),
      '. You will review the changes in each before anything is merged.') : null,
    h('div', { class: 'dialog-actions' },
      h('button', { class: 'btn', type: 'button', onClick: close }, 'Cancel'),
      h('button', {
        class: 'btn primary', type: 'button',
        onClick: () => {
          close();
          const chosen = incoming.filter((d) => versionOf.has(d)).map((d) => ({ draftId: versionOf.get(d), doc: d.doc, name: d.fileName }));
          const rest = incoming.filter((d) => !versionOf.has(d));
          if (!rest.length) return startMerges([...edits, ...chosen]);
          applyImport(rest, mode, [...edits, ...chosen]);
        },
      }, 'Import'))));
  document.body.append(dlg);
  dlg.showModal();
}

/** The template only if it is already parsed — the dialog renders without awaiting. */
const tplIfLoaded = (id) => (id ? state.loaded.get(id) || null : null);

function applyImport(incoming, mode, edits = []) {
  const existing = new Set(listDrafts().map((d) => d.id));
  const plan = A.planImport(incoming, existing, mode);
  let added = 0, replaced = 0, skipped = 0, refused = 0;

  for (const p of plan) {
    if (p.action === 'invalid') { refused++; continue; }
    if (p.action === 'skip') { skipped++; continue; }
    const d = p.draft;
    // Keep the id it arrived with where that is free; a clash under "keep both"
    // gets a fresh one so the copy already here is left untouched.
    const id = p.action === 'replace' || (d.id && !existing.has(d.id)) ? d.id : newId(d.templateId);
    const now = new Date().toISOString();
    const rec = {
      id,
      templateId: d.templateId,
      title: d.title || '',
      answers: d.answers || {},
      createdAt: d.createdAt || now,
      updatedAt: d.updatedAt || now,
      version: d.version,
    };
    // One draft per need in a browser: a second copy of a need already here starts its own line.
    const prior = p.action === 'replace' ? readDraft(id) : null;
    if (prior?.lineage) rec.lineage = prior.lineage;
    else if (d.lineage && !findByLineage(d.lineage)) rec.lineage = d.lineage;
    if (prior?.aliases) rec.aliases = prior.aliases;
    // The answers being replaced are kept as a version before they go.
    const tplHere = tplIfLoaded(rec.templateId);
    if (prior && tplHere && hasContent(tplHere, prior) && !readVersions(id).some((v) => v.hash === currentHash(tplHere, prior))) {
      addVersion(tplHere, prior, { source: 'saved', note: `Before importing ${d.fileName || 'a file'}` });
    }
    if (p.action === 'replace') replaced++; else added++;
    existing.add(id);
    state.drafts.set(id, rec);
    if (!writeDraft(rec)) {
      toast('This browser would not store them — check that site data is allowed.', 'error');
      return route();
    }
    const tpl = tplIfLoaded(rec.templateId);
    if (tpl && d.doc && rec.lineage === d.lineage) seedVersions(tpl, rec, d.doc);
    // Every imported copy is a version from the moment it arrives.
    if (tpl && d.doc && !readVersions(id).some((v) => v.hash === currentHash(tpl, rec) && v.answers)) {
      const st = V.readStamp(d.doc);
      addVersion(tpl, rec, {
        source: 'received', by: st.by || d.doc.meta?.submitted_by?.name || '', at: st.at || null, theirRev: st.rev,
        note: st.note ? `${st.note} · ${d.fileName}` : `Imported from ${d.fileName}`,
      });
    }
  }
  const said = [added && `${added} imported`, replaced && `${replaced} replaced`, skipped && `${skipped} skipped`,
    refused && `${refused} could not be read`].filter(Boolean).join(' · ');
  toast(said || 'Nothing imported', refused > 0 && added + replaced === 0 ? 'error' : 'info');
  if (edits.length) return startMerges(edits);
  route();
}

/**
 * Captures that are copies of one need, newest saved first in each group. Two captures are the
 * same need when one was stamped as a version of the other (or folded into it), or when they
 * share a template and need IDs.
 */
function groupDrafts(drafts, tpls) {
  const keysOf = (d) => {
    const nk = needKey(d, tpls.get(d.templateId));
    return [...[lineageOf(d), ...(d.aliases || [])].map((l) => `L:${d.templateId}:${l}`), nk && `N:${nk}`];
  };
  return V.groupCopies(drafts, keysOf).map((g) => g.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))));
}

function openFoldDialog(groups, tpls) {
  const dlg = h('dialog', { class: 'dialog wide', 'aria-labelledby': 'fold-title' });
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove(), 0));
  const extra = groups.reduce((a, g) => a + g.length - 1, 0);
  dlg.append(h('div', { class: 'dialog-body' },
    h('h2', { id: 'fold-title' }, groups.length === 1 ? 'Fold into one need?' : `Fold ${groups.length} needs?`),
    h('p', {}, `The most recently saved copy of each need stays on the start page. The other ${extra === 1 ? 'copy becomes one of its versions' : `${extra} copies become its versions`}, together with any versions they had, and leave the list.`),
    h('ul', { class: 'import-list' }, groups.map((g) => {
      const tpl = tpls.get(g[0].templateId);
      return h('li', {},
        h('span', { class: 'import-name' }, labelFor(g[0], tpl)),
        h('span', { class: 'badge' }, 'kept'),
        h('span', { class: 'import-tpl small muted' }, `last saved ${fmtTime(g[0].updatedAt)} · folds in ${g.length - 1}: `,
          g.slice(1).map((x) => `${labelFor(x, tpl)} (${fmtTime(x.updatedAt)})`).join(', ')));
    })),
    h('p', { class: 'small muted' }, 'Nothing is deleted outright: each folded copy can be compared with the current answers, or restored, from Versions.'),
    h('div', { class: 'dialog-actions' },
      h('button', { class: 'btn', type: 'button', onClick: close }, 'Cancel'),
      h('button', {
        class: 'btn primary', type: 'button',
        onClick: () => {
          close();
          let n = 0;
          for (const g of groups) { const tpl = tpls.get(g[0].templateId); if (tpl && foldInto(tpl, g[0], g.slice(1))) n++; }
          toast(n ? `${n} need${n === 1 ? '' : 's'} folded` : 'Nothing was folded', n ? 'info' : 'error');
          route();
        },
      }, 'Fold'))));
  document.body.append(dlg);
  dlg.showModal();
}

/** Each copy, and every version it had, becomes a version of `target`; then the copy's row goes. */
function foldInto(tpl, target, others) {
  if (hasContent(tpl, target) && !readVersions(target.id).some((v) => v.hash === currentHash(tpl, target))) {
    addVersion(tpl, target, { source: 'saved', note: 'Before folding in other copies' });
  }
  const list = readVersions(target.id);
  const have = new Set(list.filter((v) => v.answers).map((v) => v.hash));
  const aliases = new Set(target.aliases || []);
  for (const o of others.slice().reverse()) { // oldest first, so the list reads in order
    const name = labelFor(o, tpl);
    for (const v of readVersions(o.id)) {
      if (!v.answers || have.has(v.hash)) continue;
      list.push({ ...v, rev: null, source: 'added', note: [v.note, `from the copy “${name}”${v.rev != null ? `, where it was v${v.rev}` : ''}`].filter(Boolean).join(' · ') });
      have.add(v.hash);
    }
    const answers = normAnswers(tpl, o.answers);
    const hash = V.fingerprint(answers);
    if (!have.has(hash)) {
      list.push({ rev: null, hash, parent: null, by: '', at: o.updatedAt || o.createdAt || new Date().toISOString(), note: `The copy “${name}”, folded in`, source: 'added', answers });
      have.add(hash);
    }
    aliases.add(lineageOf(o));
    for (const a of o.aliases || []) aliases.add(a);
  }
  if (!writeVersions(target.id, list)) return false;
  aliases.delete(lineageOf(target));
  target.aliases = [...aliases];
  if (!writeDraft(target)) return false;
  for (const o of others) deleteDraft(o.id);
  return true;
}

function draftRow(d, tpl, group = [d], tpls = null) {
  const base = `#/q/${encodeURIComponent(d.id)}`;
  const prog = tpl ? A.progress(tpl, d.answers) : null;
  const done = prog ? prog.reduce((a, p) => a + p.done, 0) : 0;
  const total = prog ? prog.reduce((a, p) => a + p.total, 0) : 0;
  const pct = total ? Math.round((100 * done) / total) : 0;
  const tplTitle = tpl?.title || state.index.find((t) => t.id === d.templateId)?.title || d.templateId;

  // A folded row ticks every copy behind it, so a bulk export or delete never leaves one out.
  const pick = h('input', {
    type: 'checkbox', checked: selected.has(d.id), 'data-pick': d.id, class: 'q-pick',
    'aria-label': `Include “${labelFor(d, tpl)}” in a bulk export`,
    onChange: (e) => { for (const x of group) e.target.checked ? selected.add(x.id) : selected.delete(x.id); refreshBulkBar(listDrafts()); },
  });
  const nv = readVersions(d.id).length;

  return h('article', { class: 'card q-item' },
    pick,
    h('div', { class: 'q-main' },
      h('h3', { class: 'q-title' }, labelFor(d, tpl)),
      h('p', { class: 'q-meta' },
        tplTitle,
        prog ? h('span', {}, ' · ', `${done} of ${total} answered`) : h('span', {}, ' · —'),
        d.updatedAt ? h('span', { class: 'muted' }, ' · last saved ', fmtTime(d.updatedAt)) : null,
        nv && tpl ? h('span', {}, ' · ', h('a', { href: `${base}/versions` }, `${nv} version${nv === 1 ? '' : 's'}`)) : null),
      prog ? h('div', { class: 'bar' }, h('span', { style: `width:${pct}%` })) : null,
      group.length > 1 ? h('p', { class: 'q-copies small' },
        h('span', { class: 'badge' }, `${group.length} copies`),
        ' Also saved as: ', group.slice(1).map((x) => `“${labelFor(x, tpl)}” (${fmtTime(x.updatedAt)})`).join(', '), ' ',
        h('button', { class: 'link-btn fold-link', type: 'button', onClick: () => openFoldDialog([group], tpls || new Map([[d.templateId, tpl]])) }, 'Fold into one need')) : null),
    h('div', { class: 'q-actions' },
      h('a', { class: 'btn primary', href: base }, 'Continue'),
      h('a', { class: 'btn ghost', href: `${base}/review` }, 'Review'),
      h('details', { class: 'menu' },
        h('summary', { class: 'btn ghost icon', 'aria-label': `More actions for ${labelFor(d, tpl)}` }, '⋯'),
        h('div', { class: 'menu-list' },
          h('button', { class: 'menu-item', type: 'button', onClick: () => promptRename(d, tpl) }, 'Rename…'),
          tpl ? h('a', { class: 'menu-item', href: `${base}/versions` }, 'Versions') : null,
          h('button', { class: 'menu-item', type: 'button', onClick: () => { duplicateDraft(d); toast('Duplicated'); route(); } }, 'Duplicate'),
          h('button', {
            class: 'menu-item danger', type: 'button',
            onClick: () => { if (confirm(`Delete “${labelFor(d, tpl)}” and its answers from this browser?`)) { deleteDraft(d.id); toast('Deleted'); route(); } },
          }, 'Delete')))));
}

function promptRename(d, tpl) {
  const next = prompt('Name this questionnaire:', labelFor(d, tpl));
  if (next === null) return;
  d.title = next.trim();
  saveDraft(d, true);
  route();
}

async function openFile(file) {
  if (!file) return;
  try {
    const doc = A.parseDocument(await file.text());
    const tpl = doc.template.id ? await getTemplate(doc.template.id).catch(() => null) : null;
    state.opened = { doc, tpl, name: file.name };
    if (location.hash === '#/view') renderOpened(); else location.hash = '#/view';
  } catch (e) { toast(e.message, 'error'); }
}

// ---------------------------------------------------------------- questionnaire

function renderForm(draft, tpl, idx, needIdx) {
  const base = `#/q/${encodeURIComponent(draft.id)}`;
  if (idx >= tpl.sections.length) { location.hash = `${base}/review`; return; }
  const href = (st) => `${base}/${st.index}${st.need == null ? '' : `/${st.need}`}`;

  // Conditional sections drop out of the flow, and the repeated block appears once per need.
  let steps = A.flow(tpl, draft.answers);
  let at = steps.findIndex((st) => st.index === idx && st.need === needIdx);
  if (at < 0) { // landed on a step this answer set does not ask for
    const after = steps.find((st) => st.index > idx || (st.index === idx && (st.need ?? -1) > (needIdx ?? -1)));
    location.replace(after ? href(after) : (steps.length ? href(steps[steps.length - 1]) : `${base}/review`));
    return;
  }
  const section = tpl.sections[idx];
  const scoped = () => A.scope(tpl, draft.answers, needIdx);

  const onChange = (sectionKey, key, value) => {
    // Section in the repeated block? Write into this need, not the session.
    const bucket = needIdx == null ? draft.answers : A.needsOf(tpl, draft.answers)[needIdx];
    (bucket[sectionKey] ||= {})[key] = value;
    saveDraft(draft, false, tpl.version);
    // An answer a condition reads can add or remove sections. Only the stepper,
    // nav and counts change, so rebuild those rather than the inputs being used.
    if (tpl.conditionDeps?.has(key)) refreshChrome(); else updateProgress(tpl, draft);
    const t = document.querySelector('[data-draft-label]');
    if (t) t.textContent = labelFor(draft, tpl);
  };

  const buildStepper = () => {
    const items = [];
    let lastNeed;
    steps.forEach((st, i) => {
      if (st.need !== lastNeed) {
        lastNeed = st.need;
        if (st.need != null) {
          items.push(h('li', { class: 'step-group' },
            h('span', {}, `${cap1(tpl.repeat.label)} ${st.need + 1}`),
            A.needCount(tpl, draft.answers) > 1
              ? h('button', {
                class: 'link-btn', type: 'button', 'aria-label': `Remove ${tpl.repeat.label} ${st.need + 1}`,
                onClick: () => removeNeedAt(st.need),
              }, 'Remove') : null));
        }
      }
      const cur = st.index === idx && st.need === needIdx;
      items.push(h('li', {},
        h('a', { href: href(st), class: cur ? 'current' : '', 'aria-current': cur ? 'step' : null },
          h('span', { class: 'step-num' }, String(i + 1)),
          h('span', { class: 'step-title' }, st.section.title),
          h('span', { class: 'step-count', 'data-count': st.key }, ''))));
    });
    return h('nav', { class: 'stepper', 'aria-label': 'Sections' },
      h('ol', {}, items),
      tpl.repeat ? h('button', { class: 'btn add step-add', type: 'button', onClick: addNeedHere }, `+ Add ${tpl.repeat.label}`) : null,
      h('a', { href: `${base}/review`, class: 'step-review' }, 'Review & send →'));
  };

  function addNeedHere() {
    const n = A.addNeed(tpl, draft.answers);
    saveDraft(draft, true, tpl.version);
    const first = A.flow(tpl, draft.answers).find((st) => st.need === n);
    goHash(first ? href(first) : `${base}/review`);
  }

  function removeNeedAt(n) {
    const label = `${tpl.repeat.label} ${n + 1}`;
    if (!confirm(`Remove ${label} and its answers?`)) return;
    A.removeNeed(tpl, draft.answers, n);
    saveDraft(draft, true, tpl.version);
    toast(`${cap1(label)} removed`);
    const back = A.flow(tpl, draft.answers)[0];
    goHash(back ? href(back) : `${base}/review`);
  }

  const aside = h('aside', {}, buildStepper());
  const navHost = h('div', { class: 'section-nav' });
  const eyebrow = h('p', { class: 'eyebrow' }, '');

  function refreshChrome() {
    steps = A.flow(tpl, draft.answers);
    at = steps.findIndex((st) => st.index === idx && st.need === needIdx);
    if (at < 0) { location.replace(`${base}/review`); return; } // current step no longer asked
    aside.replaceChildren(buildStepper());
    const prev = steps[at - 1], next = steps[at + 1];
    navHost.replaceChildren(
      prev ? h('a', { class: 'btn', href: href(prev) }, '← ', prev.section.title) : h('span'),
      next
        ? h('a', { class: 'btn primary', href: href(next) }, next.section.title, ' →')
        : h('a', { class: 'btn primary', href: `${base}/review` }, 'Review & send →'));
    eyebrow.textContent = `Step ${at + 1} of ${steps.length}`;
    updateProgress(tpl, draft);
  }

  const importInput = h('input', { type: 'file', accept: '.yaml,.yml,.json', class: 'visually-hidden', id: 'import-file', onChange: (e) => importInto(draft, tpl, e.target.files[0]) });

  const toolbar = h('div', { class: 'toolbar' },
    h('div', { class: 'toolbar-title' },
      h('a', { href: '#/', class: 'crumb' }, 'Questionnaires'), h('span', { class: 'crumb-sep' }, '/'),
      h('strong', { 'data-draft-label': '' }, labelFor(draft, tpl)),
      h('span', { class: 'crumb-tpl' }, tpl.title)),
    h('div', { class: 'toolbar-progress' }, h('div', { class: 'bar' }, h('span', { 'data-overall': '' })), h('span', { class: 'small muted', 'data-overall-text': '' })),
    h('div', { class: 'toolbar-actions' },
      h('a', { class: 'btn ghost', href: `${base}/review` }, 'Review'),
      exportMenu(() => ({ tpl, draft, answers: draft.answers, meta: {}, need: needIdx })),
      h('details', { class: 'menu' },
        h('summary', { class: 'btn ghost icon', 'aria-label': 'More actions' }, '⋯'),
        h('div', { class: 'menu-list' },
          h('button', { class: 'menu-item', type: 'button', onClick: () => promptRename(draft, tpl) }, 'Rename…'),
          h('button', { class: 'menu-item', type: 'button', onClick: () => openSaveVersionDialog(tpl, draft) }, 'Save a version…'),
          h('a', { class: 'menu-item', href: `${base}/versions` }, 'Versions'),
          h('label', { for: 'import-file', class: 'menu-item' }, 'Load answers from file…'),
          h('button', { class: 'menu-item', type: 'button', onClick: () => copyLink(tpl) }, 'Copy link to this questionnaire'),
          h('button', {
            class: 'menu-item danger', type: 'button',
            onClick: () => { if (confirm(`Delete “${labelFor(draft, tpl)}” and its answers from this browser?`)) { deleteDraft(draft.id); toast('Deleted'); location.hash = '#/'; } },
          }, 'Delete this questionnaire'))),
      importInput));

  const body = h('div', { class: 'section-body' });
  if (at === 0 && tpl.intro.length) body.append(h('div', { class: 'guidance intro', html: tpl.intro.map(renderBlock).join('') }));
  const view = { answers: scoped() };
  for (const it of section.items) body.append(renderItem(tpl, section, it, view, onChange));
  if (!section.slots.length) body.prepend(h('p', { class: 'note' }, 'This section is for reference — nothing to fill in.'));

  mount(toolbar, h('div', { class: 'page form-layout' },
    aside,
    h('main', { class: 'form-main' },
      h('header', { class: 'section-head' },
        eyebrow,
        h('h1', { tabindex: '-1' }, section.title),
        h('p', { class: 'small muted', 'data-save-status': '' }, draft.updatedAt ? `Saved in this browser · ${fmtTime(draft.updatedAt)}` : 'Answers are saved in this browser as you type')),
      body, navHost)));
  refreshChrome();
}

function updateProgress(tpl, draft) {
  const prog = A.progress(tpl, draft.answers);
  let done = 0, total = 0;
  for (const p of prog) {
    done += p.done; total += p.total;
    const el = document.querySelector(`[data-count="${p.key}"]`);
    if (!el) continue;
    el.textContent = p.total ? `${p.done}/${p.total}` : 'Info';
    el.closest('a').classList.toggle('complete', p.total > 0 && p.done === p.total);
  }
  const pct = total ? Math.round((100 * done) / total) : 0;
  const bar = document.querySelector('[data-overall]');
  if (bar) bar.style.width = `${pct}%`;
  const txt = document.querySelector('[data-overall-text]');
  if (txt) txt.textContent = `${done} of ${total} answered`;
}

function renderItem(tpl, section, it, draft, onChange) {
  const slot = (key) => section.slots.find((s) => s.key === key);
  const val = (key) => A.getValue(draft.answers, section, slot(key));
  switch (it.type) {
    case 'content': return h('div', { class: 'guidance', html: renderBlock(it.block) });
    case 'subheading': return h('h2', { class: 'subheading' }, plain(it.text));
    case 'field': return fieldBlock(section, it, val(it.key), (v) => onChange(section.key, it.key, v));
    case 'kv': return h('div', { class: 'kv' }, it.rows.map((r) => (r.field
      ? fieldBlock(section, r.field, val(r.field.key), (v) => onChange(section.key, r.field.key, v))
      : h('div', { class: 'field readonly' }, md(r.label, 'div', 'field-label'), md(r.value, 'div')))));
    case 'grid': return gridEditor(section, it, val(it.key), (v) => onChange(section.key, it.key, v));
    case 'checklist': {
      const cur = { ...val(it.key) };
      return h('fieldset', { class: 'field checklist' },
        it.label ? h('legend', { class: 'field-label' }, ...withId(it.key, it.label)) : null,
        it.options.map((o) => h('label', { class: 'check' },
          h('input', { type: 'checkbox', checked: cur[o.key] ? true : null, onChange: (e) => { cur[o.key] = e.target.checked; onChange(section.key, it.key, { ...cur }); } }),
          md(o.label))));
    }
    default: return h('div');
  }
}

function fieldBlock(section, f, value, onValue) {
  const id = `f-${section.key}-${f.key}`;
  return h('div', { class: `field ${f.input.long ? 'long' : ''}` },
    h('label', { class: 'field-label', for: id, id: `${id}-label` }, ...withId(f.key, f.label)),
    inputFor(id, f.input, value, onValue));
}

function inputFor(id, spec, value, onValue) {
  if (spec.kind === 'choice') return choiceInput(id, spec, value, onValue);
  if (spec.kind === 'multi') return multiInput(id, spec, value, onValue);
  if (spec.kind === 'date') {
    return h('input', { type: 'date', id, class: 'input date', value: value || '', onInput: (e) => onValue(e.target.value) });
  }
  const ta = h('textarea', {
    id, class: `input${spec.kind === 'id' ? ' mono' : ''}`, rows: spec.long ? 3 : 1, placeholder: spec.prompt || '', value: value || '',
    onInput: (e) => { grow(e.target); onValue(e.target.value); },
  });
  if (!spec.suggestions) return ta;
  const chips = h('div', { class: 'suggest', 'aria-label': 'Suggestions' },
    h('span', { class: 'small muted' }, 'Suggestions:'),
    spec.suggestions.map((s) => h('button', {
      type: 'button', class: 'chip',
      onClick: () => {
        const parts = ta.value.split(/\s*,\s*/).filter(Boolean);
        const i = parts.findIndex((p) => p.toLowerCase() === s.toLowerCase());
        if (i >= 0) parts.splice(i, 1); else parts.push(s);
        ta.value = parts.join(', '); grow(ta); onValue(ta.value); ta.focus();
      },
    }, s)));
  return h('div', {}, ta, chips);
}

function choiceInput(id, spec, value, onValue) {
  const cur = value && typeof value === 'object' ? { choice: value.choice || '', note: value.note || '' } : { choice: value || '', note: '' };
  const options = [...spec.options];
  if (cur.choice && !options.includes(cur.choice)) options.push(cur.choice); // keep imported/custom values visible
  const emit = () => onValue(spec.note ? { ...cur } : cur.choice);
  const group = h('div', { class: 'pills', role: 'radiogroup', 'aria-labelledby': `${id}-label`, id });
  const sync = () => group.querySelectorAll('.pill').forEach((p) => p.setAttribute('aria-checked', String(p.dataset.v === cur.choice)));
  options.forEach((opt) => group.append(h('button', {
    type: 'button', class: 'pill', role: 'radio', 'data-v': opt, 'aria-checked': String(opt === cur.choice),
    onClick: () => { cur.choice = cur.choice === opt ? '' : opt; sync(); emit(); },
  }, opt)));
  if (!spec.note) return group;
  return h('div', { class: 'choice-note' }, group,
    h('textarea', { class: 'input', rows: 1, placeholder: cap(spec.note), 'aria-label': spec.note, value: cur.note, onInput: (e) => { grow(e.target); cur.note = e.target.value; emit(); } }));
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The same pills, any number of them on at once, and a box for an option the template
 * does not offer. The answer is a list in template order, with anything added here —
 * or arriving in an imported file — after it. An added option that nobody ticks is not
 * an answer and is not kept: untick it and it goes, which is also how a typo is undone.
 */
function multiInput(id, spec, value, onValue) {
  let cur = A.selected(value);
  const extra = cur.filter((v) => !spec.options.includes(v));
  const order = () => [...spec.options, ...extra.filter((v) => cur.includes(v))];
  const group = h('div', { class: 'pills', role: 'group', 'aria-labelledby': `${id}-label`, id });

  const emit = () => onValue(order().filter((o) => cur.includes(o)));
  const toggle = (opt) => {
    const goes = cur.includes(opt) && extra.includes(opt); // unticking an added option removes it
    cur = cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt];
    if (goes) extra.splice(extra.indexOf(opt), 1);
    draw(); emit();
    if (goes) box.focus(); // its pill has gone; don't drop focus to the page
  };

  const box = h('input', {
    type: 'text', class: 'pill-add', placeholder: 'Add another…', 'aria-label': 'Add an option not in the list',
    onKeyDown: (e) => {
      if (e.key === 'Enter') { e.preventDefault(); add(true); }
      if (e.key === 'Escape') { e.preventDefault(); box.value = ''; }
    },
    onBlur: () => add(false),
  });

  /** Take what is typed as an option and tick it. Matching one already offered just ticks it. */
  function add(keepFocus) {
    const typed = box.value.trim();
    box.value = '';
    if (!typed) return;
    const known = order().find((o) => o.toLowerCase() === typed.toLowerCase());
    const opt = known || typed;
    if (!known) extra.push(opt);
    if (!cur.includes(opt)) cur = [...cur, opt];
    draw(); emit();
    if (keepFocus) box.focus();
  }

  /**
   * Pills for the options there are now, reusing the elements already on screen. Rebuilding
   * them wholesale would be simpler, but a pill clicked while the box still holds text is
   * destroyed by the blur that commits it, and the click never lands.
   */
  function draw() {
    const have = new Map([...group.querySelectorAll('.pill')].map((p) => [p.dataset.v, p]));
    for (const opt of order()) {
      const pill = have.get(opt) || h('button', { type: 'button', class: 'pill', 'data-v': opt, onClick: () => toggle(opt) }, opt);
      pill.setAttribute('aria-pressed', String(cur.includes(opt)));
      group.insertBefore(pill, box); // already there: moves it into place
      have.delete(opt);
    }
    for (const gone of have.values()) gone.remove();
  }

  group.append(box);
  draw();
  return group;
}

function gridEditor(section, grid, value, onValue) {
  const rows = (Array.isArray(value) ? value : []).map((r) => ({ ...r }));
  const list = h('div', { class: 'records' });
  const commit = () => onValue(rows.map((r) => ({ ...r })));
  const firstKey = grid.columns[0].key;

  const titleOf = (row, i) => {
    const v = A.choiceText(row[firstKey]);
    return v.trim() ? v : `${grid.columns[0].label} ${i + 1}`;
  };

  function card(row, i) {
    const specs = rowSpecs(grid, row);
    const preset = !!grid.presets[row[firstKey]];
    const title = h('span', { class: 'record-title' }, titleOf(row, i));
    const fields = grid.columns.map((c, ci) => {
      if (ci === 0 && preset) return null; // preset label is the card title
      const id = `g-${section.key}-${grid.key}-${i}-${c.key}`;
      const spec = specs[ci];
      return h('div', { class: `field ${spec.long ? 'long' : ''} ${spec.kind === 'id' ? 'compact' : ''}` },
        h('label', { class: 'field-label', for: id, id: `${id}-label` }, c.label),
        inputFor(id, spec, row[c.key], (v) => {
          row[c.key] = v;
          if (ci === 0) title.textContent = titleOf(row, i);
          commit();
        }));
    });
    return h('article', { class: 'record' },
      h('header', { class: 'record-head' }, title,
        h('button', {
          type: 'button', class: 'btn ghost small', 'aria-label': `Remove ${titleOf(row, i)}`,
          onClick: () => {
            if (A.isFilled({ kind: 'grid', item: grid }, [row]) && !confirm(`Remove “${titleOf(row, i)}”?`)) return;
            rows.splice(i, 1); commit(); redraw();
          },
        }, 'Remove')),
      h('div', { class: 'record-fields' }, fields));
  }
  function redraw() {
    list.replaceChildren(...(rows.length ? rows.map(card) : [h('p', { class: 'muted small empty' }, 'No entries yet.')]));
    autosize(list);
  }
  redraw();
  return h('div', { class: 'grid-editor' }, list,
    h('button', {
      type: 'button', class: 'btn add',
      onClick: () => {
        rows.push(newRow(grid, rows)); commit(); redraw();
        list.lastElementChild?.querySelector('textarea, input, button.pill')?.focus();
      },
    }, '+ Add ', grid.idColumn >= 0 ? 'another' : 'row'));
}

async function importInto(draft, tpl, file) {
  if (!file) return;
  try {
    const doc = A.parseDocument(await file.text());
    const st = V.readStamp(doc);
    const key = needKey(draft, tpl);
    const sameNeed = hasLineage(draft, st.lineage) || (key && key === needKey({ templateId: doc.template.id || tpl.id, answers: doc.answers }, tpl));
    if (sameNeed && hasContent(tpl, draft)) return startMerges([{ draftId: draft.id, doc, name: file.name }]);
    if (doc.template.id && doc.template.id !== tpl.id && !confirm(`This file was made with “${doc.template.title || doc.template.id}”, not “${tpl.title}”. Load matching answers anyway?`)) return;
    if (hasContent(tpl, draft) && !confirm('Replace the answers in this questionnaire with the ones in this file? The current answers are kept as a version first.')) return;
    if (hasContent(tpl, draft) && !readVersions(draft.id).some((v) => v.hash === currentHash(tpl, draft))) {
      addVersion(tpl, draft, { source: 'saved', note: `Before loading ${file.name}` });
    }
    draft.answers = doc.answers;
    saveDraft(draft, true, tpl.version);
    const v = addVersion(tpl, draft, { source: 'received', by: st.by || doc.meta?.submitted_by?.name || '', note: `Loaded from ${file.name}`, at: st.at || null });
    toast(v ? `Answers loaded and saved as ${revLabel(v)}` : 'Answers loaded');
    route();
  } catch (e) { toast(e.message, 'error'); }
}

function copyLink(tpl) {
  const url = `${location.origin}${location.pathname}?template=${encodeURIComponent(tpl.id)}`;
  navigator.clipboard?.writeText(url).then(() => toast('Link copied'), () => prompt('Copy this link:', url));
}

// ---------------------------------------------------------------- export menu

/** `<project>-<need id or number>-questionnaire.yaml` — identifying, not `questionnaire-2.yaml`. */
function needFileName(tpl, answers, n) {
  const sc = A.scope(tpl, answers, n);
  const at = (key) => {
    for (const s of tpl.sections) {
      const sl = s.slots.find((x) => x.key === key);
      if (sl) return String(A.choiceText(A.getValue(sc, s, sl)) || '').trim();
    }
    return '';
  };
  // Keep identifiers legible — NEED-1 should stay NEED-1, not become need_1.
  const safe = (x) => String(x).trim().replace(/[^A-Za-z0-9.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  const parts = [at('project_id') || at('project'), at('need_id') || `${tpl.repeat?.label || 'need'}-${n + 1}`];
  return `${parts.map(safe).filter(Boolean).join('-')}-questionnaire.yaml`;
}

function exportMenu(get) {
  const fileBase = () => {
    const { tpl, draft, answers } = get();
    // A renamed questionnaire names its own file; otherwise fall back to the first answer.
    const name = draft?.title?.trim() || firstAnswerText(tpl, answers);
    return [tpl.id, name ? slug(name).slice(0, 40) : null, new Date().toISOString().slice(0, 10)].filter(Boolean).join('-');
  };
  const run = (fmt) => {
    const { tpl, answers, meta, need, draft } = get();
    // A file that leaves as YAML or JSON may come back edited, so it says which version it is.
    const stamp = draft && ['yaml', 'json', 'copy'].includes(fmt) ? revisionMeta(tpl, draft, true) : {};
    const doc = A.buildDocument(tpl, answers, { ...meta, ...stamp });
    if (fmt === 'yaml') download(`${fileBase()}.yaml`, A.toYAML(doc), 'application/yaml');
    if (fmt === 'json') download(`${fileBase()}.json`, A.toJSON(doc), 'application/json');
    if (fmt === 'md') download(`${fileBase()}.md`, A.toMarkdown(tpl, answers, meta), 'text/markdown');
    // The need you are working on, on its own.
    if (fmt === 'questionnaire-need' && need != null) {
      download(needFileName(tpl, answers, need), A.toQuestionnaireYAML(tpl, answers, need), 'application/yaml');
    }
    if (fmt === 'questionnaire') {
      // One YAML document per need, `---` separated: splits into conformant files.
      const n = A.needCount(tpl, answers);
      const docs = n > 1
        ? Array.from({ length: n }, (_, i) => A.toQuestionnaireYAML(tpl, answers, i)).join('---\n')
        : A.toQuestionnaireYAML(tpl, answers, n ? 0 : null);
      download(`${fileBase()}-questionnaire.yaml`, docs, 'application/yaml');
    }
    if (fmt === 'copy') navigator.clipboard?.writeText(A.toYAML(doc)).then(() => toast('YAML copied to clipboard'));
  };
  const close = (e) => e.target.closest('details')?.removeAttribute('open');
  return h('details', { class: 'menu' },
    h('summary', { class: 'btn ghost' }, 'Export ▾'),
    h('div', { class: 'menu-list' },
      [
        get().need != null ? ['questionnaire-need', `questionnaire.yaml — this ${get().tpl.repeat?.label || 'need'} only`] : null,
        ['questionnaire', `questionnaire.yaml — ${A.needCount(get().tpl, get().answers) > 1 ? 'all needs' : 'for the DRS agent'}`],
        ['yaml', 'YAML (.yaml) — reopens in this app'],
        ['md', 'Markdown — filled template (.md)'],
        ['json', 'JSON (.json)'],
        ['copy', 'Copy YAML to clipboard'],
      ].filter(Boolean)
        .map(([k, label]) => h('button', { type: 'button', class: 'menu-item', onClick: (e) => { run(k); close(e); } }, label))));
}

document.addEventListener('click', (e) => {
  document.querySelectorAll('details.menu[open]').forEach((d) => { if (!d.contains(e.target)) d.removeAttribute('open'); });
});

// ---------------------------------------------------------------- review / document view

/** Per-need banner on the review document: warnings, and its own hand-off file. */
function needHeader(tpl, answers, n, editBase, onNeed) {
  const warn = A.needWarnings(tpl, answers, n);
  const ordinal = `${cap1(tpl.repeat.label)} ${n + 1}`;
  const label = needLabel(tpl, answers, n);
  return h('section', { class: 'need-head' },
    h('div', { class: 'need-head-row' },
      h('h2', {}, label || ordinal),
      onNeed ? h('button', { class: 'btn small', type: 'button', onClick: () => onNeed(n) }, 'questionnaire.yaml') : null),
    label ? h('p', { class: 'muted small' }, ordinal) : null,
    warn.length ? h('ul', { class: 'need-warnings' }, warn.map((w) => h('li', {}, w))) : null);
}

function renderDraftReview(draft, tpl) {
  const base = `#/q/${encodeURIComponent(draft.id)}`;
  const prog = A.progress(tpl, draft.answers);
  const done = prog.reduce((a, p) => a + p.done, 0), total = prog.reduce((a, p) => a + p.total, 0);
  const actions = [
    h('a', { class: 'btn', href: base }, '← Keep editing'),
    h('a', { class: 'btn ghost', href: `${base}/versions` }, versionsButtonLabel(draft)),
    exportMenu(() => ({ tpl, draft, answers: draft.answers, meta: {} })),
    h('button', { class: 'btn primary', type: 'button', onClick: () => openSendDialog(draft, tpl) }, 'Send your answers'),
  ];
  const banner = done < total
    ? h('p', { class: 'note' }, `${total - done} of ${total} questions are still open. You can send your answers anyway; open items stay visible as unresolved.`)
    : null;
  const needs = A.needCount(tpl, draft.answers);
  const subtitle = [tpl.title, needs ? `${needs} ${tpl.repeat.label}${needs === 1 ? '' : 's'}` : null,
    `${done} of ${total} answered`, draft.updatedAt ? `last saved ${fmtTime(draft.updatedAt)}` : null].filter(Boolean).join(' · ');
  if (tpl.repeat) {
    actions.splice(1, 0, h('button', {
      class: 'btn ghost', type: 'button',
      onClick: () => { A.addNeed(tpl, draft.answers); saveDraft(draft, true, tpl.version); route(); },
    }, `+ Add ${tpl.repeat.label}`));
  }
  const onNeed = (n) => download(needFileName(tpl, draft.answers, n), A.toQuestionnaireYAML(tpl, draft.answers, n), 'application/yaml');
  mount(docView({ tpl, answers: draft.answers, title: labelFor(draft, tpl), status: 'Your answers', subtitle, actions, banner, editBase: base, onNeed }));
}

function renderOpened() {
  const { doc, tpl, name } = state.opened;
  const meta = doc.meta || {};
  const who = meta.submitted_by ? [meta.submitted_by.name, meta.submitted_by.email].filter(Boolean).join(' · ') : '';
  const when = meta.submitted_at || meta.exported_at;
  const title = (tpl && docLabel(tpl, doc.answers)) || doc.template.title || 'Answers';
  const subtitle = [tpl?.title || doc.template.title, who && `From ${who}`, when && fmtTime(when), name]
    .filter(Boolean).join(' · ');
  const actions = [
    h('a', { class: 'btn', href: '#/' }, '← Back'),
  ];
  if (tpl) {
    actions.push(exportMenu(() => ({ tpl, answers: doc.answers, meta })));
    actions.push(h('button', {
      class: 'btn primary', type: 'button',
      onClick: () => {
        // Always a new questionnaire, so opening someone's file never touches your own.
        const d = createDraft(tpl.id, JSON.parse(JSON.stringify(doc.answers)));
        d.version = tpl.version;
        const st = V.readStamp(doc);
        if (st.lineage && !findByLineage(st.lineage)) { d.lineage = st.lineage; seedVersions(tpl, d, doc); }
        saveDraft(d, true);
        location.hash = `#/q/${encodeURIComponent(d.id)}`;
      },
    }, 'Edit a copy'));
  } else {
    actions.push(h('button', { class: 'btn', type: 'button', onClick: () => download(name, A.toYAML(doc)) }, 'Download'));
  }

  let banner = null;
  const st = V.readStamp(doc);
  const mine = tpl ? findSameNeed(st.lineage, doc.template.id || tpl.id, doc.answers) : null;
  const sameAsMine = mine && mine.templateId === tpl.id && currentHash(tpl, mine) === V.fingerprint(normAnswers(tpl, doc.answers));
  if (sameAsMine) {
    banner = h('div', { class: 'note merge-offer' },
      h('div', { class: 'merge-offer-head' },
        h('p', {}, 'This file is the same as ', h('strong', {}, labelFor(mine, tpl)), ', saved in this browser.'),
        h('a', { class: 'btn small', href: `#/q/${encodeURIComponent(mine.id)}` }, 'Open yours')),
      h('p', { class: 'merge-offer-hint' }, 'The answers match yours exactly, so there is nothing to merge.'));
  } else if (mine && mine.templateId === tpl.id) {
    banner = h('div', { class: 'note merge-offer' },
      h('div', { class: 'merge-offer-head' },
        h('p', {}, 'This file is another version of ', h('strong', {}, labelFor(mine, tpl)), ', saved in this browser.'),
        h('button', { class: 'btn small primary', type: 'button', onClick: () => startMerges([{ draftId: mine.id, doc, name }]) }, 'Merge as new version')),
      h('p', { class: 'merge-offer-hint' }, 'This goes through the differences question by question for you to decide what to keep and what not to. Then it is saved as a new version. Your answers and the file are both kept in Versions first, so nothing is lost. To keep the file as a separate need instead, use Edit a copy.'));
  } else if (tpl && listDrafts(tpl.id).length) {
    const pick = h('select', { class: 'input', 'aria-label': 'Need this file is a version of' },
      h('option', { value: '' }, 'Choose a need…'),
      listDrafts(tpl.id).map((x) => h('option', { value: x.id }, clip(labelFor(x, tpl), 70))));
    const go = h('button', { class: 'btn small', type: 'button', disabled: true,
      onClick: () => pick.value && startMerges([{ draftId: pick.value, doc, name }]) }, 'Merge as new version');
    pick.addEventListener('change', () => { go.disabled = !pick.value; });
    banner = h('div', { class: 'note merge-offer merge-pick-need' },
      h('div', { class: 'merge-offer-head' },
        h('p', {}, 'Is this a version of a need you have? ', pick), go),
      h('p', { class: 'merge-offer-hint' }, 'The file does not name a need saved in this browser, for example because its need ID was changed. If you know which need it is, choose it to merge the file as a new version of it. Otherwise use Edit a copy to keep it as a separate need.'));
  } else if (!tpl) banner = h('p', { class: 'note' }, `The template “${doc.template.id || 'unknown'}” is not available here, so answers are shown as recorded.`);
  else if (doc.template.version && doc.template.version !== tpl.version) banner = h('p', { class: 'note' }, 'These answers were made with an earlier version of the template. Answers are matched by question; anything that no longer matches is listed at the end.');

  mount(tpl
    ? docView({ tpl, answers: doc.answers, title, status: 'Answers file', subtitle, actions, banner })
    : h('div', { class: 'page narrow doc' }, docHeader(title, 'Answers file', subtitle, actions), banner, genericValue(doc.answers)));
}

function docHeader(title, status, subtitle, actions) {
  // So a bookmark, a tab and a printed page carry the need, not the app name.
  document.title = [title, state.config.title].filter(Boolean).join(' · ');
  return h('header', { class: 'doc-head' },
    h('div', {}, h('p', { class: 'eyebrow' }, status), h('h1', { tabindex: '-1' }, title), subtitle ? h('p', { class: 'muted small' }, subtitle) : null),
    h('div', { class: 'doc-actions' }, actions));
}

function docView({ tpl, answers, title, status, subtitle, actions, banner, editBase, onNeed }) {
  const sections = [];
  let lastNeed;
  for (const st of A.flow(tpl, answers)) {
    if (st.need !== lastNeed) {
      lastNeed = st.need;
      if (st.need != null) sections.push(needHeader(tpl, answers, st.need, editBase, onNeed));
    }
    if (!st.section.slots.length) continue;
    const src = A.scope(tpl, answers, st.need);
    sections.push(h('section', { class: 'doc-section' },
      h('div', { class: 'doc-section-head' }, h('h2', {}, st.section.title),
        editBase ? h('a', { class: 'small', href: `${editBase}/${st.index}${st.need == null ? '' : `/${st.need}`}` }, 'Edit') : null),
      st.section.items.map((it) => reviewItem(st.section, it, src)).filter(Boolean)));
  }
  const extra = A.unknownAnswers(tpl, answers);
  if (Object.keys(extra).length) sections.push(h('section', { class: 'doc-section' }, h('h2', {}, 'Other answers'), genericValue(extra)));
  return h('div', { class: 'page narrow doc' }, docHeader(title, status, subtitle, actions), banner, sections);
}

const unanswered = () => h('span', { class: 'unanswered' }, 'Not answered');

function valueNode(v) {
  if (v && typeof v === 'object' && 'choice' in v) {
    if (!A.filledCell(v)) return unanswered();
    return h('span', {}, v.choice ? h('span', { class: 'tag' }, v.choice) : null, v.note ? h('span', { class: 'pre' }, ' ', v.note) : null);
  }
  const s = String(v ?? '');
  return s.trim() ? h('span', { class: 'pre' }, s) : unanswered();
}

function choiceValueNode(spec, v) {
  if (spec?.kind === 'choice' && typeof v === 'string' && v) return h('span', { class: 'tag' }, v);
  if (spec?.kind === 'multi') {
    const on = A.selected(v);
    return on.length ? h('span', { class: 'tags' }, on.map((x) => h('span', { class: 'tag' }, x))) : unanswered();
  }
  return valueNode(v);
}

function reviewItem(s, it, answers) {
  const slot = (key) => s.slots.find((x) => x.key === key);
  if (it.type === 'subheading') return h('h3', {}, plain(it.text));
  const dl = (pairs) => h('dl', { class: 'answers' }, pairs.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
  if (it.type === 'field') return dl([[h('span', {}, ...withId(it.key, it.label)), choiceValueNode(it.input, A.getValue(answers, s, slot(it.key)))]]);
  if (it.type === 'kv') return dl(it.rows.map((r) => (r.field ? [h('span', {}, ...withId(r.field.key, r.label ? plain(r.label) : r.field.label)), choiceValueNode(r.field.input, A.getValue(answers, s, slot(r.field.key)))] : [plain(r.label), md(r.value)])));
  if (it.type === 'checklist') {
    const v = A.getValue(answers, s, slot(it.key));
    return h('div', {},
      it.label ? h('div', { class: 'review-qlabel' }, ...withId(it.key, it.label)) : null,
      h('ul', { class: 'checks' }, it.options.map((o) => h('li', { class: v[o.key] ? 'on' : '' }, v[o.key] ? '☑ ' : '☐ ', md(o.label)))));
  }
  if (it.type === 'grid') {
    const sl = slot(it.key);
    const rows = A.getValue(answers, s, sl);
    if (!A.isFilled(sl, rows)) return h('p', {}, unanswered());
    const firstKey = it.columns[0].key;
    return h('div', { class: 'review-records' },
      rows.map((row, i) => {
        const specs = rowSpecs(it, row);
        return h('article', { class: 'record' },
          h('header', { class: 'record-head' }, h('span', { class: 'record-title' }, A.choiceText(row[firstKey]) || `${it.columns[0].label} ${i + 1}`)),
          dl(it.columns.slice(1).map((c, ci) => [c.label, choiceValueNode(specs[ci + 1], row[c.key])])));
      }));
  }
  return null;
}

function genericValue(v) {
  if (Array.isArray(v)) return h('div', { class: 'review-records' }, v.map((x, i) => h('article', { class: 'record' }, h('header', { class: 'record-head' }, h('span', { class: 'record-title' }, `#${i + 1}`)), genericValue(x))));
  if (v && typeof v === 'object') return h('dl', { class: 'answers' }, Object.entries(v).map(([k, x]) => [h('dt', {}, k.replace(/_/g, ' ')), h('dd', {}, x && typeof x === 'object' && !('choice' in x) ? genericValue(x) : valueNode(x))]));
  return valueNode(v);
}

// ---------------------------------------------------------------- versions
//
// A need goes out to stakeholders as a file and comes back edited, sometimes after you
// have changed it too. With no server, two things make that tractable: every exported
// file carries a stamp (`meta.revision`) saying which version it is and which it came
// from, and this browser keeps the answers of each version under `ipreq.v.<draft id>`.
// An edit that comes back is then compared with the version both sides started from,
// question by question, so only the questions changed on both sides need a decision.

const VPREFIX = 'ipreq.v.';
/** The highest version number ever given, so a deleted number is never handed out again. */
const VTOP = 'ipreq.vtop.';
const MERGE_HELP_KEY = 'ipreq.mergehelp';
const ME_KEY = 'ipreq.me';
const myName = () => store.get(ME_KEY) || '';
/** The need's identity across browsers and people: its own id, unless it arrived with one. */
const lineageOf = (d) => d.lineage || d.id;

function readVersions(id) {
  try { const v = JSON.parse(store.get(VPREFIX + id) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function writeVersions(id, list) {
  if (store.set(VPREFIX + id, JSON.stringify(list))) return true;
  toast('This browser has no room to keep another version. Export a backup, then delete captures you no longer need.', 'error');
  return false;
}

/** Answers in the shape a file holds them, so a version and an export fingerprint alike. */
const normAnswers = (tpl, answers) => A.normalizeAnswers(tpl, JSON.parse(JSON.stringify(answers || {})));
const currentHash = (tpl, draft) => V.fingerprint(normAnswers(tpl, draft.answers));
/** The newest numbered version: what the next one follows from. */
const latestOf = (list) => list.reduce((best, v) => (v.rev != null && (!best || v.rev > best.rev) ? v : best), null);
const nextRev = (id, list = readVersions(id)) => Math.max(latestOf(list)?.rev || 0, Number(store.get(VTOP + id)) || 0) + 1;
const revLabel = (v) => (v.rev != null ? `v${v.rev}` : 'Earlier');
const shortHash = (x) => String(x || '').slice(0, 8);

function versionsButtonLabel(draft) {
  const n = readVersions(draft.id).length;
  return n ? `Versions (${n})` : 'Versions';
}

const hasLineage = (d, lineage) => !!lineage && (lineageOf(d) === lineage || (d.aliases || []).includes(lineage));

function findByLineage(lineage) {
  if (!lineage) return null;
  return listDrafts().find((d) => hasLineage(d, lineage)) || null; // newest saved first
}

/**
 * The need IDs a capture carries, with its template: what makes two unstamped copies the same
 * need. A capture with no need ID has no such identity, and is never matched by it.
 */
/** NEED-2, NEED_02, need 2 and NEED2 are one ID: case, separators and leading zeros are ignored. */
const normNeedId = (x) => String(x || '').toUpperCase().replace(/[\s_\-]+/g, '').replace(/(^|\D)0+(?=\d)/g, '$1');

function needKey(d, tpl) {
  if (!tpl || !d?.answers) return null;
  const n = A.needCount(tpl, d.answers);
  const ids = new Set();
  for (let i = 0; i < (n || 1); i++) {
    const id = normNeedId(answerAt(tpl, d.answers, n ? i : null, 'need_id'));
    if (id) ids.add(id);
  }
  return ids.size ? `${d.templateId}::${[...ids].sort().join('|')}` : null;
}

/** The capture here that a file or copy is a version of: by its stamp first, then by need ID. */
function findSameNeed(lineage, templateId, answers, except = null) {
  const drafts = listDrafts().filter((d) => d.id !== except);
  const byStamp = lineage ? drafts.find((d) => hasLineage(d, lineage)) : null;
  if (byStamp) return byStamp;
  const key = needKey({ templateId, answers }, tplIfLoaded(templateId));
  return key ? drafts.find((d) => needKey(d, tplIfLoaded(d.templateId)) === key) || null : null;
}

/**
 * An incoming copy is kept as a version the moment it arrives — before any merge is decided,
 * so cancelling the merge still leaves it in the list. Your answers as they were are kept first.
 */
function recordIncoming(tpl, draft, { doc, name }) {
  const theirs = normAnswers(tpl, doc.answers);
  const hash = V.fingerprint(theirs);
  const same = hash === currentHash(tpl, draft);
  const have = readVersions(draft.id).find((v) => v.hash === hash && v.answers);
  if (have) return { version: have, knownBefore: true, same };
  // The same answers as yours: one version, not a copy of yours and then the file.
  if (!same && hasContent(tpl, draft) && !readVersions(draft.id).some((v) => v.hash === currentHash(tpl, draft))) {
    addVersion(tpl, draft, { source: 'saved', note: `Before importing ${name}` });
  }
  const st = V.readStamp(doc);
  const base = V.findBase(st, readVersions(draft.id));
  const version = addVersion(tpl, draft, {
    source: 'received', answers: theirs, dedupe: false, parent: base?.hash || null,
    by: st.by || (st.editedOutside ? '' : doc.meta?.submitted_by?.name) || '',
    note: [st.note, same ? `Imported from ${name}, the same as your answers` : `Imported from ${name}`].filter(Boolean).join(' · '),
    at: st.at || null, theirRev: st.rev,
  });
  return { version, knownBefore: false, same };
}

/** Keep the current answers (or `answers`) as a new numbered version. Unchanged answers are not repeated. */
function addVersion(tpl, draft, { source, note = '', by = myName(), answers = null, parent, at = null, theirRev = null, dedupe = true } = {}) {
  const list = readVersions(draft.id);
  const ans = answers ? JSON.parse(JSON.stringify(answers)) : normAnswers(tpl, draft.answers);
  const hash = V.fingerprint(ans);
  const last = latestOf(list);
  if (dedupe && last && last.hash === hash) return last;
  const v = {
    rev: nextRev(draft.id, list), hash, parent: parent === undefined ? (last?.hash || null) : parent,
    by, at: at || new Date().toISOString(), note, source, answers: ans,
  };
  if (theirRev != null) v.their_rev = theirRev;
  list.push(v);
  return writeVersions(draft.id, list) ? v : null;
}

/**
 * `meta.revision` and `meta.history` for a file about to leave. With `record`, answers
 * not yet kept as a version become one, so a file sent out can always be merged back.
 */
function revisionMeta(tpl, draft, record) {
  const lineage = lineageOf(draft);
  const hash = currentHash(tpl, draft);
  let list = readVersions(draft.id);
  let v = [...list].reverse().find((x) => x.hash === hash && x.rev != null) || null;
  if (!v && record) { v = addVersion(tpl, draft, { source: 'exported', note: 'Exported' }); list = readVersions(draft.id); }
  if (!v) {
    const last = latestOf(list);
    return { revision: { lineage, rev: null, hash, ...(last ? { parent: last.hash } : {}) }, history: V.historyStamp(list, hash) };
  }
  return { revision: V.revisionStamp(lineage, v), history: V.historyStamp(list.filter((x) => x.rev != null && x.rev < v.rev), v.hash) };
}

/** A bundle entry is stamped too, but a backup is not a hand-off: no version is recorded for it. */
function stampBundleDocument(doc, tpl, draft) {
  Object.assign(doc.meta, revisionMeta(tpl, draft, false));
  return doc;
}

/** A capture that arrived as a stamped file starts its list with what the file says about itself. */
function seedVersions(tpl, draft, doc) {
  const st = V.readStamp(doc);
  if (!st.lineage || readVersions(draft.id).length) return;
  const list = (Array.isArray(doc.meta.history) ? doc.meta.history : []).filter((x) => x && x.hash).map((x) => ({
    rev: Number.isFinite(Number(x.rev)) ? Number(x.rev) : null, hash: String(x.hash), parent: null,
    by: x.by || '', at: x.at || null, note: x.note || '', source: 'history', answers: null,
  }));
  const r = doc.meta.revision;
  if (st.editedOutside) {
    list.push({ rev: r.rev ?? null, hash: r.hash, parent: r.parent || null, by: r.by || '', at: r.at || null, note: r.note || '', source: 'history', answers: null });
  } else {
    const answers = normAnswers(tpl, doc.answers);
    list.push({ rev: r.rev ?? null, hash: V.fingerprint(answers), parent: r.parent || null, by: r.by || '', at: r.at || doc.meta.exported_at || new Date().toISOString(), note: r.note || '', source: 'received', answers });
  }
  writeVersions(draft.id, list);
}

const SOURCE_LABEL = {
  saved: 'Saved here', exported: 'Exported', received: 'Received', merged: 'Merged',
  restored: 'Restored', added: 'Earlier copy', history: 'From the file’s history',
};

/** Where in the questionnaire a path points, and how to show it. */
function questionAt(tpl, path) {
  const inNeed = typeof path[1] === 'number';
  const [secKey, slotKey] = inNeed ? [path[2], path[3]] : [path[0], path[1]];
  const section = tpl.sections.find((x) => x.key === secKey) || null;
  const slot = section?.slots.find((x) => x.key === slotKey) || null;
  const label = slot ? plain(slot.item.label || slot.item.question || slotKey) : String(slotKey ?? secKey);
  return { section, slot, label, key: slotKey ?? secKey, need: inNeed ? path[1] : null };
}

function pathHeading(tpl, answers, path) {
  const q = questionAt(tpl, path);
  const where = q.need != null
    ? `${cap1(tpl.repeat?.label || 'need')} ${q.need + 1}${needLabel(tpl, answers, q.need) ? ` · ${clip(needLabel(tpl, answers, q.need), 48)}` : ''}`
    : (q.section?.title || '');
  return h('div', { class: 'merge-q' },
    where ? h('p', { class: 'small muted merge-where' }, where) : null,
    h('h3', {}, ...withId(q.key, q.label)));
}

/** An answer as one line of text, whatever its shape, for comparing and merging. */
function answerText(slot, v) {
  if (V.isEmpty(v)) return '';
  if (slot?.kind === 'checklist') return (slot.item.options || []).filter((o) => v?.[o.key]).map((o) => plain(o.label)).join('; ');
  if (slot?.kind === 'grid' && Array.isArray(v)) {
    return v.filter((r) => !V.isEmpty(r)).map((r) => (slot.item.columns || [])
      .map((c) => [plain(c.label), A.choiceText(r[c.key])]).filter(([, x]) => String(x).trim())
      .map(([l, x]) => `${l}: ${x}`).join(' · ')).join('\n');
  }
  if (v && typeof v === 'object' && !Array.isArray(v) && !('choice' in v)) return JSON.stringify(v);
  return String(A.choiceText(v));
}
const answerBox = (text) => (text ? h('div', { class: 'pre' }, text) : unanswered());

function diffNode(before, after) {
  return h('p', { class: 'diff pre' }, V.wordDiff(before, after).map((r) => (r.op === '=' ? r.text
    : h(r.op === '-' ? 'del' : 'ins', { class: r.op === '-' ? 'diff-del' : 'diff-ins' }, r.text))));
}

// ---- the Versions page

function renderVersions(draft, tpl, compareHash) {
  const base = `#/q/${encodeURIComponent(draft.id)}`;
  const list = readVersions(draft.id);
  const cur = normAnswers(tpl, draft.answers);
  const curHash = V.fingerprint(cur);
  if (compareHash) {
    const v = list.find((x) => x.hash === compareHash && x.answers);
    if (v) return renderCompare(draft, tpl, v, cur);
  }

  const fileInput = (id, onFiles, multiple) => h('input', {
    type: 'file', accept: '.yaml,.yml,.json', class: 'visually-hidden', id, multiple: multiple || null,
    onChange: (e) => { const files = [...e.target.files]; e.target.value = ''; onFiles(files); },
  });
  const actions = [
    h('a', { class: 'btn', href: `${base}/review` }, '← Review'),
    h('button', { class: 'btn', type: 'button', onClick: () => openSaveVersionDialog(tpl, draft, () => route()) }, 'Save a version…'),
    h('details', { class: 'menu' },
      h('summary', { class: 'btn' }, 'From a file ▾'),
      h('div', { class: 'menu-list' },
        h('label', { class: 'menu-item', for: 'merge-file' }, 'Merge someone’s edit…'),
        h('label', { class: 'menu-item', for: 'older-file' }, 'Add an older file as an earlier version…'))),
    fileInput('merge-file', (files) => mergeFromFile(tpl, draft, files[0])),
    fileInput('older-file', (files) => addOlderFiles(tpl, draft, files), true),
  ];

  const byPrev = new Map(list.filter((v) => v.answers).map((v) => [v.hash, v]));
  const ordered = list.slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')) || (b.rev ?? -1) - (a.rev ?? -1));
  const latest = latestOf(list);

  const rows = ordered.map((v) => {
    const isCur = v.hash === curHash && v.answers;
    const prev = v.parent && byPrev.get(v.parent);
    const changed = prev && v.answers ? V.changedPaths(prev.answers, v.answers).length : null;
    const who = [v.by, v.their_rev != null ? `their v${v.their_rev}` : null].filter(Boolean).join(' · ');
    return h('li', { class: `ver-row${isCur ? ' current' : ''}${v.answers ? '' : ' muted'}` },
      h('div', { class: 'ver-rev' }, revLabel(v)),
      h('div', { class: 'ver-main' },
        h('div', { class: 'ver-line' },
          who ? h('strong', {}, who) : null,
          v.at ? h('span', { class: 'small muted' }, fmtTime(v.at)) : null,
          h('span', { class: `ver-chip ver-${v.source}` }, SOURCE_LABEL[v.source] || v.source)),
        v.note ? h('p', { class: 'ver-note' }, v.note) : null,
        h('p', { class: 'small muted mono' }, shortHash(v.hash),
          changed != null ? ` · ${changed} question${changed === 1 ? '' : 's'} changed from ${revLabel(prev)}` : '',
          v.answers ? '' : ' · its answers are not in this browser')),
      h('div', { class: 'ver-actions' },
        isCur ? h('span', { class: 'ver-current' }, 'Current') : null,
        !isCur && v.answers ? [
          h('a', { class: 'btn small', href: `${base}/versions/${encodeURIComponent(v.hash)}` }, 'Compare with current'),
          h('button', { class: 'btn small', type: 'button', onClick: () => restoreVersion(tpl, draft, v) }, 'Restore'),
        ] : null,
        h('button', { class: 'btn small danger', type: 'button', 'aria-label': `Delete ${revLabel(v)}`, onClick: () => deleteVersion(draft, v) }, 'Delete')));
  });

  const dirty = !list.some((v) => v.hash === curHash && v.answers);
  const head = dirty
    ? h('li', { class: 'ver-row unsaved' },
      h('div', { class: 'ver-rev' }, 'Now'),
      h('div', { class: 'ver-main' },
        h('div', { class: 'ver-line' }, h('strong', {}, 'Current answers'), h('span', { class: 'ver-chip' }, 'Not a version yet')),
        h('p', { class: 'ver-note' }, latest ? `Changed since ${revLabel(latest)}. They become a version when you save one, export, or merge an edit.` : 'Nothing is versioned yet. Save a version to make these answers v1, the starting point the others are compared with.')),
      h('div', { class: 'ver-actions' },
        h('button', { class: 'btn small primary', type: 'button', onClick: () => openSaveVersionDialog(tpl, draft, () => route()) }, 'Save a version…')))
    : null;

  mount(h('div', { class: 'page narrow doc' },
    docHeader(labelFor(draft, tpl), 'Versions', `${tpl.title} · ${list.length} version${list.length === 1 ? '' : 's'} kept in this browser`, actions),
    h('p', { class: 'muted small ver-intro' }, 'A version is kept each time you export this questionnaire as YAML or JSON, merge someone’s edit, restore an earlier version, or press Save a version. Exported files say which version they are, so an edited copy that comes back can be merged question by question.'),
    h('ol', { class: 'ver-list' }, head, rows),
    list.length ? null : h('p', { class: 'muted' }, 'No versions yet.')));
}

function renderCompare(draft, tpl, v, cur) {
  const base = `#/q/${encodeURIComponent(draft.id)}`;
  const paths = V.changedPaths(v.answers, cur);
  const items = paths.map((path) => {
    const q = questionAt(tpl, path);
    return h('section', { class: 'merge-row' },
      pathHeading(tpl, cur, path),
      diffNode(answerText(q.slot, V.getPath(v.answers, path)), answerText(q.slot, V.getPath(cur, path))));
  });
  mount(h('div', { class: 'page narrow doc' },
    docHeader(labelFor(draft, tpl), `${revLabel(v)} compared with the current answers`,
      `${paths.length} question${paths.length === 1 ? '' : 's'} differ`,
      [h('a', { class: 'btn', href: `${base}/versions` }, '← Versions'),
        h('button', { class: 'btn', type: 'button', onClick: () => restoreVersion(tpl, draft, v) }, `Restore ${revLabel(v)}`)]),
    h('p', { class: 'muted small' }, 'Text taken out since ', revLabel(v), ' is ', h('del', { class: 'diff-del' }, 'struck through'), '; text added is ', h('ins', { class: 'diff-ins' }, 'marked'), '.'),
    items.length ? items : h('p', { class: 'muted' }, 'No differences.')));
}

function restoreVersion(tpl, draft, v) {
  if (!confirm(`Put the answers of ${revLabel(v)} back? The current answers are kept as a version first, so this can be undone.`)) return;
  if (!readVersions(draft.id).some((x) => x.hash === currentHash(tpl, draft))) addVersion(tpl, draft, { source: 'saved', note: `Before restoring ${revLabel(v)}` });
  draft.answers = JSON.parse(JSON.stringify(v.answers));
  saveDraft(draft, true, tpl.version);
  const nv = addVersion(tpl, draft, { source: 'restored', note: `Restored ${revLabel(v)}` });
  toast(nv ? `Restored ${revLabel(v)} as ${revLabel(nv)}` : `Restored ${revLabel(v)}`);
  goHash(`#/q/${encodeURIComponent(draft.id)}/versions`);
}

/** Takes one version out of the list. Its number is not given out again. */
function deleteVersion(draft, v) {
  const what = v.rev != null ? revLabel(v) : 'this earlier version';
  const warn = [
    `Delete ${what}${v.at ? ` (${fmtTime(v.at)})` : ''}? This cannot be undone.`,
    'The current answers do not change.',
    'A file sent out as this version can still be merged back, but you will be asked which version it started from.',
  ].join('\n\n');
  if (!confirm(warn)) return;
  const list = readVersions(draft.id);
  const i = list.findIndex((x) => x.hash === v.hash && x.rev === v.rev && x.at === v.at);
  if (i < 0) return route();
  const top = Math.max(Number(store.get(VTOP + draft.id)) || 0, ...list.map((x) => x.rev || 0));
  if (top) store.set(VTOP + draft.id, String(top));
  list.splice(i, 1);
  if (list.length) writeVersions(draft.id, list); else store.del(VPREFIX + draft.id);
  toast(`Deleted ${what}`);
  route();
}

/** #1 — keep the answers as they are now, with a note. The first one is where an older capture's history starts. */
function openSaveVersionDialog(tpl, draft, after) {
  flushSave?.();
  const last = latestOf(readVersions(draft.id));
  if (last && last.hash === currentHash(tpl, draft)) return toast(`Nothing has changed since ${revLabel(last)}.`);
  const dlg = h('dialog', { class: 'dialog', 'aria-labelledby': 'ver-title' });
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove(), 0));
  const name = h('input', { class: 'input', id: 'ver-by', type: 'text', value: myName(), autocomplete: 'name' });
  const note = h('textarea', { class: 'input', id: 'ver-note', rows: 2, placeholder: last ? 'What changed, and why' : 'Starting point, before review' });
  const save = () => {
    const by = name.value.trim();
    store.set(ME_KEY, by);
    const v = addVersion(tpl, draft, { source: 'saved', note: note.value.trim() || (last ? '' : 'Starting point'), by });
    close();
    if (v) toast(`Saved as ${revLabel(v)}`);
    after?.();
  };
  dlg.append(h('form', { class: 'dialog-body', method: 'dialog', onSubmit: (e) => { e.preventDefault(); save(); } },
    h('h2', { id: 'ver-title' }, last || nextRev(draft.id) > 1 ? `Save as v${nextRev(draft.id)}` : 'Start versioning: save as v1'),
    h('p', { class: 'small muted' }, last
      ? `Keeps the answers as they are now. ${revLabel(last)} was saved ${fmtTime(last.at)}.`
      : 'Keeps the answers as they are now, as the first version. Later versions, and edits that come back from other people, are compared with it.'),
    h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'ver-by' }, 'Your name'), name,
      h('p', { class: 'small muted' }, 'Remembered in this browser and written into exported files, so others can see who made each version.')),
    h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'ver-note' }, 'Note'), note),
    h('div', { class: 'dialog-actions' },
      h('button', { class: 'btn', type: 'button', onClick: close }, 'Cancel'),
      h('button', { class: 'btn primary', type: 'submit' }, 'Save version'))));
  document.body.append(dlg);
  dlg.showModal();
  note.focus();
}

/** The documents in a file that belong to this capture; a lone document is taken on trust, after asking. */
async function docsForDraft(tpl, draft, file) {
  const docs = A.parseBundle(await file.text());
  const mine = docs.filter((d) => d.meta?.draft?.id === draft.id || V.readStamp(d).lineage === lineageOf(draft));
  if (mine.length) return mine;
  if (docs.length !== 1) throw new Error(`${file.name} holds ${docs.length} questionnaires, and none of them is this one.`);
  const d = docs[0];
  if (d.template?.id && d.template.id !== tpl.id) throw new Error(`${file.name} was made with “${d.template.title || d.template.id}”, not “${tpl.title}”.`);
  const theirs = docLabel(tpl, normAnswers(tpl, d.answers)) || file.name;
  if (!confirm(`${file.name} does not say which capture it belongs to. Use “${theirs}” as a version of “${labelFor(draft, tpl)}”?`)) return [];
  return [d];
}

/** #3 — file an old export under this capture, dated as it was, without touching the current answers. */
async function addOlderFiles(tpl, draft, files) {
  let added = 0;
  const notes = [];
  for (const f of files) {
    let docs;
    try { docs = await docsForDraft(tpl, draft, f); } catch (e) { notes.push(e.message); continue; }
    for (const doc of docs) {
      const answers = normAnswers(tpl, doc.answers);
      const hash = V.fingerprint(answers);
      const list = readVersions(draft.id);
      const dup = list.find((v) => v.hash === hash && v.answers);
      if (dup) { notes.push(`${f.name} has the same answers as ${revLabel(dup)}`); continue; }
      const st = V.readStamp(doc);
      const at = st.at || doc.meta?.submitted_at || doc.meta?.exported_at || doc.meta?.draft?.updated_at || new Date(f.lastModified || Date.now()).toISOString();
      // Known from a file's history but without its answers: this file supplies them.
      const known = list.find((v) => v.hash === hash && !v.answers);
      if (known) { known.answers = answers; known.source = 'added'; if (writeVersions(draft.id, list)) added++; continue; }
      list.push({ rev: null, hash, parent: null, by: st.by || doc.meta?.submitted_by?.name || '', at, note: `Added from ${f.name}`, source: 'added', answers });
      if (writeVersions(draft.id, list)) added++;
    }
  }
  if (added) toast(`${added} earlier version${added === 1 ? '' : 's'} added${notes.length ? ` · ${notes.join(' · ')}` : ''}`);
  else if (notes.length) toast(notes.join(' · '), 'error');
  route();
}

async function mergeFromFile(tpl, draft, file) {
  if (!file) return;
  try {
    const docs = await docsForDraft(tpl, draft, file);
    if (docs.length) startMerges(docs.map((doc) => ({ draftId: draft.id, doc, name: file.name })));
  } catch (e) { toast(e.message, 'error'); }
}

async function startMerges(edits) {
  const ready = [];
  const saved = [];
  for (const e of edits) {
    const draft = readDraft(e.draftId);
    const tpl = draft ? await getTemplate(draft.templateId).catch(() => null) : null;
    if (!tpl) continue;
    const { version, knownBefore, same } = recordIncoming(tpl, draft, e);
    const pm = { ...e, knownBefore, baseHash: undefined, choices: {} };
    if (same) saved.push(`${e.name} is the same as your ${labelFor(draft, tpl)}${version ? ` (${revLabel(version)})` : ''}, nothing to merge`);
    else if (version) saved.push(`${e.name} → ${revLabel(version)} of ${labelFor(draft, tpl)}`);
    if (mergeState(tpl, draft, pm).news) ready.push(pm);
  }
  if (saved.length) toast(saved.length === 1 && saved[0].includes('nothing to merge') ? saved[0] : `Saved as a version: ${saved.join(' · ')}`);
  const [first, ...rest] = ready;
  state.mergeQueue = rest;
  state.pendingMerge = first || null;
  if (first) return goHash(`#/q/${encodeURIComponent(first.draftId)}/merge`);
  // Nothing new to merge: show where the copy went.
  const only = edits.length === 1 ? readDraft(edits[0].draftId) : null;
  goHash(only ? `#/q/${encodeURIComponent(only.id)}/versions` : '#/');
}

function nextMerge() {
  const next = state.mergeQueue.shift();
  if (next) { state.pendingMerge = next; goHash(`#/q/${encodeURIComponent(next.draftId)}/merge`); return true; }
  state.pendingMerge = null;
  return false;
}

// ---- the Merge page

function mergeState(tpl, draft, pm) {
  const st = V.readStamp(pm.doc);
  const mine = normAnswers(tpl, draft.answers);
  const theirs = normAnswers(tpl, pm.doc.answers);
  const theirsHash = V.fingerprint(theirs);
  // Recorded on arrival, the file is in the list now; it can only be its own starting point
  // if it was there before (a version of yours, sent back unchanged).
  const list = readVersions(draft.id).filter((v) => pm.knownBefore || v.hash !== theirsHash);
  const auto = V.findBase(st, list);
  const baseV = pm.baseHash === undefined ? auto : (pm.baseHash ? list.find((v) => v.hash === pm.baseHash) || null : null);
  const rows = V.merge3(baseV?.answers || null, mine, theirs);
  const news = rows.filter((r) => r.status === 'theirs' || r.status === 'conflict').length;
  return { st, list, auto, baseV, mine, theirs, rows, news };
}

function renderMerge(draft, tpl) {
  const base = `#/q/${encodeURIComponent(draft.id)}`;
  const pm = state.pendingMerge;
  if (!pm || pm.draftId !== draft.id) return location.replace(`${base}/versions`);
  const { st, list, auto, baseV, mine, theirs, rows } = mergeState(tpl, draft, pm);
  const who = st.by || (st.editedOutside ? '' : pm.doc.meta?.submitted_by?.name) || '';
  const from = who ? `${who}’s edit` : 'the edit';
  const count = (s) => rows.filter((r) => r.status === s).length;
  const conflicts = count('conflict');
  const news = count('theirs') + conflicts;

  const cancel = () => {
    if (!nextMerge()) goHash(`${base}/versions`);
  };
  const actions = [h('button', { class: 'btn', type: 'button', onClick: cancel }, state.mergeQueue.length ? 'Skip this one' : 'Cancel')];

  const intro = [];
  if (pm.doc.template?.id && pm.doc.template.id !== tpl.id) intro.push(h('p', { class: 'note' }, `This file was made with “${pm.doc.template.title || pm.doc.template.id}”. Answers are matched by question.`));
  if (st.editedOutside) intro.push(h('p', { class: 'note' }, `${pm.name} was changed outside this app after it was exported as v${st.stampedRev ?? '?'}. It is merged as an edit of that version.`));
  if (!auto) {
    const pick = h('select', {
      class: 'input ver-select', id: 'merge-base',
      onChange: (e) => { pm.baseHash = e.target.value; renderMerge(draft, tpl); },
    },
    h('option', { value: '' }, 'I don’t know — show every difference'),
    list.filter((v) => v.answers).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
      .map((v) => h('option', { value: v.hash }, `${revLabel(v)} · ${fmtTime(v.at)}${v.note ? ` · ${clip(v.note, 50)}` : ''}`)));
    pick.value = pm.baseHash || '';
    intro.push(h('div', { class: 'note' },
      h('p', {}, list.some((v) => v.answers)
        ? 'This file does not say which of your versions it was made from, so the app cannot tell who changed what. If you know which version you sent, choose it, and only the questions changed on both sides need a decision.'
        : 'There are no versions of this capture in this browser yet, so the app cannot tell who changed what. Every question that differs is shown; choose the answer to keep for each.'),
      list.some((v) => v.answers) ? h('label', { class: 'field-label', for: 'merge-base' }, 'Version it was made from') : null,
      list.some((v) => v.answers) ? pick : null));
  }

  const helpOpen = store.get(MERGE_HELP_KEY) !== 'closed';
  const legendItem = (tone, chipText, text) => h('li', {}, h('span', { class: `ver-chip chip-${tone}` }, chipText), h('span', {}, text));
  const help = h('details', {
    class: 'merge-help card', open: helpOpen || null,
    onToggle: (e) => store.set(MERGE_HELP_KEY, e.target.open ? 'open' : 'closed'),
  },
  h('summary', {}, 'How merging works'),
  h('p', {}, baseV
    ? ['The app compares three sets of answers: ', h('strong', {}, `${revLabel(baseV)}`), ', the version the file was made from; ', h('strong', {}, 'yours'), ' as they are now; and ', h('strong', {}, `${who ? `${who}’s` : 'the file’s'}`), '. Comparing each side with where it started shows who changed what.']
    : ['The app cannot tell where the file started, so it cannot tell who changed what. Every question that differs is shown for you to decide. If you know which version you sent, choose it above and most questions sort themselves.']),
  h('ul', { class: 'merge-legend' },
    baseV ? legendItem('ok', 'taken in', `Only ${who || 'the file'} changed it. Their answer goes in.`) : null,
    baseV ? legendItem('keep', 'kept', 'Only you changed it, or you both made the same change. Your answer stays.') : null,
    legendItem('warn', 'you choose', `${baseV ? 'You both changed it, differently.' : 'The answers differ.'} Pick Keep yours, Take ${who ? `${who}’s` : 'the file’s'}, or Write a combined answer, which starts with both texts for you to edit. A question you leave alone keeps your answer.`)),
  h('p', { class: 'small muted' }, 'Nothing changes until you press Save the merge at the bottom. Cancel leaves your answers as they are; the file stays in Versions, so you can merge it later.'));

  const choiceOf = (k) => pm.choices[k] ?? 'mine';
  const rowNode = (r) => {
    const k = JSON.stringify(r.path);
    const q = questionAt(tpl, r.path);
    const [b, m, t] = [answerText(q.slot, r.base), answerText(q.slot, r.mine), answerText(q.slot, r.theirs)];
    const chip = {
      theirs: ['ok', `${who || 'Their'} change · taken in`],
      mine: ['keep', 'Your change · kept'],
      both: ['keep', 'Same change on both sides'],
      conflict: ['warn', baseV ? 'Changed on both sides · you choose' : 'Differs · you choose'],
    }[r.status];
    const host = h('section', { class: `merge-row merge-${r.status}` });
    const draw = () => {
      const kids = [h('div', { class: 'merge-row-head' }, pathHeading(tpl, mine, r.path), h('span', { class: `ver-chip chip-${chip[0]}` }, chip[1]))];
      if (r.status !== 'conflict') {
        kids.push(answerBox(r.status === 'theirs' ? t : m));
        if (baseV) kids.push(h('p', { class: 'small muted' }, `Was, in ${revLabel(baseV)}: `, b || 'not answered'));
      } else {
        const c = choiceOf(k);
        const canWrite = (typeof r.mine === 'string' || r.mine == null) && (typeof r.theirs === 'string' || r.theirs == null);
        kids.push(h('div', { class: `merge-cols${baseV ? ' three' : ''}` },
          baseV ? h('div', { class: 'merge-col' }, h('p', { class: 'merge-col-head' }, `${revLabel(baseV)} — where you both started`), answerBox(b)) : null,
          h('div', { class: `merge-col${c === 'mine' ? ' chosen' : ''}` }, h('p', { class: 'merge-col-head' }, 'Yours'), answerBox(m)),
          h('div', { class: `merge-col${c === 'theirs' ? ' chosen' : ''}` }, h('p', { class: 'merge-col-head' }, who ? `${who}’s` : 'In the file'), answerBox(t))));
        const radio = (val, label) => h('label', { class: 'merge-pick' },
          h('input', { type: 'radio', name: `pick-${k}`, value: val, checked: (typeof c === 'object' ? 'write' : c) === val ? true : null,
            onChange: () => { pm.choices[k] = val === 'write' ? { value: typeof c === 'object' ? c.value : [m, t].filter(Boolean).join('\n') } : val; draw(); } }),
          h('span', {}, label));
        kids.push(h('fieldset', { class: 'merge-picks' }, h('legend', { class: 'visually-hidden' }, `Answer to keep for ${q.key}`),
          radio('mine', 'Keep yours'), radio('theirs', who ? `Take ${who}’s` : 'Take the file’s'), canWrite ? radio('write', 'Write a combined answer') : null));
        if (typeof c === 'object') {
          const ta = h('textarea', { class: 'input', rows: 3, 'aria-label': `Combined answer for ${q.key}`, value: c.value, onInput: (e) => { grow(e.target); c.value = e.target.value; } });
          kids.push(ta);
          requestAnimationFrame(() => grow(ta));
        }
      }
      host.replaceChildren(...kids);
    };
    draw();
    return host;
  };

  const noteInput = h('input', {
    class: 'input', id: 'merge-note', type: 'text',
    value: `Merged ${from}${baseV ? ` (made from ${revLabel(baseV)})` : ''}${pm.name ? ` · ${pm.name}` : ''}`,
  });
  const save = () => {
    flushSave?.();
    const now = readVersions(draft.id);
    // Nothing is lost: your answers as they were, and the file as it arrived, both stay in the list.
    if (!now.some((v) => v.hash === V.fingerprint(mine))) addVersion(tpl, draft, { source: 'saved', note: `Before merging ${from}` });
    if (!readVersions(draft.id).some((v) => v.hash === V.fingerprint(theirs))) {
      addVersion(tpl, draft, {
        source: 'received', answers: theirs, by: who, dedupe: false, parent: baseV?.hash || null,
        note: st.note ? `${st.note} · ${pm.name}` : `From ${pm.name}`, at: st.at || null, theirRev: st.rev,
      });
    }
    const before = latestOf(readVersions(draft.id));
    draft.answers = V.applyMerge(mine, rows, pm.choices);
    saveDraft(draft, true, tpl.version);
    const mineV = readVersions(draft.id).find((v) => v.hash === V.fingerprint(mine));
    const v = addVersion(tpl, draft, { source: 'merged', note: noteInput.value.trim(), parent: mineV?.hash || before?.hash || null, dedupe: false });
    toast(v ? `Merged as ${revLabel(v)}` : 'Merged');
    if (!nextMerge()) goHash(`${base}/versions`);
  };

  const summary = !news
    ? h('p', { class: 'note' }, rows.length
      ? 'Nothing new in this file: every difference is a change you have made since. Your answers stay as they are.'
      : 'Nothing to merge: the file’s answers are the same as yours.')
    : h('div', { class: 'merge-counts' },
      [['theirs', `taken from ${who || 'the file'}`, 'ok'], ['mine', 'your changes, kept', 'keep'], ['conflict', baseV ? 'changed on both sides — you choose' : 'differ — you choose', 'warn']]
        .filter(([s]) => count(s)).map(([s, label, tone]) => h('div', { class: `merge-count chip-${tone}` }, h('strong', {}, String(count(s))), h('span', {}, label))));

  mount(h('div', { class: 'page narrow doc' },
    docHeader(labelFor(draft, tpl), `Merge ${from}`,
      [pm.name, st.at ? `exported ${fmtTime(st.at)}` : null, baseV ? `made from ${revLabel(baseV)}` : null].filter(Boolean).join(' · '), actions),
    intro, summary, news ? help : null,
    conflicts ? h('h2', { class: 'merge-group' }, `To decide (${conflicts})`) : null,
    rows.filter((r) => r.status === 'conflict').map(rowNode),
    rows.length > conflicts && news ? h('h2', { class: 'merge-group' }, `Already sorted (${rows.length - conflicts})`) : null,
    rows.filter((r) => r.status !== 'conflict').map(rowNode),
    news ? h('div', { class: 'merge-save card' },
      h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'merge-note' }, 'Note for this version'), noteInput),
      h('p', { class: 'small muted' }, conflicts ? `Questions you have not decided keep your answer.` : '', ' Your answers before the merge and the file as it arrived are both kept in Versions.'),
      h('div', { class: 'dialog-actions' },
        h('button', { class: 'btn', type: 'button', onClick: cancel }, 'Cancel'),
        h('button', { class: 'btn primary', type: 'button', onClick: save }, 'Save the merge'))) : null));
}

// ---------------------------------------------------------------- send

function openSendDialog(draft, tpl) {
  const cfg = state.config;
  const doc = () => A.buildDocument(tpl, draft.answers, revisionMeta(tpl, draft, true));
  const base = [tpl.id, slug(labelFor(draft, tpl)).slice(0, 40), new Date().toISOString().slice(0, 10)].join('-');
  const dlg = h('dialog', { class: 'dialog', 'aria-labelledby': 'send-title' });
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove(), 0));

  const contacts = contactList(cfg);
  const mail = (c) => `mailto:${c.email}?subject=${encodeURIComponent(`Requirements: ${labelFor(draft, tpl)}`)}&body=${encodeURIComponent('Please find my answers attached.')}`;

  dlg.append(h('div', { class: 'dialog-body' },
    h('h2', { id: 'send-title' }, 'Send your answers'),
    contacts.length > 1
      ? h('p', {}, 'Download your answers as a file, then email it to whoever you are working with:')
      : h('p', {}, 'Download your answers as a file, then email it to the Informatics Platform team',
        contacts.length ? [' at ', h('a', { href: mail(contacts[0]) }, contacts[0].name || contacts[0].email)] : null, '.'),
    contacts.length > 1
      ? h('ul', { class: 'contact-list' }, contacts.map((c) => h('li', {},
        h('a', { href: mail(c) },
          h('span', { class: 'contact-name' }, c.name || c.email),
          c.name ? h('span', { class: 'muted small' }, c.email) : null))))
      : null,
    h('p', { class: 'small muted' }, 'Keep the file — you can load it back into this questionnaire later with “Load answers from file”.'),
    h('div', { class: 'dialog-actions' },
      h('button', { class: 'btn', type: 'button', onClick: close }, 'Close'),
      h('button', { class: 'btn primary', type: 'button', onClick: () => { download(`${base}.yaml`, A.toYAML(doc()), 'application/yaml'); } }, 'Download YAML'))));
  document.body.append(dlg);
  dlg.showModal();
}

boot();
