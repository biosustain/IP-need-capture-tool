# Sample questionnaires

**Entirely fictional.** Produced by the
[`questionnaire-fill`](../../.claude/skills/questionnaire-fill/) skill from
[`sample-transcript.md`](../sample-transcript.md) — one 25-minute interview, three
needs — and kept here so the skill has a worked output to be judged against.

```bash
python3 .claude/skills/questionnaire-fill/check.py workshop/sample-questionnaires/*.yaml
```

## What to look at

The interesting column is the one on the right.

| | C0 | Answered | Unanswered | What it shows |
| --- | --- | --- | --- | --- |
| [NEED-0001](P9.9-NEED-0001-questionnaire.yaml) | a — data | 15 | 7 | A need that is ready. Check, tester and date are all settled, and the Instruments module fired on C4 with only one of its four questions answerable. |
| [NEED-0002](P9.9-NEED-0002-questionnaire.yaml) | b — software | 11 | 11 | `C5` is empty because *"I'd just know, wouldn't I"* failed the probe and the interviewer said so in the room. `C9` is yes, which fires the Automation module. |
| [NEED-0003](P9.9-NEED-0003-questionnaire.yaml) | c — analysis | 8 | 11 | Six of twelve core questions unanswered, including all three the closing checklist asks to confirm. Not ready for a DRS, and the file says so. |

A questionnaire with no `unanswered` block, drafted from this transcript, is wrong.
The session ended on the point:

> Where I've left something blank it's because we didn't settle it, not because I
> forgot. — [35:00]

Every entry under `unanswered` carries the reason it is empty: *not raised*,
*deferred*, or *answer failed the probe*. Those three are not the same thing, and
only the second and third are worth a follow-up call.
