---
name: questionnaire-gap-check
description: Double-check a filled requirements questionnaire against the transcript it came from, before anyone relies on it. For every empty answer, search the transcript again for anything that answers it; for every filled answer, check that its quote and timestamp really say that. Produces a gap-check report next to the answers file, listing missed information with quotes and timestamps, unsupported answers, and suggested rules for the skill that filled it. Use when someone says "double-check the empty fields", "did we miss anything in the questionnaire", "check the answers against the transcript" or "gap check this questionnaire". Do not use to fill in the questionnaire from scratch (that is requirements-questionnaire or need-capture), and it never edits the answers file itself.
version: 1
---

# Questionnaire gap check

A second read of a filled questionnaire, done by someone who did not fill it.
You are handed an answers file and the transcript it was filled from. You look
in both directions: **empty answers the transcript does answer** (missed), and
**filled answers the transcript does not support** (invented or stretched). You
write a short report. A person decides what changes.

The filling skill is told that empty beats invented, so it leaves things empty
when unsure. This skill exists to catch the cost of that rule: information that
*was* said, but at another point in the meeting, in other words, or about a
neighbouring need.

## 1. What you are given

| | |
| --- | --- |
| **Given** | A filled answers file (the app's YAML, or the Markdown questionnaire from `requirements-questionnaire`), and the transcript or notes it was filled from. |
| **Produces** | `<answers file name>-gap-check.md` beside the answers file. It does not change the answers file. |
| **Ask for, never assume** | The transcript, if it was not given. The source path is usually in the answers file's header or `meta.source`; if it is not there, ask. |

Without the transcript there is nothing to check against. Do not check the answers
against your own idea of what a project like this probably needs.

## 2. The rules

- **A finding needs a quote and a timestamp.** "They probably meant…" is not a
  finding. The reviewer must be able to check it in under a minute.
- **Grade every finding: `strong` or `weak`.** Strong: the transcript answers the
  question directly. Weak: it hints, or answers it for another need. A weak finding
  is still reported, because the reviewer decides, but it is never presented as an answer.
- **Asked-but-not-settled stays empty.** If the question was asked and the answer
  was a deflection ("I'd just know", "I'd have to think about that"), the empty
  field is correct. Say you confirmed it; do not re-propose the deflection.
- **Read the whole transcript for each empty field, not just the need's own
  section.** The usual miss is an answer given ten minutes later, or by a
  different speaker.
- **Never write into the answers file.** It belongs to the portfolio manager.
  Proposals go in the report; a person copies what they accept.
- **Turn repeated misses into rule suggestions.** If the same kind of field was
  missed more than once, propose one rule for the filling skill's *The rules*
  section. This is how the skills get better.

## 3. Procedure

### 1. List every empty and every partial answer first

Before reading the transcript, list from the answers file: each need, each empty
field (`''`), and each answer that says only part was given. Also list the fields
of every triggered module. This list is the checklist; skipping it is how a field
gets missed twice.

### 2. Search the transcript for each one

Read the full transcript once, then go field by field. Look for the question's
meaning, not its words: C8 ("who else needs this") can be answered by "the other
missions have the same problem"; D2 ("frequency") by "after each campaign".

### 3. Check the filled answers the other way

For each filled answer, open its cited timestamp. Flag it if the quote is not
there, if it belongs to a different need, or if the answer says more than the
quote does.

### 4. Look for things that have no field

Contradictions between speakers, dependencies between needs, a name used twice
in incompatible ways. They go in their own section; they are often the most
useful lines in the report.

### 5. Write the report

Use this shape:

```markdown
# Gap check — <answers file>

Source: <transcript>. Checked: <n> empty fields, <n> filled answers.

## Missed information
| Need | Field | Finding | Grade | Source |

## Confirmed empty
| Need | Field | Why it stays empty |

## Unsupported or stretched answers
| Need | Field | Problem | Source |

## Other things found
- ...

## Suggested rules for the filling skill
- ...
```

## 4. What not to do, and when to stop and ask

**Never:**

- Do not fill a field from general knowledge, from the sample needs, or from
  another capture of the same meeting. Only the transcript counts. If another
  file disagrees with the transcript, report the disagreement.
- Do not upgrade a weak finding to strong because it would close a gap.
- Do not re-fill the whole questionnaire. If almost every field looks wrong,
  stop and say so; the questionnaire needs refilling, not a gap check.

**Stop and ask a person when:**

- the answers file and the transcript seem to be about different meetings or projects;
- a finding would change a tester, a date or an acceptance check: report it, and
  name it first in your reply, because those are the fields that close a need.

## 5. How to check it worked, and what to report

Every row in *Missed information* and *Unsupported answers* has a timestamp, and
every empty field in the answers file appears either in *Missed information* or in
*Confirmed empty*. Count them: the totals must match the number of empty fields you
listed in step 1.

In your reply: where the report went, how many strong and weak findings, any
finding that touches C5, C6 or C7, and the suggested rules. Say clearly that the
answers file was not changed.
