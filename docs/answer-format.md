# Answer file format

```yaml
# Need Capture — short form
template:
  id: need-capture-short
  title: Need Capture — short form
  version: eb44510a            # hash of the template file (or front-matter `version`)
  source: templates/need-capture-short.md
meta:
  app: ip-requirements-app     # the file format's id, not the repository's — unchanged by the rename
  format_version: 1
  exported_at: '2026-11-24T15:22:02.350Z'
  submitted_at: '…'            # on submission
  submitted_by: { name: …, email: … }
  revision:                    # which version this file is — see docs/versions.md
    lineage: need-capture-short-mh2k8f0a1b   # the same for every version of this capture
    rev: 3
    hash: c90a6e71d2f4         # fingerprint of the answers; blanks and key order ignored
    parent: 7be3d015a9c0       # the version this one was made from
    by: Ding He
    at: '2026-12-09T09:02:11.000Z'
  history:                     # the versions before it, without their answers
    - { rev: 1, hash: a41f09c2b7e1, by: Ding He, at: '2026-12-02', note: Starting point }
    - { rev: 2, hash: 7be3d015a9c0, by: Ding He, at: '2026-12-04' }
answers:
  capture_details:
    project_id: P5.1
    project: Cell factory engineering for a C4 chemical, Mission 1B
    date: '2026-11-04'
  needs:                                           # the repeated block, one entry per need
    - need:
        need_id: NEED-0001
        C0: { a: true, b: false, c: false }        # checkbox list: option -> ticked
        C5: Given a project, all runs' metadata under it are returned.
        C6: Felix Weichselbaum
      data_detail:                                 # only present when C0 includes a
        D0: Which entities, how they are identified, and against which standard.
```

A multiple choice — a prompt written `[Any of: A / B / C]`, as `mode` is — exports as a list of the
options chosen, `mode: [Interview, Agent]`. The list is open: the form has a box for an option the
template does not offer, so a value that is not one of the three is a real answer, not a mistake.
A file that still carries the single value it was written with opens unchanged; it becomes a list the
first time the answer is touched.

Two further shapes this example does not show, because the short form has no question of either
kind: a 3+ column table exports as a list of row objects, and a `[A / B; note]` choice — the long
form's `C9` — exports as `{ choice: …, note: … }`, which the DRS hand-off flattens onto one line,
`Yes; read the run index, a person approves any write`.

Unanswered questions are exported as empty strings, so open items stay visible.

A bulk export nests these same documents in a list, and adds who each one was:

```yaml
meta:
  app: ip-requirements-app
  format_version: 1
  kind: need-capture-bundle
  exported_at: '2026-11-27T09:14:51.002Z'
  count: 2
documents:
  - template: { id: need-capture-short, … }
    meta:
      exported_at: '2026-11-27T09:14:51.002Z'
      draft:                                       # restores the draft as it left
        id: need-capture-short-mh2k8f0a1b
        title: ''                                  # empty: the app names it from the answers
        created_at: '2026-11-20T09:00:00.000Z'
        updated_at: '2026-11-25T14:30:00.000Z'
    answers: { … }
  - …
```

---

[← Back to the README](../README.md)
