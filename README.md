# Informatics Platform – Need Capture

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
- **Versions and merging** — every exported file says which version it is, so an edit a stakeholder
  sends back is merged question by question, and earlier versions can be compared and restored.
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
node scripts/test-answers.mjs           # answer shapes, including the multiple choice
node scripts/test-sort.mjs              # ordering of the start page's list
node scripts/test-versions.mjs          # versions: fingerprints, stamps, merging an edit
```

## Documentation

The detail lives in [`docs/`](docs/), so this page stays readable.

| | |
| --- | --- |
| [Using the app](docs/using-the-app.md) | The start page, several captures at once, bulk export, import and delete, and how answers reach the team. |
| [Versions and merging edits](docs/versions.md) | Keeping versions of a capture, and merging an edited file a stakeholder sends back. |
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
  js/versions.js             versions: fingerprints, export stamp, three-way merge (pure, no DOM)
  js/app.js                  views and routing
assets/bright-mark.png       BRIGHT Biofoundry mark (favicon + header)
vendor/js-yaml.mjs           js-yaml 4.2.0
config.json                  site settings (title, organisation, contact email)
templates/                   needs statement (served) + specification shape + generated index.json
scripts/build-template-index.mjs   regenerates templates/index.json
scripts/validate-need-yaml.mjs     checks a need file before it is opened in the app
scripts/test-bundle.mjs            checks the bulk export/import bundle format
scripts/test-answers.mjs           checks the answer shapes and the conditions that read them
scripts/test-sort.mjs              checks the start page's ordering
scripts/test-versions.mjs          checks versions and merging
.claude/skills/need-capture/       agent skill: free text -> one need file per need
docs/                        the documentation linked above
.github/workflows/pages.yml  deploys the site to GitHub Pages
LICENSE                      MIT
```

## Contributing

`main` is governed by the [**Protect main** ruleset](https://github.com/biosustain/IP-need-capture-tool/rules/28151548):
no direct pushes, no force pushes, no deletion, and every change arrives as a pull request with one
approving review. Merge, squash and rebase are all allowed.

```bash
git checkout main && git pull
git checkout -b <branch>
# ...make the change, commit...
gh pr create --base main
```

Two details that catch people out. A commit GitHub cannot attribute to a user account — which
covers most agent-written work — needs an approval beyond the required one. And repository admins
can bypass the ruleset: since it requires no status check, that single review is the only gate
`main` has.

The agent skills under `.claude/skills/` are developed on the long-lived `workshop` branch and
reach `main` as one reviewed pull request per batch, so work in progress never touches the deployed
site. That branch's model and checks are in
[`CONTRIBUTING.md` on `workshop`](https://github.com/biosustain/IP-need-capture-tool/blob/workshop/CONTRIBUTING.md).

## License

[MIT](LICENSE) — © 2026 BRIGHT Informatics Platform, Technical University of Denmark (DTU).

Use it, fork it, adapt it for your own group; just keep the copyright and permission notice. The
questionnaire templates in [`templates/`](templates/) are covered by the same license, so you are
free to reuse and adapt the questions as well as the code.

The one piece of third-party code is [js-yaml](https://github.com/nodeca/js-yaml) 4.2.0, vendored
at [`vendor/js-yaml.mjs`](vendor/js-yaml.mjs) and also MIT; its notice is kept alongside it in
[`vendor/js-yaml.LICENSE`](vendor/js-yaml.LICENSE) and must stay there in any redistribution.
