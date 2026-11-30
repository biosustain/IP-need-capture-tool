# Informatics Platform – Need Capture

<!-- workshop-banner:start -->
<!-- Specific to the `workshop` branch. Delete this whole block when merging to `main`. -->

## You are on the `workshop` branch

This branch is where the **agent skills** are built — the pipeline that turns raw
material into needs, specifications and capabilities. The web app lives on `main`
and is not what you are here for.

**Retreat workshop · 1 December 2026 · 90 minutes.** Everyone leaves with one
skill in a pull request, and the pipeline has fewer gaps than it did at
breakfast.

### Tonight, ten minutes

```bash
git clone https://github.com/biosustain/IP-need-capture-tool.git
cd IP-need-capture-tool
git checkout workshop                                          # workshop, not main
node scripts/lint-skills.mjs
node scripts/validate-need-yaml.mjs workshop/sample-needs/*.yaml
```

Both should finish with `0 error(s)`. Warnings are expected and are the point.

The hard requirements are **Node 20 or newer** and **push access to this
repository** — [`workshop/SETUP.md`](workshop/SETUP.md) has the two-minute check
for both, and says what to do if either fails. Bring an AI coding agent as well:
[Claude Code](https://claude.com/claude-code) is what the demo is driven in and
the only one that loads a skill from its `description` without being told to, but
any agent can be pointed at a `SKILL.md`, and the file you write is the same
either way.

### The four things to read

| | |
| --- | --- |
| [`workshop/SETUP.md`](workshop/SETUP.md) | Do this tonight. Install, clone, run the checks, pick a first and second choice. |
| [`workshop/skill-menu.md`](workshop/skill-menu.md) | Nine pre-scoped skills, ordered by what actually finishes in 42 minutes. Each is also an [open issue](https://github.com/biosustain/IP-need-capture-tool/issues?q=is%3Aissue+label%3Askill) — comment on one to claim it. |
| [`workshop/README.md`](workshop/README.md) | The plan: run of show, the two checkpoints, and what "done" means. |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Branching, the skill scaffold, and the five checks CI runs. |

The [`slide deck`](https://dtudk.sharepoint.com/:p:/r/sites/InformaticsPlatform-StandardOffice/Delte%20dokumenter/Standards-Office_IP-retreat-workshop_slides.pptx?d=wc1230b33ed9f4a24a1bd6b34b28434f7&csf=1&web=1&e=SdSXum).

### What you are building

A skill is a directory under `.claude/skills/` holding a `SKILL.md`: YAML
frontmatter carrying a `name` and a `description`, then the instructions an agent
follows. **It is prose, not code.**

```bash
cp -r workshop/skill-template .claude/skills/<your-skill>
node scripts/lint-skills.mjs .claude/skills/<your-skill>
```

The scaffold is built around the five things only a human can decide: **what the
agent is given**, **the rules** you would apply that someone else would not, **the
procedure**, **what it must not do and when it must stop and ask you**, and **how
you will check it and what it must report**. Leave one blank and the agent decides
it for you. [`workshop/skill-template/README.md`](workshop/skill-template/README.md)
explains each.

[`.claude/skills/need-capture/SKILL.md`](.claude/skills/need-capture/SKILL.md) is
that frame filled in for one job, and the only skill here that has been used on
real material. Read it for how much detail is enough.

Three rules decide whether a skill is any good here — **the description is the
routing decision**, **a skill stops at its own stage**, and **empty beats
invented**. [`workshop/README.md`](workshop/README.md) says what each one means
and why the third is the one that matters.

### Material you can use safely

[`workshop/sample-needs/`](workshop/sample-needs/) and
[`workshop/sample-transcript.md`](workshop/sample-transcript.md) invent a project,
the people and the instruments, so they sit in a public repository with no client
data in them.

They carry a deliberate gradient of gaps. `P9.9-NEED-0003` has **no acceptance
check, no tester and no date** — run your skill on it. If it produces one of
those, the rule that stops it is the most valuable thing you will write.

### What protects the live app, and what does not

**Target `workshop` with your pull request, never `main`.** Two things stand
between your branch and the live site:

- The Pages workflow runs on a push to `main` and nothing else, so nothing merged
  into `workshop` can change what a client sees.
- `main` is protected by the **Protect main** ruleset: no direct pushes, no force
  pushes, and every change needs a pull request with one approving review. Aim at
  `main` by accident and GitHub refuses it.

So experiment freely.

**`workshop` itself carries no ruleset.** Your pull request into it merges without
waiting for an approval, which is deliberate — it is what lets your skill land
during the session rather than next week. It also means you *could* push straight
to `workshop`. Please don't: the pull request is where the review happens, and the
review is most of the value.

<!-- workshop-banner:end -->

---

## The app this repository ships

The `main` branch deploys a small static web app. More details can be found in [the README there](https://github.com/biosustain/IP-need-capture-tool/tree/main/README.md).