// Ordering the start page's "In progress" list.
//
// Pure, and deliberately kept away from the DOM: the app turns each draft into a
// plain row — { id, label, needId, createdAt, updatedAt, done, total } — and this
// module decides the order. That keeps the comparisons testable without a browser,
// and keeps the question of *what* a draft is called in one place in the app.

/** A row whose sort key is empty sorts last, whichever way the list is pointing. */
const BLANK_LAST = new Set(['need', 'name']);

const text = (v) => String(v ?? '').trim();
const when = (v) => String(v ?? '');
/** NEED-9 before NEED-10, and case folded, so identifiers read the way people write them. */
const natural = (a, b) => text(a).localeCompare(text(b), undefined, { numeric: true, sensitivity: 'base' });
const share = (r) => (r.total ? r.done / r.total : 0);

export const SORTS = [
  {
    key: 'saved',
    label: 'Last saved',
    dir: 'desc',
    dirs: { desc: 'Newest first', asc: 'Oldest first' },
    of: (r) => when(r.updatedAt),
    compare: (a, b) => when(a.updatedAt).localeCompare(when(b.updatedAt)),
  },
  {
    key: 'created',
    label: 'Date started',
    dir: 'desc',
    dirs: { desc: 'Newest first', asc: 'Oldest first' },
    of: (r) => when(r.createdAt),
    compare: (a, b) => when(a.createdAt).localeCompare(when(b.createdAt)),
  },
  {
    key: 'need',
    label: 'Need ID',
    dir: 'asc',
    dirs: { asc: 'NEED-1 first', desc: 'NEED-1 last' },
    of: (r) => text(r.needId),
    compare: (a, b) => natural(a.needId, b.needId),
  },
  {
    key: 'name',
    label: 'Name',
    dir: 'asc',
    dirs: { asc: 'A to Z', desc: 'Z to A' },
    of: (r) => text(r.label),
    compare: (a, b) => natural(a.label, b.label),
  },
  {
    key: 'progress',
    label: 'How much is answered',
    dir: 'asc',
    dirs: { asc: 'Least answered first', desc: 'Most answered first' },
    of: () => 'x', // never blank: an untouched capture is still 0%, not "no answer"
    compare: (a, b) => share(a) - share(b),
  },
];

export const sortByKey = (key) => SORTS.find((s) => s.key === key) || SORTS[0];

/** A persisted or user-supplied choice, made safe: an unknown key falls back to the default. */
export function normalizeSort(value) {
  const want = value && typeof value === 'object' ? value : {};
  const spec = SORTS.find((s) => s.key === want.key) || SORTS[0];
  return { key: spec.key, dir: want.dir === 'asc' || want.dir === 'desc' ? want.dir : spec.dir };
}

/** How this sort reads right now, for the control's own label. */
export const describeSort = (sort) => {
  const s = normalizeSort(sort);
  return sortByKey(s.key).dirs[s.dir];
};

export function sortRows(rows, sort) {
  const { key, dir } = normalizeSort(sort);
  const spec = sortByKey(key);
  const sign = dir === 'asc' ? 1 : -1;
  const blankLast = BLANK_LAST.has(key);

  return [...rows].sort((a, b) => {
    if (blankLast) {
      const ea = !spec.of(a), eb = !spec.of(b);
      if (ea !== eb) return ea ? 1 : -1; // not multiplied by sign: blanks stay at the bottom
    }
    const by = spec.compare(a, b) * sign;
    if (by) return by;
    // A stable, meaningful tiebreak beats whatever order storage happened to give.
    return when(b.updatedAt).localeCompare(when(a.updatedAt)) || natural(a.label, b.label);
  });
}
