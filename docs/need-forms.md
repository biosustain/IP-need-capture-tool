# Two need forms: short and long

The same need can be captured with either of two templates. They share question IDs, so a file from
one is readable beside a file from the other, and both export the same `questionnaire.yaml`.

| | **Need Capture — short form** | **Need Capture - long form** |
| --- | --- | --- |
| File | `templates/need-capture-short.md` | `templates/need-capture-template.md` |
| Questions per need | 11, plus one paragraph per stream selected | about 50 |
| Fits on | one screen | twelve steps |
| Use it | for most captures, and for anything an agent drafts | when a stream reviewer is in the room and the detail is being settled there and then |

The long form opens with **Need capture metadata** — `need_id`, `bright_mission`, `project_id`, `project_name`, `portfolio_manager`, `mode`, `date`, `participants` — and then asks questions only: the routing question `C0` with its stream-module table, the eleven core questions, the stream module `C0` selects, and the conditional sections. It carries no checklists and no session note. `mode` takes more than one value, because a capture is often more than one thing at once — an agent drafting from a transcript of an interview is `Interview` and `Agent` both — and it exports as a list. Its three options are a starting point rather than a vocabulary: the form has a box for a mode they do not cover, and what is typed there is kept. Add it to the template when it turns out to be the usual thing rather than a one-off.

It has no `need_description` field: `C3`, *why do you need that*, **is** the need statement, so the one sentence and its provenance are written there. The app shows each question's code — `C0`, `C5`, `D4`, `IN2` — beside its label, so a comment about "C5" can be found on screen; the metadata fields and `raw_notes` are left bare.

**What the short form asks per need.** `need_id` and `need_description` (the need in one sentence,
with where it came from), `C0` routing, `C2` what happens today and what this unblocks, `C5` one
acceptance check, `C6` the tester, `C7` when it is needed and what happens if it slips, `C11` what
is out of scope, `F1` five flags, `F2` one line on any flag that is ticked, and `raw_notes`. Each
stream ticked in `C0` adds one paragraph: `D0`, `S0` or `A0`.

**What it drops, and where that work goes instead.**

| Dropped | Why |
| --- | --- |
| `C1` (what decision this supports) | folded into `C2`, which now asks for the cost today *and* what it unblocks — one field, both halves of the rationale |
| `C3` (why do you need that) | that is the need itself; in the short form it is `need_description`, not a separate answer. (The long form goes the other way: it dropped `need_description` and states the need in `C3`.) |
| `C8` (who else needs the same thing) | CI already posts the five nearest requirements and capabilities on every new requirement, and does it better than recall does. The portfolio manager adds `source_projects` at triage. |
| `C9`, `C10` (agent access, DBTL and lifecycle stages) | classification the DRS drafting agent proposes and the portfolio manager confirms. `C9` survives as one flag in `F1`. |
| `C4` (producers and consumers) | belongs with the stream detail; answer it in `D0` or `S0` where it is actually used |
| Modules D, S, A — 20 questions | collapsed to one paragraph each. The 20 questions are specification detail: they are asked at phase 2 by the team that will deliver the thing, not at capture by someone who does not yet know which team that is. |
| Instruments, Sharing and IP, Personal data, Automation, External programme — 18 questions | collapsed to five checkboxes (`F1`) plus one line (`F2`). The flag is what has to be known early, because it changes who must be in the room; the detail follows the flag. |
| `session_notes` | the short form captures one need per file, so the session record has nowhere to live. Neither form asks for it any more: the long form dropped its *Closing the capture* section in the 2026-12-02 redesign, so a whole-session note belongs in `meta` or in the need's own `raw_notes`. |

The cost of the short form is real and worth stating: a capture that stops at eleven questions
leaves more for the specification step, so it needs a stream reviewer later rather than earlier. In
exchange, a need fits on one screen, which is what makes reviewing twenty of them possible.

---

[← Back to the README](../README.md)
