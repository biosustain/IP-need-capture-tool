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

Everything below documents the web app on `main`. You do not need it to write a
skill, but the questionnaire, the need format and the validator it describes are
the contract your skill writes against.

A small static web app for collecting project data **needs** from clients of the BRIGHT
Informatics Platform. Questionnaires are plain Markdown templates; clients answer them section by
section, review their answers, and send the exported file to the team by email.

Everything runs in the browser. There is no server, no account and no network call beyond loading
the site itself: answers never leave the client's machine until they choose to send the file. No
build step and no framework: HTML, CSS and ES modules, plus a vendored copy of
[js-yaml](https://github.com/nodeca/js-yaml) (MIT).

The app is the first step of a two-stage workflow — it deliberately collects needs, not
requirements. See [From needs to requirements](docs/needs-to-requirements.md).

**[Open the app →](https://biosustain.github.io/IP-need-capture-tool/)**

## What it does

- **One step per `##` section**, progress per section, autosave in the browser.
- **Export and view** — YAML (canonical), JSON, or the Markdown template filled in. Anything
  exported can be opened in the app again to view, edit or re-export.
- **Several questionnaires at once** — one template answered separately per project, each with its
  own name, progress and place in the sort order.
- **Export, import and delete in bulk** — move a whole set of captures as one bundle file, bring
  them back the same way, or clear a shared machine.
- **Add a template** by dropping a `.md` file into [`templates/`](templates/).

## Run locally

```bash
node scripts/build-template-index.mjs   # after adding/editing templates
python3 -m http.server 8000             # any static server works
# open http://localhost:8000
```

Opening `index.html` straight from disk does not work, because browsers block `fetch` and modules
on `file://`.

```bash
node scripts/test-bundle.mjs            # bundle format: round trip and import planning
node scripts/test-sort.mjs              # ordering of the start page's list
```

## Documentation

The detail lives in [`docs/`](docs/), so this page stays readable.

| | |
| --- | --- |
| [Using the app](docs/using-the-app.md) | The start page, several captures at once, bulk export, import and delete, and how answers reach the team. |
| [Two need forms](docs/need-forms.md) | Short form against long form: what each asks, what the short one drops, and why. |
| [The capture skill](docs/capture-skill.md) | Turning a transcript or notes into one need file per need, and checking it before anyone reads it. |
| [From needs to requirements](docs/needs-to-requirements.md) | Why this collects needs rather than requirements, and what each of the two YAML exports is for. |
| [Writing templates](docs/writing-templates.md) | The Markdown conventions, conditional and repeating sections, and where answer keys come from. |
| [Answer file format](docs/answer-format.md) | The canonical YAML a questionnaire exports, and the bulk bundle. |
| [Publishing](docs/deploying.md) | GitHub Pages setup, the contacts a client is told to write to, and direct links to one template. |
| [How this app was built](docs/how-this-was-built.md) | Who wrote which part, and how to treat the code. |

## Repository layout

```
index.html, css/, js/        the app
  js/markdown.js             Markdown parser (no dependencies)
  js/template.js             Markdown template -> questionnaire model
  js/answers.js              answer model, YAML/JSON/Markdown export, import
  js/sort.js                 ordering the start page's list (pure, no DOM)
  js/app.js                  views and routing
assets/bright-mark.png       BRIGHT Biofoundry mark (favicon + header)
vendor/js-yaml.mjs           js-yaml 4.2.0
config.json                  site settings (title, organisation, contact email)
templates/                   needs statement (served) + specification shape + generated index.json
scripts/build-template-index.mjs   regenerates templates/index.json
scripts/validate-need-yaml.mjs     checks a need file before it is opened in the app
scripts/test-bundle.mjs            checks the bulk export/import bundle format
scripts/test-sort.mjs              checks the start page's ordering
scripts/lint-skills.mjs            checks an agent skill's frontmatter, size and links
.claude/skills/need-capture/       agent skill: free text -> one need file per need
docs/                        the app documentation linked above
.claude/skills/meeting-audio-notes/  agent skill: a recording -> summary, decisions, actions
workshop/                    retreat workshop: plan, setup, skill menu, sample needs
CONTRIBUTING.md              branching, the skill scaffold, and the checks CI runs
.github/workflows/pages.yml  deploys the site to GitHub Pages
.github/workflows/checks.yml tests, skill lint and need validation on pull requests
LICENSE                      MIT
```

## Contributing

The web app lives on `main` and deploys to GitHub Pages on every merge into it.
The agent skills are developed on a long-lived `workshop` branch and merged into
`main` in batches, so work on a skill can never change the live site.

```
main ───────────────── the live app. Protected: pull request plus one approving
  │                    review, no direct pushes, no force pushes, no deletion.
  └─ workshop ──────── agent skills. Target this with your pull request.
       └─ skill/<name>
```

**`main` is governed by the [Protect main ruleset](https://github.com/biosustain/IP-need-capture-tool/rules/28151548).**
Updates and deletions are restricted, force pushes are blocked, and every pull
request needs one approving review. Two details to know: a commit GitHub cannot
attribute to a user account — which covers most agent-written work — needs an
approval beyond that one, and repository admins can bypass the whole ruleset.
Since it requires no status check, that single review is the only gate `main` has.

**`workshop` carries no ruleset at all.** Pull requests into it merge without an
approval, which is what makes it usable inside a 90-minute session. One skill,
one branch, one pull request is a convention held up by review and by
[`CONTRIBUTING.md`](CONTRIBUTING.md), not by GitHub — so it is on us, not on a
rule, to keep two people off the same skill.

[`CONTRIBUTING.md`](CONTRIBUTING.md) has the branching model, the skill scaffold,
what makes a good skill here and the five commands CI runs.
[`workshop/`](workshop/) holds the retreat workshop: the plan, a setup checklist,
a menu of nine pre-scoped skills, the slide deck, and a fictional sample
transcript and sample needs that can be shared publicly because no real project
is in them.

## License

[MIT](LICENSE) — © 2026 BRIGHT Informatics Platform, Technical University of Denmark (DTU).

Use it, fork it, adapt it for your own group; just keep the copyright and permission notice. The
questionnaire templates in [`templates/`](templates/) are covered by the same license, so you are
free to reuse and adapt the questions as well as the code.

The one piece of third-party code is [js-yaml](https://github.com/nodeca/js-yaml) 4.2.0, vendored
at [`vendor/js-yaml.mjs`](vendor/js-yaml.mjs) and also MIT; its notice is kept alongside it in
[`vendor/js-yaml.LICENSE`](vendor/js-yaml.LICENSE) and must stay there in any redistribution.
