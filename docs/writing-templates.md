# Writing templates

A template is an ordinary Markdown document that also reads well on GitHub. The app infers the
questions from a few conventions:

| In the Markdown | In the app |
| --- | --- |
| Optional front matter: `title`, `description`, `order`, `hidden` | Start-page card and template identity |
| `# Title` | Questionnaire title |
| Text before the first `##` | Intro shown at the top of the first section |
| `## Section` | One step of the questionnaire |
| `### Sub-heading` | Heading inside a step; also names a table below it |
| `**Label:** [prompt]` (paragraph or list item) | Text question; the prompt becomes the placeholder |
| 2-column table, `[prompt]` in the second column | One question per row (first column = label) |
| 3+ column table with a row of `[prompt]` cells | Repeatable records with **Add** / **Remove** |
| …first cell like `REQ-01` | Auto-numbered ID (REQ-02, REQ-03, …) |
| …first cell plain text (e.g. `Project lead`) | Preset row with that label |
| `[A / B / C]` | Single choice |
| `[A / B; note]` | Single choice plus a note box |
| `[Any of: A / B / C]` | Multiple choice — the same pills, any number of them on at once, plus a box for an option the list does not offer |
| `[P0-P3]` | Choice P0, P1, P2, P3 |
| `[Date]` or `[YYYY-MM-DD]` | Date picker |
| `[a, b, c, d, or e]` (4+ short items) | Text with clickable suggestions |
| `- [ ] item` | Checkbox |
| `{#C1}` before a label or checkbox item | Pins that answer's key to `C1` instead of a slug of its text; the marker is not shown |
| `> **Show when:** C0 includes data` under a `##` | The section is only asked when the condition holds |
| `> **Repeats per:** need` under a `##` | The section is asked once per need |
| Anything else (paragraphs, quotes, lists, tables without prompts) | Guidance text, shown read-only |

Two front-matter fields are better left unset. **`id`** defaults to the filename, so setting it
only creates a second place to keep in sync. **`version`** defaults to a hash of the file's
contents, which is what lets the app warn someone that a template changed under a draft they had
already started; pinning it to a literal silently disables that warning, because the value then
never changes when you edit the file.

Set `hidden: true` on a Markdown file that lives in `templates/` but is not a questionnaire — a
document the app should still be able to serve, but never offer on the start page.

### Conditional sections

A `##` section may open with a `Show when:` quote. While the condition is false the section is not
asked at all: it leaves the stepper, is skipped by next/previous, drops out of the progress count and
does not appear in the review document. Answers already given are kept, so changing your mind back
restores them.

```markdown
## Module D — Data, standards and LIMS

> **Show when:** `C0` includes `data`
```

Four forms are understood, each naming one question by its key:

| Condition | True when |
| --- | --- |
| `C0 includes data` | that checkbox is ticked, or that option is on in an `Any of:` choice (`C0 includes data or software` for either) |
| `C9 is yes` | a single-choice answer equals `yes` |
| `C9 is not no` | it is anything other than `no` |
| `D1 is answered` | the question has any answer — the form for free text |

A multiple choice answers into a list, so `includes` is the form that reads it; `is` compares against
the whole selection joined together, which is rarely what you want. Remember that the list is open —
someone may have added an option it does not name — so a condition on one is a condition on what the
template offers, not on every answer possible.

On a choice with a note box (`[Yes / No / Unsure; why]`, as `C9` is), `is` tests the pills alone.
The note is commentary; if it counted, typing in it would be enough to change what is asked.

Because a condition names a question, give that question a stable key with `{#C0}`; otherwise the key
is a slug of its wording and rewording the question silently breaks the condition. A condition naming
a question the template does not define is ignored and the section is always asked, so a typo makes a
section appear rather than vanish.

### Repeatable sections

A run of `##` sections may be marked `> **Repeats per:** <label>`, making it a block the questionnaire
asks once per instance. The marked sections must be next to each other; the build script fails loudly
if they are not, so the mistake surfaces in CI rather than in a browser.

```markdown
## Routing question

> **Repeats per:** need
```

Those sections' answers live under `answers.<label>s[i]` instead of at the top level, and conditions
inside the block are evaluated against that instance — so each need routes independently. A condition
may still name a project-level question, and vice versa.

Answer keys come from the section headings and labels (`## Document Control` + `Project / campaign`
→ `document_control.project_campaign`). Renaming a heading or label therefore changes its key.
Older answer files still open, but the renamed answers appear under "Other answers".

Changing what a question *asks for* is the other half of this, and it reaches drafts people already
have open. Answers are not rewritten, they are read into the shape the question has now: text saved
against a question that is now a choice with a note box goes into the note, unless it happens to be
one of the options, in which case it is that choice. Without this a sentence someone wrote would
appear as a pill of its own with nowhere to edit it. Prefer a prompt that can absorb the old answers
over one that strands them, and when neither will do, give the new question a new key.

To add a template:

1. Copy `templates/needs-statement-template.md` to `templates/<id>.md` and edit it.
2. Run `node scripts/build-template-index.mjs` to preview locally (CI does this on deploy).
3. Commit and push.

---

[← Back to the README](../README.md)
