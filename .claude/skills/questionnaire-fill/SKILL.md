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
| **Produces** | One file per need in the long-form shape the requirements app imports (`template: id: need-capture-template`), named `PROJECT-NEED-NNNN-questionnaire.yaml` and saved beside the need record it belongs to |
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

- **Every answer carries where it came from, and the citation has to resolve.** Put
  the timestamp in square brackets at the end of the answer — `[11:20]`, or
  `[08:12, 09:50]` where it was said over several turns. Two things follow from this,
  and the check script enforces both. A bracket must name a timestamp that actually
  exists in the source: `[11:49]` when the transcript has `11:48` is not a near miss,
  it is a citation to nothing. And anything you put inside quotation marks must appear
  in the source word for word — you may fold whitespace, change a dash, drop the
  speaker's own inner quotes, or capitalise the first letter, and nothing else. One
  substituted word is a quotation of something nobody said.

  Paraphrase freely outside the quotation marks; that is what the brackets are for. But
  the moment you reach for quotation marks you are claiming this is the record, and an
  answer that cannot be traced back is indistinguishable from one you composed.

- **C0 decides which modules you ask.** The questionnaire is explicit: (a) adds module
  D, (b) adds module S, (c) adds module A. Answering a module C0 did not select does
  not make the capture more thorough — it makes it wrong, because it asserts a stream
  the requester did not ask for and the delivery team will plan against it.

- **An answer the questionnaire's own probe would reject is not an answer.** Each
  question carries a probe for exactly this. *"I'd just know, wouldn't I"* fails the C5
  probe — *what would you look at on screen or in a file?* — so C5 stays empty, and
  the quote goes in `raw_notes` as the reason. Writing a plausible check in its place destroys the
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
reference. If the session did not settle it, leave the field empty and write the
reason in `raw_notes` — *not raised*, *deferred*, or *answer failed the probe*. Never
delete the question: a key that is gone reads as a question that did not apply.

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

A trigger that fires and a module you cannot answer is a normal outcome: keep the
section, leave its fields empty, give each a reason. A trigger that did not fire means
the section is absent from the file entirely.

### 5. Write one file per need, in the shape the app imports

Do not write the structure from memory. Start from the skeleton, which prints every
section and every question with the question text as a comment above the field:

```
node scripts/validate-need-yaml.mjs --skeleton need-capture-template
```

Fill it in; delete the stream modules C0 did not select and the conditional modules
whose triggers did not fire; keep the comments. The app ignores them, and a reviewer
reads the file without the questionnaire open beside it.

**An unanswered question keeps its key and takes an empty value.** The file has no
field for *why* it is blank, so the reason goes in `raw_notes` under a heading the
check script looks for:

```yaml
      need_notes:
        # raw_notes — Raw notes for this need
        raw_notes: |
          Not settled in this session:
            C5 — answer failed the probe: "I'd just know, wouldn't I" [23:15]
            C6 — not raised; no tester was named
            S4 — not raised

          Anything else a reviewer would want to read verbatim.
```

The three reasons are **not raised**, **deferred**, and **answer failed the probe**.
They are not the same thing — only the last two are worth a follow-up call — and a
reader looking at an empty field alone cannot tell which one it is.

A reason does not need a citation: *not raised* cites nothing by its nature. But a
reason that quotes the session is held to the same standard as an answer, because it
is the evidence that the gap is real rather than an oversight of yours.

`meta.mode` is `agent` when you drafted this from a record rather than leading the
interview. Do not write `interview`: that claims a person asked the probes live, and
the blank fields are the evidence that nobody did.

## 4. What not to do, and when to stop and ask

**Never:**

- Do not invent an acceptance criterion, a tester or a date. These are the three the
  questionnaire's closing checklist exists to confirm out loud, and they are the three
  most tempting to fill in because their absence makes a file look incomplete. The
  absence is the finding. Leave them empty, give the reason, and name them in your
  report.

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

Every question the questionnaire requires for this need's C0 must be present, and
every one left blank must say why in `raw_notes`. Nothing is absent in silence. Both
halves are decidable by script:

```
node scripts/validate-need-yaml.mjs FILE                 # the app will open it
python3 .claude/skills/questionnaire-fill/check.py FILE   # it traces back to the source
```

The first is the app's own validator: it fails on a key the template does not define,
and warns on a missing acceptance check or tester.

The second is this skill's own rule, in two halves. **Nothing is blank in silence:**
every question C0 requires is present, every blank one has a reason in `raw_notes`, no
module appears that C0 did not select, and C9 is not yes without the Automation
module. **Nothing is unsourced:** it opens the file named in `meta.source` — or
`--source PATH` — and checks every citation against it. Each bracketed timestamp must
exist in that text, and each quotation must appear in it verbatim under the
normalisation above. It reports how much it traced:

```
NEED-0001  C0 a | 6 blank, 6 reasons given
traced to workshop/sample-transcript.md: 20 citations, 24 timestamps, 6 quotations
ok
```

If the source cannot be read — a Teams thread, a conversation nobody saved — it says
so on that line and falls back to checking that citations are present and well formed.
A run whose report does not say *traced to* has not verified anything about the
content of your answers, and you should say that in your reply rather than let the
`ok` stand for more than it does.

It exits non-zero if any of it fails.

In your reply, say which needs you found and where each file went. Then say, per need,
**which questions are unanswered and why**, and which of the three the closing
checklist asks for — acceptance criterion, tester, needed-by date — are not settled.
Say which parts of the *Before capture* checklist you could not do. A report that
lists only what you filled in is a report that hides exactly what the portfolio
manager needs to act on.
