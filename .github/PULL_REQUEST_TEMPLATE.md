<!--
Target `workshop`, not `main`, unless this changes the web app itself.
See CONTRIBUTING.md.
-->

## What this is

<!-- One sentence. Which pipeline stage (0-7) does it belong to? -->

Stage:

## In and out

| | |
| --- | --- |
| **Takes** | <!-- a transcript? a need file? a directory of needs? --> |
| **Produces** | <!-- what files, where, in what format --> |

## What I ran it on

<!-- Real material, not a hypothetical. Which file or transcript? -->

## What it got wrong

<!-- The most useful section in this template. What did it invent, miss, or
     over-reach on, and what rule did you add in response? "Nothing" is an
     acceptable answer only if you actually ran it more than once. -->

## What it deliberately does not do

<!-- The neighbouring stage's job that this skill stops short of. -->

## Checks

- [ ] `node scripts/lint-skills.mjs` passes (warnings explained below if any)
- [ ] `node scripts/test-bundle.mjs` and `node scripts/test-sort.mjs` pass
- [ ] If I touched `templates/`, I committed the regenerated `templates/index.json`
- [ ] The skill `description` names the task, the phrasings a user would type, and what it is *not* for
