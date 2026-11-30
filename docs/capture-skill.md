# From notes to needs: the capture skill

[`.claude/skills/need-capture/`](../.claude/skills/need-capture/) turns free text — an interview
transcript, meeting notes, an email thread, a kick-off summary — into one need file per need, in the
format the app imports.

```
transcript, notes, email
      ↓  /need-capture  (agent skill)
needs/<project>-NEED-0001-need.yaml       one need per file, app import format
      ↓  node scripts/validate-need-yaml.mjs needs/*.yaml
      ↓  app: Open an answers file -> Edit a copy
      ↓  app: Export -> questionnaire.yaml
the DRS drafting agent
```

Each answer carries its question as a `# <key> — <question>` comment above it, so a reviewer reads
the file without the template open beside it:

```yaml
        # C5 — How will you know it works? One concrete check.
        C5: ''
```

The questions are comments rather than data because the app's import reads `key: value`; an answer
written as `{question: …, answer: …}` would not load. `--skeleton` writes a blank file with those
comments generated from the template, so they cannot drift from the questions actually being asked,
and the validator warns about any answer missing one. Structured question-and-answer pairs are what
the app's own **Export → questionnaire.yaml** produces for the DRS agent.

The skill's rule is that an empty field beats a plausible invention: a tester, a date or an
acceptance check that nobody actually stated is left blank and named as an open question, so the
follow-up conversation knows what to ask. Splitting is the other half of its job — one outcome, one
tester, one acceptance check per file.

`scripts/validate-need-yaml.mjs` checks a file before anyone opens it. **Errors** are keys the app
would silently drop into "Other answers"; **warnings** are for the human reviewer — an empty `C5` is
often the honest result of a conversation that never got there. `--questionnaire` prints the DRS
hand-off the app would export, which is the quickest way to see whether a need reads sensibly on its
own.

```bash
node scripts/validate-need-yaml.mjs --questionnaire .claude/skills/need-capture/example-need.yaml
```

---

[← Back to the README](../README.md)
