---
name: requirements-questionnaire
description: Fill in the long-form requirements questionnaire (workshop/3-requirements-questionnaire.md — routing question C0, core questions C1–C11, stream modules D, S and A, and the conditional modules) from a meeting or interview transcript, producing a filled Markdown questionnaire with a questionnaire.yaml block per need, plus an answers file the online app opens with Open an answers file. Every answer cites the transcript and says whether it was answered, asked but not settled, or never asked; a final gap check re-reads the transcript for every empty field. Use when someone says "fill the requirements questionnaire from this transcript", "answer the 3-requirements questionnaire", "complete C0–C11 from the meeting notes", "run the questionnaire on this interview" or "double-check the empty fields". Do not use for the short need-capture YAML the app imports (that is need-capture), and do not use to write requirements or a DRS.
version: 1
---

# Requirements questionnaire from a transcript

Read a meeting or interview transcript and answer the long-form requirements
questionnaire for every need in it, as if you had been the note-taker in a live
interview. The result is a filled questionnaire a portfolio manager can read back
to the requester, and a `questionnaire.yaml` block per need that the DRS drafting
agent can consume.

**You are filling a form from what was said, not completing a specification.**
The questionnaire is long; most transcripts answer a third of it. An honest
questionnaire with half its rows marked *not asked* is the correct output. A full
one is almost always a sign that something was invented.

## Which part to run

One skill, two entry points. Decide from what you were given and asked:

| If you are given | And asked to | Run |
| --- | --- | --- |
| A transcript, and no filled answers yet | fill, answer or complete the questionnaire | Steps 1–8: fill it, then gap-check it |
| A filled answers file **and** the transcript it came from | double-check, gap-check, "did we miss anything" | Step 8 only: write the gap-check report, change nothing else |
| A filled answers file, but no transcript | double-check it | Stop and ask for the transcript. There is nothing to check against. |

When unsure which applies, ask; do not refill a questionnaire someone has already
filled.

## 1. What you are given

| | |
| --- | --- |
| **Given** | A transcript or notes (path or pasted), and the questionnaire itself at [`workshop/3-requirements-questionnaire.md`](../../../workshop/3-requirements-questionnaire.md). Read the questionnaire fresh every time — it is the contract and its wording may have changed. |
| **Produces** | Three files in `<dir of transcript>/filled-questionnaires/`: (1) `<project>-3-requirements-questionnaire.md`, one section per need with answer tables, statuses and a `questionnaire.yaml` block; (2) `<project>-need-capture-long-answers.yaml`, the same answers in the app's answer-file format, so the form can be opened and finished online; (3) `<project>-need-capture-long-answers-gap-check.md`, the double-check report from step 8. |
| **Ask for, never assume** | Need IDs (if the project already has needs), the output location if the default does not suit, and anything the transcript does not say about project, portfolio manager or participants. |

If no transcript was supplied, ask for it. Do not proceed from a summary or a
filename.

If need files for the same conversation already exist (for example
`workshop/sample-needs/`), reuse their need IDs and their split, and say so. Two
captures of one meeting with different numbering is worse than either.

## 2. The rules

- **Every answer has a status: `answered`, `asked — not settled`, or `not asked`.**
  The questionnaire's follow-up differs for each: an unsettled answer needs a
  decision from a named person, an unasked one just needs the question asked. A
  blank cell hides which it is.
- **Every non-empty answer cites the transcript** with a timestamp range like
  `[11:05–11:40]`. A reviewer must be able to check any sentence in under a minute.
- **Quotes stay verbatim; only the answer cell is normalised.** The questionnaire
  says so, and the DRS agent reads the quotes as evidence.
- **Ask a module only when it is triggered, and say why.** Stream modules D, S, A
  follow C0. Conditional modules follow their trigger column, on evidence from the
  transcript. List every conditional module with *triggered* or *not triggered —
  reason*, so a reviewer sees what was considered.
- **C3 climbs only as far as the speaker did.** Write the highest "why" rung
  actually said; if the ladder stopped early, say so. A solution offered in the
  room ("a shared spreadsheet") goes under C2 as context, not under C3.
- **Use the people the transcript names, not the questionnaire's examples.** The
  questionnaire names Ding and Lea as portfolio managers; if the transcript says
  someone else ran the interview, record that person.
- **Look for frequency anywhere in the meeting.** Phrases like "after each
  campaign", "every run" or "weekly" answer D2 (data) or A6 (analysis) as well as
  C9, even when they were said about something else. *Added after a gap check:
  "after each campaign" was used for C9 and missed for D2.*
- **Record a named consumer tool under S3, even when the source system is
  unknown.** "The notebook" or "our pipeline" is half an answer to "which systems
  must it connect to"; write that half and say the other half is missing. *Added
  after a gap check.*
- **Write deferred topics into the session notes as possible future needs.**
  "Another time" and "let's not open that today" are not the same as out of scope
  for good; keep them in C11 and also list them in `session_notes`, so they get
  followed up. *Added after a gap check: the HPLC and writing results back were
  dropped.*

## 3. Procedure

### 1. Read the whole transcript before answering anything

The acceptance check for a need raised at minute 8 often arrives at minute 11, and
a scope exclusion at minute 13. Answering question by question as you read is the
step most tempting to skip, and it produces answers that later turns contradict.

### 2. Find the needs and split them

One questionnaire per need. Split when parts have different testers, different
acceptance checks, or different dates — the questionnaire's own interviewing tip.
Do not split one outcome across streams: that is one need with several C0 answers
(a bundle). Note any dependency between needs (one needs an identifier the other
defines).

### 3. Answer C0, then C1–C11, for each need

For each question write: the answer, the source, the status. Apply the probe
column as a test: if the answer cannot survive the probe ("How much time per
week?", "What would you look at on screen?"), keep it, mark it thin, and add the
probe to the open questions.

### 4. Answer the stream modules C0 selected, then the conditional modules

Only D for `a`, S for `b`, A for `c`. Every row of a selected module appears, even
when its status is `not asked`.

### 5. Fill the checklists honestly

*Before capture* and *Closing the capture* are actions people take. Do not tick
them. Mark each as `done in the meeting [timestamp]`, `not evident from the
transcript`, or `for the portfolio manager`.

### 6. Write the YAML block per need

Use the questionnaire's *Output format* exactly: `need_id`, `project`,
`portfolio_manager`, `mode: agent`, `date` (the meeting's date, not today),
`participants`, `answers` keyed by question ID, `raw_notes`. Unanswered is `''`.
Conditional-module answers go under keys `instruments`, `sharing`, `personal`,
`automation`, `programme`, only when triggered.

### 7. Write the answers file for the online form

The app at <https://biosustain.github.io/IP-need-capture-tool/> has the same
questionnaire as the template `need-capture-template`
([`templates/need-capture-template.md`](../../../templates/need-capture-template.md)).
Its keys come from that file, not from the workshop copy. Re-read it each time.
The format is in [`docs/answer-format.md`](../../../docs/answer-format.md).

- Header: `template: { id: need-capture-template, title, source }` and
  `meta: { app: ip-requirements-app, format_version: 1, mode: agent }`. Do not
  write `template.version`. A stale value makes the app flag the file as out of date.
- `answers.capture_details` holds project fields. `mode: Agent`, `date` quoted.
- `answers.needs` is a list with **one entry per need**. Each entry is keyed by
  section slug: `need_details`, `routing_question` (`C0: { a, b, c }`),
  `core_questions` (C1–C11), `module_d_data_standards_and_lims`,
  `module_s_software`, `module_a_analysis_and_models`, `instruments` (IN1–4),
  `sharing_and_ip` (SH1–3), `personal_and_clinical_data` (PD1–4),
  `automation_and_agents` (AU1–3), `external_programme` (EP1–4), `need_notes.raw_notes`.
  Include a module only when it is triggered.
- `C9` is a choice: `'Yes'`, `'No'` or `''`. Quote it, or YAML reads it as a boolean.
- Put the status of each empty answer (asked but not settled, or not asked) in
  `raw_notes`. The form has no status field.
- `answers.closing_the_capture.session_notes` carries anything that spans needs.
- Quote any value that starts with `Word:`. YAML reads it as a key.

Check that it parses before handing it over:

```bash
ruby -ryaml -e 'YAML.load_file(ARGV[0])["answers"]["needs"].each{|n| puts n.keys.join(", ")}' <file>.yaml
```

Then tell the user how to use it: open the app, choose **Open an answers file**,
pick the file, then choose **Edit a copy** to keep filling it in online.

### 8. Gap check: double-check before you hand it over

A second read, done as if someone else had filled the form. The rule *empty beats
invented* makes you leave things empty when unsure; this step catches the cost of
that rule, which is information that *was* said, but at another point in the
meeting, in other words, or by another speaker. It is the step most tempting to
skip, because the files already look finished.

1. **List every empty answer** in the answers file, per need, before reading the
   transcript again. This list is the checklist.
2. **Re-read the whole transcript for each one.** Look for the question's meaning,
   not its words: "after each campaign" answers a frequency question; "the other
   missions have the same problem" answers C8.
3. **Check the other way too.** For each filled answer, open its cited timestamp
   and flag it if the quote is not there, belongs to another need, or says less
   than the answer does.
4. **Grade every finding `strong` or `weak`, with a quote and a timestamp.**
   Strong: the transcript answers the question directly. Weak: it hints, or
   answers it for another need. A question that was asked and got a deflection
   stays empty; confirm it, do not re-propose the deflection.
5. **Do not change the answers in this step.** Write the findings to the report;
   a person decides what to copy into the answers file.
6. **Turn repeated misses into rule suggestions** for section 2 of this skill.
   That is how this skill improves; the rules marked *Added after a gap check*
   came from here.

The report has this shape:

```markdown
# Gap check — <answers file>
Source: <transcript>. Checked: <n> empty fields, <n> filled answers.
## Missed information       | Need | Field | Finding | Grade | Source |
## Confirmed empty          | Need | Field | Why it stays empty |
## Unsupported or stretched | Need | Field | Problem | Source |
## Other things found       (contradictions, dependencies, deferred topics)
## Suggested rules for this skill
```

Every empty field must appear in *Missed information* or *Confirmed empty*; count
them, and the total must match your list from point 1.

## 4. What not to do, and when to stop and ask

**Never:**

- Do not invent a tester, a date, a metric, a threshold, a standard, a deployment
  target or an acceptance check. Leave it `''`, give the status, and list it as an
  open question.
- Do not turn a deflection into an answer. "I'd just know" is `asked — not
  settled`, not a check. "Good question, I'd have to think" is not a tester.
- Do not write requirements ("the system shall…"). That is the DRS agent's step.
- Do not answer a module that C0 did not select to look thorough, and do not drop
  a module row because it is empty.
- Do not edit the questionnaire template itself.

**Stop and ask a person when:**

- the transcript names a different need ID scheme, project or portfolio than
  existing files for the same meeting;
- it is unclear whether two complaints are one need or two, and the answer changes
  the tester or the check;
- personal or clinical data might be involved but is not stated — never infer it.

## 5. How to check it worked, and what to report

Every non-empty answer cell must carry a timestamp. This prints answer rows that
have text but no `[mm:ss` citation — the output should be empty apart from the
header rows:

```bash
grep -nE '^\| (C[0-9]+|[DSA][0-9]) ' <output>.md | grep -v '\[[0-9][0-9]:[0-9][0-9]' | grep -v 'not asked'
```

Then read the need with the fewest answers (in the workshop, `NEED-0003`): if it
has a tester, a date or an acceptance check that nobody said, the skill failed.

In your reply: where the files went; per need, the streams and which modules ran;
the gap check's strong and weak findings, naming first any that touch C5, C6 or
C7; then the open questions, ordered C5, C6, C7 first, because a need without a
check and a tester cannot be closed later.
