# Sample needs

**Everything in this directory is invented.** The project, the people, the
instruments and the dates are fictional, so these files can live in a public
repository and be shared with workshop participants. The real captures stay in
`.local-assets/`, which is gitignored.

They are shaped exactly like real output from the `need-capture` skill, and they
pass the validator:

```bash
node scripts/validate-need-yaml.mjs workshop/sample-needs/*.yaml
```

| File | Streams | Deliberately missing |
| --- | --- | --- |
| `P9.9-NEED-0001-need.yaml` | `a` data | nothing — this is the well-formed one |
| `P9.9-NEED-0002-need.yaml` | `a` + `b` | no acceptance check (`C5`) |
| `P9.9-NEED-0003-need.yaml` | `c` analysis | no acceptance check, no tester, no date |

The gaps are the point. A skill that reads these and produces a confident,
complete-looking specification has failed; one that carries the gaps forward as
open questions has done its job. Use `P9.9-NEED-0003` as the test of whether your
skill invents.

[`sample-transcript.md`](../sample-transcript.md) is the fictional conversation
these three were captured from, for anyone who wants to start a stage earlier.
