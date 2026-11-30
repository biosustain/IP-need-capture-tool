# Contributing

This repository holds two things that are maintained differently:

| | Lives in | Branch to target |
| --- | --- | --- |
| **The web app** — the questionnaire site deployed to GitHub Pages | `index.html`, `css/`, `js/`, `vendor/`, `templates/`, `assets/` | `main` |
| **The agent skills** — the pipeline that turns raw material into needs, specifications and capabilities | `.claude/skills/` | `workshop` |

Everything else (`scripts/`, `README.md`, `.github/`) is shared.

## Branches

```
main       ← the live app. Merging here deploys to GitHub Pages. Protected by the
           ← "Protect main" ruleset: pull request plus one approving review,
           ← no direct pushes, no force pushes, no deletion.
  │
  └─ workshop          ← long-lived integration branch for agent skills.
       ├─ skill/<name>       one skill, one branch, one pull request
       ├─ skill/<name>
       └─ fix/<thing>
```

**Target `workshop`, not `main`.** The Pages workflow only runs on a push to
`main`, so nothing you merge into `workshop` can change the live site. The
maintainer merges `workshop` into `main` when a batch of skills is ready to
ship, and that merge is the only moment the live app is touched.

If you genuinely need to change the app itself — a bug in `js/`, a new
questionnaire template — branch from `main` and say so in the pull request, so
it is reviewed as app code rather than as a skill.

```bash
git clone https://github.com/biosustain/IP-need-capture-tool.git
cd IP-need-capture-tool
git checkout workshop
git pull
git checkout -b skill/triage-route
```

## Adding a skill

A skill is a directory under `.claude/skills/` holding a `SKILL.md`. The
frontmatter carries a `name` matching the directory and a `description`; the body
is the instructions the agent follows.

```
.claude/skills/<your-skill>/
  SKILL.md           required. Frontmatter + instructions.
  example-*.yaml     optional. A worked example beats a paragraph of prose.
  scripts/           optional. Anything the skill runs.
```

1. Copy the scaffold: `cp -r workshop/skill-template .claude/skills/<your-skill>`
2. Work through its five headings — what the agent is given, the rules, the
   procedure, what it must not do and when it must stop and ask, and how the
   result is checked and reported. They are the decisions only a human can make;
   [`workshop/skill-template/README.md`](workshop/skill-template/README.md)
   explains each one and what happens when you skip it.
   [`.claude/skills/need-capture/SKILL.md`](.claude/skills/need-capture/SKILL.md)
   is the same frame filled in for one job, and the only skill here that has been
   run on real material.
3. Write the `description` last, once you know what the skill actually does. It
   is the only text an agent sees when deciding whether to load the skill, so it
   must name the task **and** the phrasings a user would type **and** the
   neighbouring task this skill is *not* for.
4. Test it by actually running it on real material — see
   [`workshop/sample-needs/`](workshop/sample-needs/) for input you can use
   without touching client data.

### What a good skill does here

- **It is a transcriber with judgement, not an author.** Every claim traceable to
  the source. An empty field named as an open question beats a plausible
  invention. This rule is the whole reason the pipeline is trustworthy.
- **It stops at its own stage.** Capture does not write requirements; triage does
  not write code. If you catch your skill doing the next stage's job, cut it.
- **It validates its own output** with a script in `scripts/`, so a reviewer runs
  one command rather than reading YAML by eye.
- **It says what is missing** in its final report, not just what it produced.

## Checks

Run these before opening a pull request. They are the same ones CI runs, they
need only Node, and they take about two seconds.

```bash
node scripts/lint-skills.mjs          # skill frontmatter, size, links
node scripts/test-bundle.mjs          # bulk export/import bundle format
node scripts/test-sort.mjs            # start page ordering
node scripts/build-template-index.mjs # regenerate templates/index.json
node scripts/validate-need-yaml.mjs workshop/sample-needs/*.yaml
```

`lint-skills.mjs` **errors** mean the skill will not load, will load under a name
nobody invokes, or breaks the Agent Skills spec — `description` over 1024
characters, `name` over 64, or angle brackets left in the description, which is
usually a `<placeholder>` from the scaffold that was never filled in.
**Warnings** are for the reviewer, and are often the right answer — but somebody
should have read them. It also prints the size of what you wrote, in lines, words
and characters.

If you edited anything in `templates/`, commit the regenerated
`templates/index.json` along with it; CI fails if it is stale.

## Pull requests

One skill per pull request. In the description, say:

- what raw material goes in and what comes out,
- which pipeline stage it belongs to (0–7),
- what you ran it on, and what it got wrong,
- what it deliberately does not do.

The last two matter more than the first two. A pull request that says "it
invented an acceptance check on the third need, so I added a rule" is worth more
to the next person than one that says it worked.

Review is for: does it stay in its stage, does it refuse to invent, is the
description routable, and would someone who did not write it get the same output.

## Licence

MIT, same as the rest of the repository. By contributing you agree your work is
licensed under it.
