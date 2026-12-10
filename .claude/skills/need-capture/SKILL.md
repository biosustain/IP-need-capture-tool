---
name: need-capture
description: Turn free text about what a project needs — an interview transcript, meeting or call notes, an email or Teams thread, a kick-off summary, a list of complaints about current tooling — into one small, reviewable need file per need, in the YAML the Informatics Platform requirements app imports. Use whenever someone asks to capture needs, draft needs from notes or a transcript, split a conversation into needs, fill in the need capture questionnaire from notes, or produce need YAML for the app or for the DRS drafting agent. Also use for "make needs out of this", "what are the needs in this transcript", or a pasted transcript with a request to capture it. Do not use to write requirements or a DRS — that is the specification step, downstream of this one.
version: 1
---

# Need capture from free text

Read raw material about a project, find the distinct needs in it, and write each
one as its own file that a human can review in under a minute and open in the
requirements app.

**A need is what hurts, in the requester's words.** It is not a requirement, not
a solution and not a plan. The DRS drafting agent turns needs into requirements
later; the triage board decides stream, priority and capability later. Your job
ends at a faithful, small, routable need.

**You are a transcriber with judgement, not an author.** Everything in the file
must be traceable to the source. An empty field with a note saying it was never
discussed is worth more than a plausible sentence nobody said — a specification
whose gaps are visible beats one that reads as complete and is not.

## The form you are filling

[`templates/need-capture-short.md`](../../../templates/need-capture-short.md) in
this repository. Read it before you start; it is the contract, and it carries the
exact wording of every question. Per need it asks for:

| Key | Question | Rule |
| --- | --- | --- |
| `need_id` | `NEED-0001`, numbered within the capture | Ask the user if the project already has needs; otherwise start at `NEED-0001` and say so. |
| `need_description` | The need in one sentence, plus where it came from | What they need to be able to do that they cannot today. End with the provenance in brackets: a timestamp, a section of notes, a document. |
| `C0` | What should exist when this is done: `a` data, `b` tool or service, `c` answer, analysis or model | At least one. More than one is a bundle — see *Splitting*. |
| `C2` | What happens today, and what this will make possible | **Two halves, and the field is wrong with only one.** The short form folded the old `C1` (what decision this supports) into `C2`, so it asks both the current cost *and* the decision, experiment or analysis it unblocks. A `C2` that only complains is half an answer: write the half you have and name the missing half as an open question. |
| `C5` | One concrete acceptance check | Only if the source states something checkable. Do not invent one. |
| `C6` | The tester, one name | Only a name actually offered. "Probably the PI" is not a name. |
| `C7` | When it is needed and what happens if it slips | A date, milestone or campaign, and the consequence. |
| `C11` | What is out of scope | Often implicit: what the speaker ruled out, or the neighbouring need you split off. |
| `F1` | Flags: `instrument`, `sharing`, `personal`, `agent`, `programme` | Tick only on evidence. Write every option with `true` or `false`, so a reviewer sees what was considered. |
| `F2` | One line on any ticked flag | Leave empty when nothing is ticked. |
| `raw_notes` | The part of the conversation this need came from | Verbatim where it matters. Also the place to record what was *not* established. |
| `D0` / `S0` / `A0` | One paragraph of stream detail, only for the streams ticked in `C0` | Everything the delivery team already knows; the rest is asked at the specification step. **Producers and consumers belong here** — see below. |

Capture-level fields (`project_id`, `project`, `portfolio_manager`, `mode`,
`date`, `participants`) are the same in every file from one session. `mode` is a
list — one capture can be more than one of `Interview`, `Agent`, `Self-service` —
so write `mode: [Agent]`, or `mode: [Interview, Agent]` when you are drafting from
a session someone else ran. The list is open and the app keeps anything you put
there, so prefer the three it offers and add your own only when none of them
describes how the capture happened. Use the date of the conversation, not today.

### Producers and consumers have no field of their own

The long form asks `C4`: *who or what produces this, and who or what uses it?*
The short form dropped the question but not the need for the answer, so when the
source says who writes the data and who reads it, that sentence goes in two
places:

- **Into `D0` or `S0`**, as part of the stream paragraph. "The plate reader writes
  the export, the postdoc reads it from a notebook" is exactly what `D0` and `S0`
  are for.
- **Into the flags**, because a producer or consumer is what most often decides
  them. An instrument or robot at either end ticks `instrument`. Something that
  runs without a person at either end ticks `agent`.

Losing this is the most common way a short-form capture comes out thinner than
the conversation was. If the source names a producer or a consumer and you have
not written it down, you have dropped something.

### What ticks a flag

`F1` is five checkboxes with no question behind them, so use the long form's
triggers rather than a general impression:

| Flag | Tick it when |
| --- | --- |
| `instrument` | An instrument or robot produces or consumes the data — named in the conversation, not assumed from the field. |
| `sharing` | External partners, publication, embargo, a licence or company data were raised. |
| `personal` | Human samples or participant data. Never infer this; it must be stated. |
| `agent` | Someone asked for this to run, or be read or written, without a person starting it. |
| `programme` | The need comes from an externally funded programme or consortium. **This one is usually derivable**: if `portfolio_manager` is the external-programmes manager, it is a programme need — check rather than leaving it false. |

Everything else stays `false`, written out, so a reviewer sees what was
considered and rejected rather than what was never thought about.

## Procedure

### 1. Read the whole source first

Do not start writing after the first need. People circle back; the acceptance
check for the need described in minute 3 often arrives in minute 40.

If no source was supplied, ask for it. Do not proceed from a one-line summary.

### 2. Find the needs, then split them

List candidate needs before writing any file. Each must stand on its own: **one
observable outcome, one tester, one acceptance check.**

Split when:

- the parts have different testers, or different acceptance checks;
- one part could be delivered and useful while the other is not started;
- the timing differs — one is needed for a campaign in March, the other is "some day";
- one part is a data contract the other depends on (write both; note the dependency in `raw_notes`).

Do **not** split a single outcome across the three streams. A need that needs a
standard *and* a tool *and* an analysis is one need with several `C0` boxes — a
bundle — as long as one check decides whether it worked. The requirement split
happens at the specification step, not here.

Merge when two complaints are the same underlying need wearing different clothes
(C3 of the long form: "why do you need that?" until the answers meet).

A solution in disguise — "we need a shared spreadsheet", "we need Benchling to do
X" — is not a need. Record the solution verbatim in `raw_notes`, and write the
need as the question it answers.

Getting from one to the other is the long form's `C3`: **why do you need that?**,
asked again of each answer until the answers stop changing. The short form has no
field for it because its output *is* `need_description`, but the method still
applies when you read. Follow the ladder as far as the source goes — if the
speaker says "we need a shared spreadsheet", then later "so I can see which
strain came from which round", the second is the need and the first belongs in
`raw_notes`. Where the source stops partway up, write the rung it reached and say
in `raw_notes` that the question behind it was never asked. Do not climb a rung
nobody said out loud.

### 3. Route each need with C0

- `a` data — a standard, schema, identifier scheme, metadata capture, LIMS or catalog change.
- `b` software — a tool, service, API, MCP endpoint, integration, deployed infrastructure, production pipeline.
- `c` analysis — an answer, a figure, a model, an analytical pipeline, a benchmark.

Rules of thumb: anything that reads or writes project data and has no standard
behind it usually implies a data need too. A prototype analysis that several
projects will later run is `c` now and may become `b` later — do not pre-empt
that here.

### 4. Write one file per need

Name it `<project_id>-<need_id>-need.yaml`, for example `P5.1-NEED-0003-need.yaml`,
with anything unsafe for a filename replaced by `-`. Ask where to put them;
default to a `needs/` directory beside the source, and say where they went.

**Start from the generated skeleton, never from memory:**

```bash
node scripts/validate-need-yaml.mjs --skeleton > needs/<project_id>-NEED-0001-need.yaml
```

It prints a blank file with every key in place and **every question written in as a
comment**, straight from the template:

```yaml
answers:
  capture_details:
    # project_id — Project ID
    project_id: ''
    …
  needs:
    - need:
        # need_description — The need, in one sentence
        need_description: ''
        # C0 — When this is done, what should exist that does not exist today?
        #     a = Data captured or described in a standard way
        #     b = A tool, service or connection
        #     c = An answer, analysis or model
        C0: { a: false, b: false, c: false }
        # C5 — How will you know it works? One concrete check.
        C5: ''
      data_detail:   # only when C0 includes a
        # D0 — What is being described, and against what?
        D0: ''
```

See [`example-need.yaml`](example-need.yaml) for a filled one.

The questions live in comments rather than in the data because the app's import
reads `key: value`; an answer written as `{question: …, answer: …}` would fail to
load. Comments give a reviewer the question beside the answer and cost the import
nothing. The app's own **Export → questionnaire.yaml** is where question and
answer become structured fields, for the DRS agent.

Rules that keep the file importable:

- Keys are exactly as the skeleton prints them. Anything else lands under "Other answers" in the app and is lost to the hand-off.
- Keep the `# <key> — <question>` comment above every answer you fill in, including the ones you leave empty. Do not reword them: they are the questions as asked.
- `answers.needs` is a list, with **one entry** per file.
- Unanswered means `''`, never a guess, never `null`, never "TBD".
- Omit a stream section whose box is not ticked in `C0`.
- Do not write `template.version`. It changes whenever the template is edited, and a stale value makes the app flag the file as out of date.
- Keep quotes as spoken in `raw_notes`. Normalise wording only in `need_description`.
- Cite the source in every answer you can: a timestamp like `[15:28–16:20]`, a page, a line. A reviewer should be able to check any sentence in under a minute.

### 5. Validate before you hand anything over

```bash
node scripts/validate-need-yaml.mjs needs/*.yaml
```

Errors mean the app would silently drop something — fix them. Warnings are for
the human reviewer: an empty `C5` or `C6` is often the correct output of a
conversation that never got that far, and the validator says so rather than
failing. One warning is yours to fix, not the reviewer's: *no question written
above these answers* means a `# <key> — <question>` comment is missing.

Add `--questionnaire` to print the DRS hand-off the app would export from the
file, which is a good way to check that a need reads sensibly on its own.

**The validator catches empty. Only you catch thin.** Every core question in the
long form carries a probe for a vague answer, and those probes still work as a
test when you cannot ask anybody anything:

| Field | It is thin if it cannot answer |
| --- | --- |
| `need_description` | *If you had this tomorrow, what would you do next with it?* A description that cannot answer that is still a solution, not a need. |
| `C2` | *How much time per week, or how many failed runs?* — and *which step is blocked today?* A cost with no size, or a complaint with no decision attached, is half an answer. |
| `C5` | *What would you look at, on screen or in a file?* A check nobody could carry out is not a check. |
| `C6` | *Who signs off before you rely on it?* A role is not a name. |
| `C7` | *Is there a milestone, deliverable or campaign date?* A date with no consequence, or a consequence with no date, is half an answer. |
| `C11` | *What would you be happy to leave for later?* |

A thin answer is not an error and you do not delete it. Keep what the source
said, and add the question it fails to a need's open questions in your report, so
the follow-up asks for the half that is missing rather than re-asking the whole
thing. An answer that reads as complete and is not costs the reviewer more than
an empty one.

### 6. Report, and say what is missing

In your reply, per need: one line of what it is, which streams it routes to, and
which fields are empty and why. Then list the open questions the capture leaves —
these are what the portfolio manager asks in the follow-up. Be direct that a need
with no `C5` and no `C6` cannot be closed later, so those are the first to settle.

Tell the user how to get the files into the app: open it, **Open an answers file**
on the start page, pick the file, then **Edit a copy** to edit it as a
questionnaire. From there **Export → questionnaire.yaml** produces the DRS
drafting agent's hand-off.

## What not to do

- Do not invent a tester, a date, a metric or an acceptance check. Empty is a valid answer.
- Do not write requirements ("the system shall…"). If you catch yourself writing *shall*, you have skipped a step that belongs to someone else.
- Do not merge needs to make a tidier file, or split them to look thorough. The test is one outcome, one tester, one check.
- Do not drop a complaint because it is vague. Capture it with empty fields and name the gap; a need nobody wrote down is a need nobody fixes.
- Do not fill `session_notes` or any field from the long form. This form does not have them.
- Do not put more than one need in a file unless the user explicitly asks for a session archive.
