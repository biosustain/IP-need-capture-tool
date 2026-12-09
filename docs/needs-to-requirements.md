# From needs to requirements

The app deliberately collects **needs**, not requirements. Asking a project team to write
"the system shall…" produces solutions dressed as requirements; asking what goes wrong today and
what they need to be able to do produces something a platform team can actually prioritise.

```
templates/needs-statement-template.md     the questionnaire the app serves
          ↓  client fills it in, exports the filled Markdown
    /needs-to-requirements                 agent skill, run by the platform team
          ↓  writes a document against
templates/requirement-specification-template.md
```

The hand-off is a file, and there are two YAML exports because they answer different questions:

| Export | For | Shape |
| --- | --- | --- |
| **questionnaire.yaml — this need only** | the DRS drafting agent | one need, named `<project>-<need id>-questionnaire.yaml`. Offered while you are working inside a need. |
| **questionnaire.yaml — all needs** | the DRS drafting agent | the playbook's Part 3 format: `need_id`, `need_description`, `project_id`, `project`, `portfolio_manager`, `mode`, `date`, `participants` at the top level, then `answers` keyed by question ID — each one a `question` and an `answer`, so the file reads without the template beside it — then that need's `raw_notes`. Neither form has a `session_notes` field any more — the long form dropped its *Closing the capture* section in the 2026-12-02 redesign — and the hand-off is one need, not the interview. One document per need — a session with several needs exports them `---` separated, which splits into one file each. The review page also offers each need on its own. |
| **YAML (.yaml)** | this app | the app's own shape, nested by section and including the needs array. This is what **Open an answers file** reads back, so it is the one to keep as an archive. |

Only questions pinned with `{#ID}` reach `questionnaire.yaml`; interviewer helpers such as the
before-capture checklist stay out of the hand-off.

Three fields carry provenance, at three levels:

| Field | Level | What it holds |
| --- | --- | --- |
| `need_description` | per need | One sentence saying what the need is and where in the raw material it came from — a transcript timestamp, a set of notes, a document. The short form has a field of that name; the long form dropped it and states the need in `C3`, which is copied into this header and also kept in `answers`. |
| `raw_notes` | per need | *Need notes*, the last step of each need: the part of the conversation that need came out of. |

So the agent hand-off carries one need and that need's notes; the session record stays in the app's own YAML export.

Both templates are offered on the start page. The needs statement is what you send a project team.
The specification is normally written by the skill, but having it in the app lets the platform team
draft or refine one by hand, and walk through it section by section with the project team.

Note the asymmetry: the skill writes **Markdown**, and the app opens only its own YAML/JSON answer
format. So a specification produced by the skill cannot be loaded back into the app — the template
is there to be filled in, not to display the skill's output.

`requirements.md`, the single combined questionnaire this pair replaced, carries `hidden: true`: it
stays in the repository and is still served, so questionnaires started before the split still open,
but it is not offered to anyone new.

---

[← Back to the README](../README.md)
