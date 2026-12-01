---
name: questionnaire-fill
description: Fill the requirements questionnaire from a capture session — an interview transcript, meeting notes, a call recording write-up or an email thread — by answering its numbered questions, C0 routing first, then C1 to C11, then only the stream and conditional modules that C0 and the answers trigger. Produces one questionnaire YAML per need, every answer carried back to a timestamp in the source, and every question that was not settled listed with the reason it was not. Use when someone asks to fill in the requirements questionnaire, answer C0 to C11 from a transcript, turn an interview into questionnaire.yaml, or prepare a capture for the DRS drafting agent. Do not use to write the DRS or the requirements themselves, and never to invent an answer the session did not give.
---

# Fill the requirements questionnaire from a capture session

You are given the record of a capture session and the questionnaire that session was
meant to complete. You answer the questionnaire's numbered questions from what was
actually said, and you produce one YAML file per need. What exists afterwards is a
file the DRS drafting agent can read directly, and — just as important — an explicit
list of the questions the session did not settle, so the portfolio manager knows what
to ask next time rather than discovering it three weeks later.

This is the collection step, not the conversion step. The questionnaire says it
plainly: *collection = questionnaire, conversion = agent.* You are the first half.

## 1. What you are given

The source is whatever the session left behind: a transcript with timestamps, notes
someone typed during the call, a thread of emails, a meeting summary. It is not
structured, it is not in question order, and the answer to C5 may well appear before
the answer to C1. Read all of it before you write anything.

| | |
| --- | --- |
| **Given** | The session record (a path to a transcript, notes, or a pasted thread) and [`workshop/3-requirements-questionnaire.md`](../../../workshop/3-requirements-questionnaire.md), which holds the question set, the probes and the module triggers |
| **Produces** | One file per need, `PROJECT-NEED-NNNN-questionnaire.yaml`, saved beside the need record it belongs to |
| **Ask for, never assume** | The `need_id` and `project` to file each need under, and the portfolio manager who owns the questionnaire. None of these is in the transcript, and a guessed ID files the capture against the wrong project |

If the session record was not supplied, ask for it. Do not work from a summary of a
transcript, from a filename, or from your memory of a similar session.

## 2. The rules

These are the judgements that make the difference between a questionnaire and a
tidy-looking file.

- **One questionnaire per need, not one per session.** A session is a conversation; a
  need is the unit the DRS is drafted from. The sample transcript is one meeting and
  three needs, with different streams, different testers and different dates. Filing
  them together would force one C0, one C5 and one C7 onto three unrelated things.

- **Every answer carries where it came from.** Put the timestamp, or the line
  reference, at the end of the answer in square brackets. An answer with no source is
  indistinguishable from an answer you composed, and the person reviewing this cannot
  tell the difference by reading it.

- **C0 decides which modules you ask.** The questionnaire is explicit: (a) adds module
  D, (b) adds module S, (c) adds module A. Answering a module C0 did not select does
  not make the capture more thorough — it makes it wrong, because it asserts a stream
  the requester did not ask for and the delivery team will plan against it.

- **An answer the questionnaire's own probe would reject is not an answer.** Each
  question carries a probe for exactly this. *"I'd just know, wouldn't I"* fails the C5
  probe — *what would you look at on screen or in a file?* — so C5 is unanswered, and
  the quote goes in `raw_notes`. Writing a plausible check in its place destroys the
  only signal that this need is not ready.

- **Record the solution they asked for, then find the need underneath it.** Requesters
  arrive with "we need a spreadsheet template". That belongs in C2, as what they said.
  C3 is *why do you need that*, asked again of each answer until the answers stop
  changing — and C3 is where the need goes. If C3 restates the solution, you have not
  reached the bottom yet; say so rather than dressing it up.

- **Keep their words.** Normalise formatting, never vocabulary. If they say "drift",
  the answer says drift, not "phenotypic instability". The requester has to recognise
  their own need when this is read back to them, and the acceptance criterion has to
  mean the same thing to them in February as it did in the room.

## 3. Procedure

### 1. Read the whole source before answering anything

Answers are scattered and some arrive as corrections of earlier ones. A requester who
says one thing at 08:20 and contradicts it at 31:20 has given you one answer, not two,
and you can only tell which by having read both. This is the step that is tempting to
skip — answering as you read is faster and produces a worse questionnaire every time.

While reading, note what the questionnaire's *Before capture* checklist asked for: the
project's existing needs, the functionality table, the grant deliverables. You almost
certainly do not have those. Say so in your report rather than pretending the
checklist was met.

### 2. Split the session into needs

A new need starts where the stream, the tester, the acceptance criterion or the
needed-by date changes. Explicit markers help — *"Next thing"*, *"Mine is downstream"*,
*"The real question underneath all of this"* — but the test is the four fields, not the
phrasing. Give each need a one-line description in the requester's words before you
answer a single question about it; if you cannot, you have not found the boundary.

### 3. Answer C0, then C1 to C11

C0 first, because it decides what else you ask. Then work through the core questions.
For each one: find the answer, quote or paraphrase it closely, append the source
reference. If the session did not settle it, leave it out of `answers` and put it in
`unanswered` with the reason — *not raised*, *deferred*, or *answer failed the probe*.

### 4. Add the modules C0 selected, and only the conditional modules whose triggers fired

Stream modules: `D1`-`D6` for (a), `S1`-`S7` for (b), `A1`-`A7` for (c). Conditional
modules, with the IDs the check script expects:

| Module | Trigger | IDs |
| --- | --- | --- |
| Instruments | C4 or D5 names an instrument or robot | `IN1`-`IN4` |
| Sharing and IP | External partners, publication or company data | `SH1`-`SH3` |
| Personal and clinical data | Human samples or participant data | `PD1`-`PD4` |
| Automation and agents | C9 is yes | `AU1`-`AU3` |
| External programme | The need comes from an externally funded programme | `EP1`-`EP4` |

A trigger that fires and a module you cannot answer is a normal outcome: list the IDs
in `unanswered`. A trigger that did not fire means the module is absent entirely.

### 5. Write one file per need

```yaml
need_id: NEED-0001
project: P9.9
portfolio_manager: R. Halvorsen
mode: agent              # interview | agent | self-service
date: '2026-11-18'
source: workshop/sample-transcript.md
participants: [J. Okonkwo, R. Halvorsen]
need_description: One line, in the requester's words.
answers:
  C0: [a]
  C1: "... [08:20]"
  D1: "... [10:40]"
unanswered:
  C9: Not raised for this need.
  D3: Deferred — no standard named, and nobody in the room owned the question.
raw_notes: |
  Quotes that did not fit a field, and anything a reviewer would want to see verbatim.
```

`mode` is `agent` when you drafted this from a record rather than leading the
interview. Do not write `interview`: that claims a person asked the probes live, and
the difference is exactly what the gaps in `unanswered` are evidence of.

## 4. What not to do, and when to stop and ask

**Never:**

- Do not invent an acceptance criterion, a tester or a date. These are the three the
  questionnaire's closing checklist exists to confirm out loud, and they are the three
  most tempting to fill in because their absence makes a file look incomplete. The
  absence is the finding. Put them in `unanswered` and name them in your report.

- Do not write requirements or DRS text. The tell is the word *shall*, and the second
  tell is a sentence that describes a system rather than a need. If you catch yourself
  specifying how something should be built, you have crossed into the next step, which
  belongs to the drafting agent.

- Do not tidy the shape of what you were given — merging two needs because one is thin,
  splitting one to look thorough, or smoothing a contradiction between two speakers.
  Where the source contradicts itself, record both and say which is later.

- Do not answer a module whose trigger did not fire, and do not carry an answer from
  one need's questionnaire into another's because it "obviously applies too".

**Stop and ask a person when:**

- The `need_id`, `project` or portfolio manager was not supplied.
- A need's C0 is genuinely ambiguous between streams in a way that changes which
  module gets asked — guessing here sends the capture to the wrong delivery team.
- The source names a real person, instrument or project and the output would leave
  this repository.
- Someone in the session explicitly handed a question to a named person who was not
  there. That is a deferral with an owner, not a gap, and it needs a human to chase.

## 5. How to check it worked, and what to report

Every question the questionnaire requires for this need's C0 must appear exactly once,
in `answers` or in `unanswered`. Nothing may be silently absent. That is decidable by
script:

```
python3 .claude/skills/questionnaire-fill/check.py PATH-TO-questionnaire.yaml
```

It reports missing IDs, IDs that belong to a module C0 did not select, answers with no
source reference, and the one trigger it can decide on its own — C9 is yes with no
Automation module present. It exits non-zero if anything is missing.

In your reply, say which needs you found and where each file went. Then say, per need,
**which questions are unanswered and why**, and which of the three the closing
checklist asks for — acceptance criterion, tester, needed-by date — are not settled.
Say which parts of the *Before capture* checklist you could not do. A report that
lists only what you filled in is a report that hides exactly what the portfolio
manager needs to act on.
