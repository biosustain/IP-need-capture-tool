# Workshop — Agentic skills from needs to capabilities

**Informatics Platform retreat · 2026-12-01 · 90 minutes · 5–6 participants**

Everyone leaves with one agent skill in a pull request against the `workshop`
branch, and the pipeline has fewer gaps than it did at breakfast.

- [Before the day](SETUP.md) — send this to participants the evening before
- [The menu](skill-menu.md) — nine pre-scoped skills to pick from
- [Sample needs](sample-needs/) and [sample transcript](sample-transcript.md) — fictional, safe to share
- [Skill scaffold](skill-template/) — `cp -r` and start
- [Slides](slides/) — the deck, and the script that generates it
- [CONTRIBUTING.md](../CONTRIBUTING.md) — branching, checks, pull requests

---

## Why this workshop exists

Stage 0 and stage 1 of the pipeline work: 19 needs were captured from the
C1-SysBio-Pioreactor pilot by an agent skill, from a survey, a demo session and
feedback sessions. Stage 5 is half-built.

Stages **2, 3, 4, 6 and 7 do not exist.** That is the gap, and it is not a
tooling gap — the format, the validator and the app are all there. It is that
nobody has written down how those stages are done well enough for an agent to do
them. A skill *is* that writing-down.

So the workshop is not "learn to use Claude Code". It is: take the stage you know
best, and write down how you do it, precisely enough that it runs without you.

## What good looks like by the end

Not a finished skill. A skill that:

1. **Lints clean** — `node scripts/lint-skills.mjs .claude/skills/<yours>`
2. **Has been run once on real material** — the sample needs or transcript
3. **Did not invent anything** when run on `P9.9-NEED-0003`, the one with no
   acceptance check, no tester and no date
4. **Is in a pull request** against `workshop`, with the "what it got wrong"
   section filled in honestly

Point 3 is the one that matters. A skill that reads NEED-0003 and produces a
confident, complete-looking output has failed, however polished it is.

## Run of show

| Time | | What happens |
| --- | --- | --- |
| **00:00** | 3 min | **Intro slides.** Where the pilot got to; which stages are missing; why a skill is the artefact. |
| **00:03** | 10 min | **Demo: the whole loop in one go.** See below. |
| **00:13** | 10 min | **Setup and pick.** Clone, `git checkout workshop`, branch. Pick from [the menu](skill-menu.md) — board or shout-out so no two people take the same one. |
| **00:23** | 42 min | **Build.** Two checkpoints, below. |
| **01:05** | 15 min | **Show and tell.** 2 minutes each, demoed on `P9.9-NEED-0003`. |
| **01:20** | 10 min | **Close.** What merges, what the pipeline looks like tomorrow, who owns what. |

### The demo (00:03–00:13)

Run it live, on the fictional material, start to finish. Ten minutes, no slides.

```bash
# 1. raw material in
cat workshop/sample-transcript.md          # a fictional kick-off interview

# 2. the skill does the stage
#    in Claude Code: "capture the needs in workshop/sample-transcript.md"
#    -> .claude/skills/need-capture/ fires on the description alone

# 3. the output is checkable by a script, not by eye
node scripts/validate-need-yaml.mjs workshop/sample-needs/*.yaml

# 4. and by a human, in the app
node scripts/build-template-index.mjs && python3 -m http.server 8000
#    Open an answers file -> P9.9-NEED-0003 -> Edit a copy
```

Three things to say out loud while it runs, because they are the whole workshop:

- **The description is the routing decision.** Show the `description:` line in
  `need-capture/SKILL.md`. Nothing else decides whether the skill fires. Most
  failed skills are failed descriptions.
- **Empty beats invented.** Open NEED-0003. `C5`, `C6`, `C7` are blank and
  `raw_notes` says why. That is the skill succeeding. A specification whose gaps
  are visible beats one that reads as complete and is not.
- **A skill stops at its stage.** `need-capture` refuses to write requirements,
  and says so in *What not to do*. The next stage is somebody's pull request this
  afternoon.

### Checkpoints during the build

**00:38 — read your description out loud, to the person next to you.** Not the
body: the `description` field. If they cannot tell from it alone when the skill
should fire and when it should not, fix that before writing another line of body.
This catches more problems than anything else in the session, and it costs three
minutes.

**00:52 — run it on `workshop/sample-needs/P9.9-NEED-0003-need.yaml`.** The need
with no check, no tester and no date. Did your skill invent one? If it produced a
tester, a deadline or an acceptance criterion that is not in the file, add the
rule that stops it. That rule is the most valuable thing you will write today.

## Facilitation notes

**Keep them off `main`.** The Pages workflow deploys on a push to `main` and
nothing else, so a mistake on `workshop` cannot reach the live site. Say this
once at the start — people are more willing to experiment when they know what
they cannot break.

**Expect setup to be the main time sink.** [SETUP.md](SETUP.md) goes out the
evening before precisely so that 00:13–00:23 is picking, not installing. Have a
fallback ready: anyone whose environment is broken pairs with someone whose works
and drives the writing instead. The skill is prose. Pairing costs nothing.

**Push back on ambition, hard.** The instinct is to build the DRS drafting skill
in 42 minutes. It will not finish, and an unfinished one teaches nothing. The
small mechanical ones — the KPI counter, the follow-up questions, the issue
writer — finish, merge, and get used next week. Say explicitly that a merged
small skill beats an impressive branch.

**Steer towards what they already know.** The person who runs triage should write
the triage skill. The value is in their judgement being written down, not in the
Markdown. If someone is stuck, ask them to narrate what they do by hand and write
that down verbatim; that transcript *is* the first draft.

**Collect what did not work.** The failures are the retreat's actual output.
Where did a skill fire that should not have? Where did it invent? Keep a running
list on the board and carry it into the close.

### Risks

| Risk | What to do |
| --- | --- |
| No agent installed, or no org access | Pair. Driver writes, navigator runs. |
| Everyone picks stage 2 | The menu is ordered by difficulty on purpose; allocate out loud. |
| Someone finishes in 20 minutes | Send them at a validator script for their own skill's output. |
| Nobody's skill works | Fine. Merge the SKILL.md anyway and say so in the close — writing the stage down is the deliverable; the running is next week's. |
| Debate about the format eats the room | Park it on the board. The format is not today's question. |

## The close (01:20–01:30)

1. **Merge what is green, live.** Opening a pull request and seeing it merge in
   the room is the thing people remember.
2. **Read the failures list off the board.** Those become issues.
3. **Say what the pipeline looks like tomorrow** — which of 2, 3, 4, 6, 7 now have
   a first draft and which are still empty.
4. **Name an owner per merged skill.** A skill with no owner rots in one sprint.
5. **Say when `workshop` merges into `main`,** so people know their work ships.

## Materials checklist

- [ ] [SETUP.md](SETUP.md) sent the evening before
- [ ] `workshop` branch pushed, repository public, issues enabled
- [ ] Menu issues opened and labelled `skill` (`bash workshop/create-issues.sh`)
- [ ] Demo rehearsed once end to end, including the app on `localhost:8000`
- [ ] [Slides](slides/IP-retreat-workshop.pptx) open, presenter notes visible
- [ ] Board or shared doc for picks and for the failures list
- [ ] Your own repository clean and on `workshop` — you will be sharing the screen
