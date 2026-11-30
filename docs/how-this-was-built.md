# How this app was built

This repository is openly an AI-assisted build, and it is worth being precise about who did what.

**Ding He** (<dinghe@dtu.dk>) directed the work: set the requirements, made the design decisions,
reviewed the output and decided what shipped. **Claude Opus 5** (model id `claude-opus-5`), running
in [Claude Code](https://claude.com/claude-code), wrote the application code — the HTML, CSS and
JavaScript under `index.html`, `css/` and `js/`, the build script and the Pages workflow — across a
short series of sessions in October 2026.

The split that matters for anyone reading or reusing this:

- **Questionnaire content is human-authored.** The Markdown templates in [`templates/`](../templates/)
  — the questions, the guidance, the structure of a requirements conversation — are the Informatics
  Platform team's domain work, not generated within this web app implementation phase.
- **Application code is model-generated.** Architecture choices (browser-local
  drafts, no backend, YAML as the canonical format, dropping the submission relay) were made by a
  human (Ding He) and implemented by the model.

Treat the code as you would any contribution you did not write yourself: read it before trusting
it, and verify behaviour rather than assuming it. It is deliberately small, dependency-free and
commented, so it can be read end to end in one sitting — about 1,300 lines of JavaScript across
four modules.

If you change it, you are under no obligation to keep using an AI to do so ;)

---

[← Back to the README](../README.md)
