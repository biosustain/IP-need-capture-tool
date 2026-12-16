// Versions of one capture, and merging an edit someone else made to it.
//
// Pure: no DOM, no storage, no template. Answers are compared question by question, as
// leaf paths into the answers object:
//   [section, slot]                    a project-level question
//   [repeatKey, i, section, slot]      a question in need i of the repeated block
// The value at a leaf is compared whole — a grid, a checklist or a choice with a note is
// one answer, so it is merged as one.
//
// A version is identified by the fingerprint of its answers, not by its number. Numbers
// are per browser (two people can both make a "v4"); fingerprints agree everywhere, which
// is what lets a file that went round a colleague find the version it started from.

/** An answer nobody has given: blank text, nothing ticked, no rows, no choice. */
export function isEmpty(v) {
  if (v == null || v === false) return true;
  if (typeof v === 'string') return !v.trim();
  if (Array.isArray(v)) return v.every(isEmpty);
  if (typeof v === 'object') return Object.values(v).every(isEmpty);
  return false;
}

/** A value with blanks dropped and keys sorted, so two ways of writing nothing compare equal. */
export function canon(v) {
  if (isEmpty(v)) return null;
  if (typeof v === 'string') return v.trim();
  if (Array.isArray(v)) return v.map(canon);
  if (typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v).sort()) { const c = canon(v[k]); if (c !== null) out[k] = c; }
    return out;
  }
  return v;
}

export const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/** Every answered question, as path-key -> { path, value }. Unanswered ones are left out. */
export function leaves(answers) {
  const out = new Map();
  const put = (path, v) => { if (!isEmpty(v)) out.set(JSON.stringify(path), { path, value: v }); };
  for (const [k, v] of Object.entries(answers || {})) {
    if (Array.isArray(v) && v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
      // The repeated block: one entry per need, each holding sections.
      v.forEach((need, i) => {
        for (const [sk, sec] of Object.entries(need || {})) {
          if (sec && typeof sec === 'object' && !Array.isArray(sec)) for (const [q, a] of Object.entries(sec)) put([k, i, sk, q], a);
          else put([k, i, sk], sec);
        }
      });
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [q, a] of Object.entries(v)) put([k, q], a);
    } else {
      put([k], v);
    }
  }
  return out;
}

export function getPath(obj, path) {
  let cur = obj;
  for (const p of path) { if (cur == null) return undefined; cur = cur[p]; }
  return cur;
}

export function setPath(obj, path, value) {
  let cur = obj;
  path.forEach((p, i) => {
    if (i === path.length - 1) {
      if (value === undefined) delete cur[p]; else cur[p] = value;
      return;
    }
    if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = typeof path[i + 1] === 'number' ? [] : {};
    if (Array.isArray(cur[p]) && typeof path[i + 1] === 'number') {
      while (cur[p].length < path[i + 1]) cur[p].push({});
    }
    cur = cur[p];
  });
  return obj;
}

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** cyrb53: a small, stable 53-bit string hash. Good enough to tell a need's versions apart. */
function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** The fingerprint of a set of answers: equal answers, equal fingerprint, in any browser. */
export function fingerprint(answers) {
  return cyrb53(JSON.stringify(canon(answers) || {})).toString(16).padStart(14, '0').slice(0, 12);
}

/** Questions whose answers differ between two sets of answers, as paths. */
export function changedPaths(a, b) {
  const la = leaves(a), lb = leaves(b);
  const keys = new Set([...la.keys(), ...lb.keys()]);
  const out = [];
  for (const k of keys) {
    const path = (la.get(k) || lb.get(k)).path;
    if (!same(la.get(k)?.value, lb.get(k)?.value)) out.push(path);
  }
  return out.sort(comparePaths);
}

/** Project questions first, then need by need, keeping the order they were written. */
function comparePaths(a, b) {
  const ra = typeof a[1] === 'number' ? 1 : 0, rb = typeof b[1] === 'number' ? 1 : 0;
  if (ra !== rb) return ra - rb;
  if (ra && a[1] !== b[1]) return a[1] - b[1];
  return 0;
}

/**
 * A three-way merge: each changed question is compared with `base`, the version both
 * sides started from.
 *   'theirs'   changed only in theirs   -> taken
 *   'mine'     changed only in mine     -> kept
 *   'both'     changed the same way     -> nothing to decide
 *   'conflict' changed differently      -> the person chooses
 * With no base (it is not in this browser) every difference is a 'conflict', since
 * nothing says who made it.
 */
export function merge3(base, mine, theirs) {
  const rows = [];
  const seen = new Set();
  const paths = [...changedPaths(mine, theirs), ...(base ? [...changedPaths(base, mine), ...changedPaths(base, theirs)] : [])];
  for (const path of paths.sort(comparePaths)) {
    const k = JSON.stringify(path);
    if (seen.has(k)) continue;
    seen.add(k);
    const m = getPath(mine, path), t = getPath(theirs, path);
    const b = base ? getPath(base, path) : undefined;
    let status;
    if (same(m, t)) status = 'both';
    else if (!base) status = 'conflict';
    else if (same(b, m)) status = 'theirs';
    else if (same(b, t)) status = 'mine';
    else status = 'conflict';
    if (status === 'both' && base && same(b, m)) continue; // nobody changed it
    rows.push({ path, status, base: clone(b), mine: clone(m), theirs: clone(t) });
  }
  return rows;
}

/**
 * Mine, with the merge applied. `choices` maps a conflict's path-key to 'mine', 'theirs'
 * or { value } for an answer written by hand.
 */
export function applyMerge(mine, rows, choices = {}) {
  const out = clone(mine) || {};
  for (const r of rows) {
    const k = JSON.stringify(r.path);
    let v;
    if (r.status === 'theirs') v = r.theirs;
    else if (r.status === 'conflict') {
      const c = choices[k] ?? 'mine';
      if (c === 'mine') continue;
      v = c === 'theirs' ? r.theirs : c.value;
    } else continue;
    setPath(out, r.path, isEmpty(v) && typeof r.mine === 'string' ? '' : clone(v));
  }
  return out;
}

// ---------- the stamp an exported file carries ----------

/** What goes under `meta.revision`. `v` is a stored version; `lineage` names the need. */
export function revisionStamp(lineage, v) {
  const out = { lineage, rev: v.rev ?? null, hash: v.hash };
  if (v.parent) out.parent = v.parent;
  if (v.by) out.by = v.by;
  if (v.at) out.at = v.at;
  if (v.note) out.note = v.note;
  return out;
}

/** What goes under `meta.history`: every earlier version, without its answers. */
export function historyStamp(versions, upTo) {
  return versions
    .filter((v) => v.hash !== upTo && v.rev != null)
    .map((v) => {
      const o = { rev: v.rev, hash: v.hash };
      if (v.by) o.by = v.by;
      if (v.at) o.at = String(v.at).slice(0, 10);
      if (v.note) o.note = v.note;
      return o;
    });
}

/**
 * What a file says about where it came from, checked against its own answers. A file
 * whose answers no longer match its stamp was edited outside the app — in a text editor,
 * say — starting from the version the stamp names.
 */
export function readStamp(doc) {
  const r = doc?.meta?.revision;
  const hash = fingerprint(doc?.answers || {});
  if (!r || typeof r !== 'object' || !r.lineage) return { lineage: null, hash, editedOutside: false, ancestors: [] };
  const editedOutside = !!r.hash && r.hash !== hash;
  const hist = Array.isArray(doc.meta.history) ? doc.meta.history.map((x) => x && x.hash).filter(Boolean) : [];
  // Newest first: these very answers (a version you already have is its own base), the version
  // it says it is (if it was then edited by hand), its parent, its history.
  const ancestors = [hash, ...(editedOutside ? [r.hash] : []), r.parent, ...hist.slice().reverse()].filter(Boolean);
  return {
    lineage: String(r.lineage),
    hash,
    rev: editedOutside ? null : (r.rev ?? null),
    stampedRev: r.rev ?? null,
    by: editedOutside ? '' : (r.by || ''),
    at: r.at || doc.meta.exported_at || null,
    note: editedOutside ? '' : (r.note || ''),
    editedOutside,
    ancestors: [...new Set(ancestors)],
  };
}

/** The newest version both sides have, so a merge can tell who changed what. */
export function findBase(stamp, versions) {
  const have = new Map(versions.filter((v) => v.answers).map((v) => [v.hash, v]));
  for (const h of stamp.ancestors) if (have.has(h)) return have.get(h);
  return null;
}

// ---------- copies of one need ----------

/**
 * Items that share any key, transitively, as groups — in the order the items came. `keysOf`
 * gives each item's keys (its lineage, the lineages folded into it, its need IDs).
 */
export function groupCopies(items, keysOf) {
  const parent = items.map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  const owner = new Map();
  items.forEach((it, i) => {
    for (const k of keysOf(it)) {
      if (!k) continue;
      if (owner.has(k)) { const a = find(i), b = find(owner.get(k)); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); } else owner.set(k, i);
    }
  });
  const out = new Map();
  items.forEach((it, i) => { const r = find(i); if (!out.has(r)) out.set(r, []); out.get(r).push(it); });
  return [...out.values()];
}

// ---------- word-level differences, for comparing two versions ----------

/**
 * `a` -> `b` as runs of { op: '=', '-', '+', text }. Word-level, by longest common
 * subsequence; long answers fall back to "all removed, all added" rather than stall.
 */
export function wordDiff(a, b) {
  const A = tokens(a), B = tokens(b);
  if (A.length * B.length > 250000) return [...(A.length ? [{ op: '-', text: A.join('') }] : []), ...(B.length ? [{ op: '+', text: B.join('') }] : [])];
  const n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  const push = (op, text) => { const last = out[out.length - 1]; if (last && last.op === op) last.text += text; else out.push({ op, text }); };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { push('=', A[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) push('-', A[i++]); else push('+', B[j++]);
  }
  while (i < n) push('-', A[i++]);
  while (j < m) push('+', B[j++]);
  return out;
}

const tokens = (s) => String(s ?? '').match(/\s+|[^\s]+/g) || [];
