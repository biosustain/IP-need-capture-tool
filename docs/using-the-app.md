# Using the app

What the start page does once a client has more than one questionnaire in front of them.

## Several questionnaires at once
The start page lists everything **In progress**, newest first, and **Start** on a template card
always begins a new one — so the same questionnaire can be filled in separately for Project A and
Project B without the two colliding.

**Sorting.** The bar above the list orders it by **last saved** (the default, newest first), **date
started**, **need ID**, **name**, or **how much is answered**. Need IDs sort the way they are
written rather than as plain text, so `NEED-2` comes before `NEED-10`; a capture with no need ID or
no name sorts to the bottom whichever way the list points, rather than filling the top with blanks.
The second button reverses the current order, as does picking the sort you are already on. The
choice is kept in this browser under `ipreq.sort`, so the list comes back in the order you left it.

Each is labelled automatically from its first answered question (usually the project name) and can
be renamed from the `⋯` menu, on the start page or in the questionnaire toolbar. The same menu
duplicates or deletes one. **Edit a copy**, on an opened answers file, always starts a new
questionnaire rather than overwriting anything.

Drafts live in the browser's `localStorage` under `ipreq.q.<id>`, one entry each. That means they
are **per browser and per device**: they are not shared between people, do not follow you to another
machine, and are lost if the browser's site data is cleared. **Export and import in bulk** is how
they get out, and back.

## Export, import and delete in bulk
The start page acts on whole sets of captures in one step. Every questionnaire under *In progress*
carries a tick box, and the bar above the list selects or deselects them together; **Export** and
**Delete** both act on whatever is ticked.

**Exporting.** **Export** writes the ticked ones:

| | What it writes | Read back by |
| --- | --- | --- |
| Bundle (`.yaml`) | every ticked questionnaire in one file | this app |
| Bundle (`.json`) | the same, as JSON | this app |
| `questionnaire.yaml` | one YAML document per need, `---` separated, across every ticked capture | the DRS drafting agent (one way — it does not import back) |

A bundle is a list of ordinary answers documents under `documents:`, each with the draft's own
name, id and timestamps under `meta.draft`. Lift one entry out and it is a valid single answers
file; a draft whose template will not load is still written out, with its answers untouched and
`meta.template_unavailable: true`, so a bulk export never silently drops someone's work.

**Importing.** **Import…** takes several files at once and reads bundles, single answers files, and
several answers documents concatenated with `---`. Nothing is written until a dialog has shown what
is in the files. Where a questionnaire is already saved in this browser — the same `meta.draft.id`,
so a backup restored onto its own machine — that dialog asks what to do:

- **Replace the copy here** (default) — the version in the file wins.
- **Keep both** — the incoming copy gets a fresh id, and nothing here is overwritten.
- **Leave them alone** — only the ones new to this browser come in.

Anything that names no template is reported and skipped rather than guessed at. A
`questionnaire.yaml` written for the DRS agent cannot be imported: it is a one-way hand-off format
keyed by question ID, not the app's round-trippable one.

**Deleting.** **Delete** clears the ticked questionnaires out of this browser together, which is
how a shared or borrowed machine is left clean after a capture session. Because these answers exist
in this browser and nowhere else, it confirms first: the dialog names every questionnaire it is
about to take, with how much of each is answered and when it was last saved, and offers **Download
a backup first** — the same bundle file, of exactly those captures, which imports straight back.
Deleting one at a time is still in each row's `⋯` menu.

This is also the backup story. Nothing is uploaded anywhere — the file lands in the browser's
downloads folder, and where it goes next is the client's choice.

## One capture, several needs
A capture interview covers one project but usually surfaces several needs, and the playbook gives
each need its own file. So a draft is **one capture session**: the project details are answered once,
and the block from *Need details* to *External programme* repeats per need.

Use **+ Add need** in the stepper or on the review page. Each need carries its own routing answer, so
one need can open Module D while another opens Module A. Removing a need leaves the others untouched.

Keep each need as small as it can be while still standing on its own — one observable outcome, one
tester, one acceptance check. The review page flags the shapes that usually mean two needs wearing
one coat: a routing answer spanning several streams, no acceptance check, no stated scope boundary,
no named tester. Those notes are advisory and never block anything.

## Receiving answers
An edited copy of a need you already have is merged rather than added: see
[Versions and merging edits](versions.md).

The app never sends anything anywhere. When a client finishes, **Send your answers** downloads the
YAML and offers a `mailto:` link per entry in `contacts`, pre-filled with the questionnaire's name;
the client attaches that file to the email.

To read an answers file, open the site and use **Open an answers file** on the start page. It
renders the YAML or JSON against its template as a document, which you can export as Markdown, or
open as a new questionnaire of your own with **Edit a copy** to refine together with the client.

If the template has changed since the answers were made, answers are matched by question key, and
anything that no longer matches is listed under "Other answers", so nothing is lost.

---

[← Back to the README](../README.md)
