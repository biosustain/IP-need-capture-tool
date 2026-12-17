# Versions and merging edits

A need file goes out to stakeholders and often comes back edited, sometimes after you have
changed your own copy too. The app keeps versions of each capture so that an edit that comes back
can be merged question by question rather than pasted over your answers.

There is still no server. Two things make it work:

- **Every exported file says which version it is.** `meta.revision` names the capture it belongs
  to (`lineage`), its version number, a fingerprint of its answers (`hash`) and the version it was
  made from (`parent`). `meta.history` lists the versions before it, without their answers.
- **This browser keeps the answers of each version**, under `ipreq.v.<draft id>` in
  `localStorage`, beside the draft itself.

## Where to find it

**Versions** is on the review page, in the questionnaire's `⋯` menu, and in each row's `⋯` menu on
the start page. It lists every version, newest first: who made it, when, where it came from, its
note, and how many questions changed from the version before. From there:

- **Compare with current** shows only the questions that differ, with the text taken out struck
  through and the text added marked.
- **Restore** puts an earlier version's answers back. The current answers are kept as a version
  first, and the restore is a new version of its own, so nothing is ever lost.
- **Delete** takes one version out of the list, after you confirm. The current answers do not
  change. Its number is not given out again, so a later version never shares a number with a file
  already sent out. A file that started from a deleted version can still be merged back; you are
  asked which version it started from.
- **Save a version…** keeps the answers as they are now, with your name and a note.
- **From a file ▾** merges someone's edit, or adds an older file as an earlier version.

## When a version is kept

- When you press **Save a version…**
- When you export as YAML or JSON, or download from **Send your answers**, and the answers have
  changed since the last version. The file then carries that version's stamp.
- When you import a copy of the need, from any of the places below. The copy is kept as a version
  the moment it arrives, before you decide anything about merging it, and your answers as they were
  are kept first. Cancelling the merge leaves both in the list.
- When you merge an edit or restore an earlier version.

Typing in the form does not make a version: autosave keeps the draft, and the Versions page shows
the current answers as *Not a version yet* until one of the above happens. Bulk exports are stamped
but do not make a version, because a backup is not a hand-off.

## Starting with captures you already have

Captures made before this feature have no versions. Open **Versions** and press **Save a
version…** to make the current answers v1, the starting point the others are compared with.

If you still have older exports of the capture, **From a file ▾ → Add an older file as an earlier
version…** files them under it, dated by when they were exported. Their answers can then be
compared and restored like any other version, and used as the starting point of a merge. A bundle
is matched to the capture automatically. A single answers file does not say which capture it
belongs to, so the app asks before adding it. Adding a file never changes the current answers.

The app cannot recover history it never kept: for a capture with no older files, versioning starts
from the answers it has today.

## One need, one row

Two captures are the same need when one was exported from the other (their stamps say so), or when
they use the same questionnaire and carry the same need ID, such as `NEED-0007`. A capture with no
need ID is never matched by it. Case, spaces, dashes, underscores and leading zeros are ignored, so
`NEED-2`, `need 2` and `NEED_002` are one ID. The file name plays no part.

**When the app cannot tell.** If someone changed the need ID, or the file was never exported from
the app, you can still say which need it is. In the import dialog, each new file has a **Save as**
choice: a new need, or a version of one of your needs on the same questionnaire. An opened file
that matches nothing shows **Is this a version of a need you have?** with the same choice.

**Importing another copy never adds a second row.** It becomes a version of the need already here,
and, if it has anything new, opens the merge page.

**Copies already on the start page are shown as one row**, with a badge saying how many copies
there are. **Fold into one need** keeps the most recently saved copy and turns the others into its
versions: each copy's answers, and any versions it had, appear under Versions as *Earlier copy*,
where they can be compared or restored. The folded copies then leave the list. When several needs
have copies, a note above the list offers to fold them all at once.

Until you fold them, ticking a row for a bulk export or delete includes every copy behind it.

## Merging an edit that comes back

Import the stakeholder's file the usual way: **Import…** on the start page, **Load answers from
file…** in the questionnaire, or **From a file ▾ → Merge someone's edit…** on the Versions page.
If you opened it with **Open an answers file**, a banner says which of your needs it belongs to
and offers **Merge as new version**, or **Edit a copy** to keep it as a separate need. The file is
saved as a version straight away; the merge page opens only if it has something you don't.

The merge compares both sides with the version they started from:

| | What happens |
| --- | --- |
| Changed only in their file | Taken in |
| Changed only by you | Kept |
| Changed the same way on both sides | Nothing to decide |
| Changed differently on both sides | Shown side by side; you keep yours, take theirs, or write a combined answer |

The merge page explains this in a **How merging works** panel at the top, and lists the questions
in two groups: **To decide** first, then **Already sorted**. Close the panel once you know it; it
stays closed until you open it again.

A question you leave undecided keeps your answer. Saving the merge keeps three versions: your
answers as they were, their file as it arrived, and the merged result.

**When the starting version is not known.** If the file has no stamp (an older export, a file
from the capture skill, or a copy matched only by its need ID), or the version it was made from is not in this browser, the app cannot
tell who changed what. If you know which version you sent, pick it on the merge page and the merge
works as above. Otherwise every question that differs is shown for you to choose.

**Files edited in a text editor.** A stakeholder may edit the YAML by hand rather than in the app.
The file's answers then no longer match its stamp, and the app treats it as an edit of the version
the stamp names.

## Limits

- Versions are kept in this browser only, like drafts. A bundle export carries each capture's
  stamp but not its versions.
- Answers are merged per question. Two edits to different sentences of the same answer are still a
  conflict to resolve by hand.
- Every version keeps its answers in full. Browser storage is limited (a few megabytes), and the
  app says so if it runs out.

---

[← Back to the README](../README.md)
