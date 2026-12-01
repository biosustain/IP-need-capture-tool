---
name: transcript-to-questionnaire
description: Fill in the long-form requirements questionnaire — the C0 routing question, core questions C1-C11, the D, S and A stream modules and the conditional modules — from an interview transcript or meeting notes, writing one questionnaire.yaml per need, keyed by question ID, for the DRS drafting agent. Use when someone asks to fill the requirements questionnaire from a transcript, answer the questionnaire from interview notes, turn a kick-off interview into questionnaire.yaml, or run the long form over the sample transcript. Answers stay traceable to the source; unanswered questions stay empty. Do not use for the short need-capture form or need YAML for the app — that is the need-capture skill — and never to write requirements or a DRS, which is the next stage.
version: 1
---

# Fill the requirements questionnaire from a transcript

You are handed the record of a conversation about what a project needs — an
interview transcript, call or meeting notes — and you answer the long-form
requirements questionnaire from it, as if you had been the interviewer taking
notes. Afterwards there is one `questionnaire.yaml` per need, keyed by question
ID, that the DRS drafting agent can read without anyone re-interviewing.

**You are a note-taker, not the interviewee.** The questionnaire is written for a
live interview where a person can probe a vague answer. You cannot probe. So
every answer you write must be something somebody in the source actually said,
and every question nobody answered stays visibly empty. A questionnaire whose
gaps show is the correct output of a conversation that left gaps; one that reads
as complete and is not sends the DRS agent off to specify an invention.

## 1. What you are given

| | |
| --- | --- |
| **Given** | A path to a transcript or notes file (for example `workshop/sample-transcript.md`), or text pasted into the chat. Optionally, need files already captured from the same source (`*-need.yaml`). |
| **Contract** | [`workshop/3-requirements-questionnaire.md`](../../../workshop/3-requirements-questionnaire.md). Read it in full before you start: it carries the exact wording of every question, which DRS field each fills, which module each stream selects, and the triggers for the conditional modules. |
| **Produces** | One YAML file per need, `<project>-<need_id>-questionnaire.yaml`, in a `questionnaires/` directory beside the source (for `workshop/sample-transcript.md`: `workshop/questionnaires/`). Characters unsafe in a file name become `-`. |
| **Ask for, never assume** | The project ID, if the source does not state it. Need IDs, if no need record exists for this source (see step 2). The portfolio manager, if nobody in the source is named as one. The output location, if the user wants something other than the default. |

If no transcript or notes were supplied, ask for them. Do not proceed from a
summary, a filename, or a one-line description of what the meeting was about.

## 2. The rules

- **Every answer cites where it came from.** End each non-empty answer with the
  timestamp or section it rests on, like `[11:05–11:40]`. A reviewer must be able
  to check any sentence in under a minute, and an answer without a source is
  indistinguishable from an invented one.
- **Empty is an answer.** A question nobody asked, or asked and nobody answered,
  is written as `''` — never a guess, never `null`, never "TBD", never "probably".
  The empty string is what keeps the open item visible to the DRS agent and to
  the follow-up.
- **"I'd just know" is not a check, and "we don't know yet" is not a threshold.**
  When the interviewee answers a question with a non-answer, leave the field empty
  and quote the non-answer in `raw_notes`. Writing a plausible version of what
  they might have meant is the single most tempting invention in this task.
- **Quotes stay verbatim; only `need_statement`-type answers are normalised.**
  `C3` (the need behind the solution) may be put in plain words. Everything else
  keeps the speaker's meaning and, in `raw_notes`, their exact words — the
  questionnaire says quotes are kept verbatim, and the DRS agent reads both.
- **One need per file, split on tester, check or timing — not on stream.** A
  need that needs data *and* a tool *and* an analysis is one need with several
  `C0` letters, as long as one check decides whether it worked. Split when the
  parts have different testers, different acceptance checks, or different dates,
  as the questionnaire's interviewing tips say.
- **Stay in this stage.** You fill the questionnaire. Converting it into DRS
  files is the drafting agent's job; deciding priority and stream ownership is
  triage's. If you catch yourself writing "the system shall", stop.

## 3. Procedure

### 1. Read the whole source, and any need records for it, before writing

Do not start a file after the first need. People circle back: the acceptance
check for something said in minute 3 often arrives in minute 40, and an
out-of-scope remark late on can belong to the first need.

The questionnaire's *Before capture* step is to read the need record first. Look
for `*-need.yaml` files captured from the same source — the transcript's header
may name them (the sample transcript points at `workshop/sample-needs/`). If they
exist, **reuse their need IDs and their split**, so each questionnaire lines up
with its need record. Use them only as a cross-check: every answer still comes
from the transcript. Where a need record says something the transcript does not,
do not copy it; list it in your report as a disagreement.

### 2. List the needs, then fix the capture details

List candidate needs, each with its timestamp range, before writing any file.
If there is no need record, number them `NEED-0001` upwards — but ask the user
first whether the project already has needs, so you do not collide with them.

The top-level fields are the same in every file from one session:

| Key | Value |
| --- | --- |
| `need_id` | `NEED-0001` style |
| `project` | The project ID as the source states it (`P9.9`). Ask if absent. |
| `portfolio_manager` | The name as it appears in the source. Do not turn names into `@handles` nobody gave you. |
| `mode` | `agent` |
| `date` | The date of the conversation, not today. |
| `participants` | A list of the people present, as named in the source. |

### 3. Route each need with C0, then decide which modules apply

`C0` is a list of letters: `a` data captured or described in a standard way, `b`
a tool, service or connection, `c` an answer, analysis or model. Several letters
make a bundle.

- Answer **C0–C11 for every need**, filled or `''`.
- Answer **D1–D6 only if `a`** is in `C0`, **S1–S7 only if `b`**, **A1–A7 only if
  `c`**. Every question of a selected module appears, filled or `''`; questions of
  an unselected module do not appear at all.
- A **conditional module** is answered only when its trigger in the questionnaire
  fires on evidence in the source — an instrument actually named, an agent
  actually asked for in C9, an external partner actually mentioned. Do not fire a
  trigger on a general impression of the field.

### 4. Answer the questions

Go question by question, using the questionnaire's wording and its "Fills" and
"Probe" columns as your guide to what a complete answer contains. Points where
this task differs from a live interview:

- **C1 and C2 are different questions.** C1 is the decision, experiment or
  analysis this supports; C2 is today's situation and what breaks. A transcript
  often answers one and not the other. Do not stretch one answer into both.
- **C3 is the need behind the solution.** Follow the "why" ladder only as far as
  the source climbed it. If someone asked for a tool and later said what they
  would do with it, the second is C3 and the first is context for C2. Do not
  climb a rung nobody said out loud.
- **C4 is producers and consumers**, people or machines. If an instrument, a
  script or an agent is named at either end, say so — it is also what most often
  fires the Instruments and Automation modules.
- **C5 is one concrete check** that someone could carry out by looking at a file
  or a screen. If none was offered, `''`.
- **C6 is a name**, not a role. "The PI, probably" is `''`.
- **C7 is a date and a consequence.** If only one half was given, write that half
  and name the other as missing in `raw_notes`.
- **C10 (DBTL and lifecycle stages)** is rarely said in so many words. Fill it
  only if the source names the stage; do not infer it from the subject matter.
- **C11** often arrives implicitly: what the speaker ruled out ("plate reader
  only", "read-only"), or a neighbouring need you split off.

### 5. Write one file per need

Shape, exactly as the questionnaire's *Output format* shows, with answers as
plain values keyed by question ID:

```yaml
need_id: NEED-0001
project: P9.9
portfolio_manager: R. Halvorsen
mode: agent
date: '2026-11-18'
participants: [J. Okonkwo, L. Freitas, R. Halvorsen]
answers:
  C0: [a]
  C1: 'Re-read and pool plate-reader runs across campaigns. [09:50–10:05]'
  C2: '…'
  # … C3–C11, then the D, S or A questions for each letter in C0
  conditional:
    instruments: '…'
raw_notes: |
  Verbatim quotes this need rests on, and what was never established.
```

- `conditional` holds one free-text answer per **triggered** module, keyed
  `instruments`, `sharing_and_ip`, `personal_and_clinical_data`,
  `automation_and_agents`, `external_programme`. The answer covers that module's
  questions in turn and says which of them the source did not answer. Omit a
  module that did not trigger, and omit `conditional` entirely when none did.
- Quote every date and every string that YAML might misread (`'2026-11-18'`,
  anything containing `: ` or starting with a special character). Use `>-` or `|`
  for long answers.
- `raw_notes` carries the verbatim quotes the answers rest on, the non-answers
  you left empty and why, dependencies on other needs, and anything said that
  has no question to go under. It is also where you write "never established:"
  followed by what the conversation did not settle.
- Do not add keys the questionnaire does not have. A field outside the contract
  is one the DRS agent ignores.

### 6. Do not do the closing steps — hand them over

The questionnaire's *Closing the capture* — reading answers back to the
requester, confirming the bundle, testers, priority and date, telling them when
the DRS draft comes — needs the requester in the room. You cannot do it. List it
in your report as the portfolio manager's next step, with the specific items
each need leaves open.

## 4. What not to do, and when to stop and ask

**Never:**

- Do not invent a tester, a date, a metric, a threshold, an acceptance check, a
  standard, an identifier scheme or a DBTL stage. Leave it `''` and name it as an
  open question.
- Do not copy from a need record what the transcript does not say. A need record
  is somebody else's reading; this file is the transcript's.
- Do not write requirements or DRS text ("the system shall…", priorities, MoSCoW
  levels). That is the drafting agent's stage.
- Do not merge needs to make a tidier set, or split one outcome across streams to
  look thorough. One outcome, one tester, one check.
- Do not smooth over a disagreement between speakers. If one person wants
  something and another says "let's not open that today", record both, in their
  words, and leave the decision empty.
- Do not tick a conditional module, or answer `C9` yes, on a hunch.

**Stop and ask a person when:**

- the project ID, or the portfolio manager, is not in the source;
- there is no need record and you would be assigning need IDs that could collide
  with existing ones;
- the source does not make clear whether two complaints are one need or two, and
  the answer changes the tester or the check;
- the user asks you to fill an answer the source does not support — say what the
  source does say, and leave the decision with them;
- you would write outside the repository, or overwrite existing questionnaire
  files.

## 5. How to check it worked, and what to report

Every file must parse, carry the six top-level fields, have all of C0–C11, and
have the full module for each letter in C0 and no other:

```bash
node --input-type=module -e '
import { load } from "./vendor/js-yaml.mjs";
import { readFileSync } from "node:fs";
const mods = { a: "D", b: "S", c: "A" }, size = { D: 6, S: 7, A: 7 };
for (const f of process.argv.slice(1)) {
  const q = load(readFileSync(f, "utf8")), a = q.answers || {}, bad = [];
  for (const k of ["need_id","project","portfolio_manager","mode","date","participants"]) if (!(k in q)) bad.push("missing " + k);
  for (let i = 0; i <= 11; i++) if (!(("C" + i) in a)) bad.push("missing C" + i);
  const want = new Set((a.C0 || []).map((l) => mods[l]));
  for (const m of "DSA") for (let i = 1; i <= size[m]; i++) {
    const k = m + i; if (want.has(m) !== (k in a)) bad.push((want.has(m) ? "missing " : "unexpected ") + k);
  }
  const empty = Object.entries(a).filter(([k, v]) => v === "").map(([k]) => k);
  console.log(f, bad.length ? "\n  ✗ " + bad.join(", ") : "ok", "\n  empty: " + (empty.join(" ") || "none"));
}' workshop/questionnaires/*-questionnaire.yaml
```

Then reread every non-empty answer against its timestamp. The script catches
missing; only you catch invented.

In your reply, per need: one line of what it is, the streams in `C0`, which
conditional modules fired, and which questions are empty and why. Then list:

- **Open questions** for the portfolio manager's follow-up, the most important
  first — a need with no `C5` and no `C6` cannot be closed, so those lead.
- **Disagreements** between the transcript and any need record you read.
- **The closing steps** from the questionnaire that still need a person.

A report that only lists what was filled hides the part the reader most needs.
