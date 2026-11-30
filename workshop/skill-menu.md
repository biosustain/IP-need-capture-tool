# The menu — nine skills to pick from

Pick one. Come to the session with a first and a second choice.

**Pick the stage you already do by hand.** The value of a skill is your judgement
written down, not the Markdown. If you have never run triage, do not write the
triage skill.

**Pick small.** Difficulty is marked, and it is honest. In 42 minutes a `●` skill
finishes, lints clean, merges, and gets used next week. A `●●●` skill produces an
impressive branch nobody runs. A merged small skill beats an unfinished large one
— and if you finish early, the extra work is writing the validator script for
your own output.

What everything below shares: it takes files from this repository, produces files
in this repository, refuses to invent what the source does not say, and stops at
its own stage.

| # | Skill | Stage | Difficulty |
| --- | --- | --- | --- |
| 1 | [`need-followup`](#1-need-followup) | 1½ | ● |
| 2 | [`need-kpis`](#2-need-kpis) | 7 | ● |
| 3 | [`need-to-issue`](#3-need-to-issue) | 4→5 | ● |
| 4 | [`acceptance-check`](#4-acceptance-check) | 6 | ●● |
| 5 | [`need-review`](#5-need-review) | 3 | ●● |
| 6 | [`triage-route`](#6-triage-route) | 4 | ●● |
| 7 | [`capability-align`](#7-capability-align) | 3 | ●● |
| 8 | [`capability-register`](#8-capability-register) | 6 | ●● |
| 9 | [`drs-draft`](#9-drs-draft) | 2 | ●●● |

---

## 1. `need-followup`

**Stage 1½ · ● · Best first skill in the room**

The capture is honest about what it does not know. Somebody still has to go and
ask. This skill reads needs with gaps and writes the email that closes them.

| | |
| --- | --- |
| **Takes** | one or more `*-need.yaml` files |
| **Produces** | one Markdown email draft per project lead, naming each need and the exact question each gap raises |
| **Must not** | guess the answers; soften the gaps into "please confirm"; ask about anything the file already answers |
| **Done when** | run on `sample-needs/`, it asks J. Okonkwo what counts as drift numerically, who signs off the method, and whether it is wanted before February — the three things NEED-0003 explicitly does not settle |

Why it is a good first skill: the gaps are already machine-detectable (the
validator warns about them), so the skill's whole job is turning a warning into
a sentence a human will answer. And the platform needs it on Monday.

## 2. `need-kpis`

**Stage 7 · ● · The slide says "KPIs?" with a question mark**

Stage 7 is a question mark on the pipeline diagram. Make it a number.

| | |
| --- | --- |
| **Takes** | a directory of `*-need.yaml` files |
| **Produces** | a Markdown table: needs per project, stream split from `C0`, share with an acceptance check, share with a named tester, share with a date, flags raised, oldest unanswered gap |
| **Must not** | rank projects, or read a low score as a bad project — a project with honest gaps scores worse than one with invented answers, and the metric must say so |
| **Done when** | run on `sample-needs/`, it reports 3 needs, 1 of 3 with an acceptance check, 2 of 3 with a tester, and names NEED-0003 as the least settled |

Pair it with a script in `scripts/` that computes the counts, and let the skill
do the reading-out. That split — script counts, skill interprets — is the pattern
worth demonstrating.

## 3. `need-to-issue`

**Stage 4→5 · ● · Closes the gap between the board and the work**

| | |
| --- | --- |
| **Takes** | one `*-need.yaml` |
| **Produces** | a GitHub issue body — title, the need in the requester's words, the acceptance check as the definition of done, the tester as the sign-off, out-of-scope as a section — and the `gh issue create` command to file it |
| **Must not** | write the implementation; invent a definition of done when `C5` is empty — instead refuse and say the need is not ready to become an issue |
| **Done when** | NEED-0001 produces a filable issue, and NEED-0003 produces a refusal naming the three missing fields |

The refusal is the feature. An issue with no definition of done is how work
becomes unfinishable.

## 4. `acceptance-check`

**Stage 6 · ●● · "Tester sign-off (need to define how)"**

The pipeline diagram says the sign-off mechanism is undefined. Define it.

| | |
| --- | --- |
| **Takes** | one `*-need.yaml` plus a description of what was delivered |
| **Produces** | a short tester-facing checklist in the requester's own words, with a pass/fail line and a place to sign |
| **Must not** | test what the platform built — test what the requester asked for; add checks the requester never asked for; accept "it looks right" as a check |
| **Done when** | NEED-0001 produces a checklist whose first line is recognisably J. Okonkwo's own sentence: take an export from a run you had nothing to do with, name the strain and medium in every well from the file alone |

The hard part is the voice. A checklist written in platform language gets a
rubber stamp; one written in the requester's own words gets read.

## 5. `need-review`

**Stage 3 · ●● · Schema and quality lint, the human half**

`scripts/validate-need-yaml.mjs` catches shape. This catches judgement.

| | |
| --- | --- |
| **Takes** | a directory of `*-need.yaml` files |
| **Produces** | a review report: needs that are two needs wearing one hat, needs that are the same need twice, solutions in disguise, answers with no source citation, bundles that should split |
| **Must not** | rewrite the needs; treat an empty field as an error — an empty `C5` is often the honest result of a conversation that never got there |
| **Done when** | run on `sample-needs/`, it flags NEED-0002 as a bundle that may need splitting and notes its stated dependency on NEED-0001, without touching either file |

Read the *Splitting* section of the `need-capture` skill first — you are writing
its reviewer.

## 6. `triage-route`

**Stage 4 · ●● · "Triage board (where?)"**

| | |
| --- | --- |
| **Takes** | a directory of `*-need.yaml` files |
| **Produces** | one board table — need, stream from `C0`, who it goes to, dependency order, and what blocks it — plus an explicit "not ready to triage" section |
| **Must not** | set priority (that is the board's call, in the room, not the agent's); invent an owner; silently drop a need it cannot route |
| **Done when** | run on `sample-needs/`, NEED-0002 is ordered after NEED-0001 on the dependency it states, and NEED-0003 lands in "not ready" with the reason |

Deciding where the board actually lives — GitHub Projects, the SO repo,
elsewhere — is a conversation for the retreat, not a thing to settle in the
skill. Produce Markdown; let the destination be somebody else's problem.

## 7. `capability-align`

**Stage 3 · ●● · The question nobody asks early enough**

| | |
| --- | --- |
| **Takes** | one or more `*-need.yaml` files, plus [`capability-register.md`](capability-register.md) |
| **Produces** | per need: already covered / partly covered / new, with the capability ID and one line of why |
| **Must not** | claim coverage from a name match alone — read what the capability actually does; mark a `partial` as covered to make the pipeline look healthier |
| **Done when** | NEED-0003 matches CAP-010 as *partly covered* (growth-rate estimation exists; what counts as drift does not), rather than as covered |

The register in this folder is a stub. Replacing it with the real one is a
legitimate second half of this task.

## 8. `capability-register`

**Stage 6 · ●● · The last step, which is why nobody has written it**

| | |
| --- | --- |
| **Takes** | a validated need plus what was delivered against it |
| **Produces** | a new row for the capability register: ID, what a project can now do, which stream, status, what it does not cover, and a link back to the need |
| **Must not** | register something that has not passed a tester sign-off; write the capability in platform language — write it as what a project can now do |
| **Done when** | given NEED-0001 and a delivered plate-reader export schema, it produces a row a different project could read and recognise as relevant to them |

This is the step that turns delivered work into something reusable, and it is the
one most often skipped. Writing it down is worth more than it looks.

## 9. `drs-draft`

**Stage 2 · ●●● · The big one. Take it only if you know the DRS format well.**

| | |
| --- | --- |
| **Takes** | one `*-need.yaml` (or the app's `questionnaire.yaml` export) |
| **Produces** | a draft Data Requirement Specification against [`templates/requirement-specification-template.md`](../templates/requirement-specification-template.md) |
| **Must not** | fill a section the need does not support — leave it empty and name it as an open question; turn one need into ten requirements to look thorough; write "the system shall" where the need says "I cannot" |
| **Done when** | NEED-0001 produces a reviewable draft, and NEED-0003 produces a mostly-empty one with the open questions listed rather than a plausible specification |

**It will not finish in 42 minutes.** Take it as a frame plus a boundary — the
procedure and the *What not to do* section — rather than a working skill, and say
so in the pull request. A good `What not to do` for stage 2 is worth more to the
platform than a half-working draft generator.
