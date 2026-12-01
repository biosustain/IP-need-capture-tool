# Sample questionnaires

**Entirely fictional.** Produced by the
[`questionnaire-fill`](../../.claude/skills/questionnaire-fill/) skill from
[`sample-transcript.md`](../sample-transcript.md) — one 25-minute interview, three
needs — in the long form the requirements app imports (`need-capture-template`).

Open one in the app: `node scripts/build-template-index.mjs && python3 -m http.server 8000`,
then *Open an answers file*.

```bash
python3 .claude/skills/questionnaire-fill/check.py workshop/sample-questionnaires/*.yaml
```

## What to look at

The interesting column is the one on the right.

| | C0 | Filled | Blank | What it shows |
| --- | --- | --- | --- | --- |
| [NEED-0001](P9.9-NEED-0001-questionnaire.yaml) | a — data | 19/53 | 6 | A need that is ready. Check, tester and date are all settled. The Instruments module fired on C4 and three of its four questions could not be answered. |
| [NEED-0002](P9.9-NEED-0002-questionnaire.yaml) | b — software | 14/53 | 11 | `C5` is blank because *"I'd just know, wouldn't I"* failed the probe and the interviewer said so in the room. `C9` is yes, which fires the Automation module. |
| [NEED-0003](P9.9-NEED-0003-questionnaire.yaml) | c — analysis | 11/53 | 11 | Seven of twelve core questions blank, including all three the closing checklist asks to confirm. Not ready for a DRS, and the file says so. |

A file drafted from this transcript with nothing blank is wrong. The session ended on
the point:

> Where I've left something blank it's because we didn't settle it, not because I
> forgot. — [35:00]

The app has no field for *why* something is blank, so every blank question has a line
in `raw_notes` under `Not settled in this session:` giving one of three reasons — **not
raised**, **deferred**, or **answer failed the probe**. Those are not the same thing,
and only the last two are worth a follow-up call. `check.py` holds every blank field to
having one.

## Known limitation

`node scripts/validate-need-yaml.mjs` cannot read these files. Its per-need checks are
hard-coded to the short form — it looks for a `need:` section and for `D0`/`S0`/`A0`,
where the long form has `need_details`, `routing_question`, `core_questions` and
`D1`-`D6`. It reports the same two false errors on every long-form file, including the
five real ones in `.local-assets/needs/`. The app itself reads them correctly; only the
command-line validator is blind. These files are deliberately not in the CI validation
step for that reason.
