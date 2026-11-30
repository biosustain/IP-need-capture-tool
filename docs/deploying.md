# Publish on GitHub Pages

The repository is `biosustain/IP-need-capture-tool`.

1. In **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Merge a pull request into `main` — direct pushes are blocked, see
   [Contributing](../README.md#contributing). The workflow rebuilds `templates/index.json` and
   deploys the site to `https://biosustain.github.io/IP-need-capture-tool/`.

The workflow ignores `**/README.md`, so a documentation-only merge does not redeploy the site.

> GitHub Actions minutes are billed for private repositories, and a Pages site built from a private
> repository on the organisation's Team plan is still publicly reachable — access-controlled Pages
> needs GitHub Enterprise Cloud. Since this repository holds no client answers, publishing it as a
> **public** repository is the simpler option: free Actions minutes and free Pages.

Fill in `contacts` in `config.json` before going live — it is the only way a client is told where to
send their answers:

```json
"contacts": [
  { "name": "Ding He", "email": "dinghe@dtu.dk" },
  { "name": "Lea Sommer", "email": "lemad@dtu.dk" }
]
```

List one contact and the dialog names them directly; list several and the client picks whoever they
are working with. A single `"contactEmail": "..."` is still honoured as a fallback.

Share a direct link to one questionnaire with `?template=<id>`, for example
`https://biosustain.github.io/IP-need-capture-tool/?template=need-capture-short`. The id is the
template's filename without `.md`, as listed in [`templates/index.json`](../templates/index.json).

---

[← Back to the README](../README.md)
