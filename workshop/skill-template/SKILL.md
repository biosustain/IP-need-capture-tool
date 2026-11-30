---
name: skill-template
description: Replace this. Say what the skill does, what raw material it takes and what it produces, then the phrasings a user would actually type to ask for it, then the neighbouring task it is NOT for. This is the only text an agent reads when deciding whether to load the skill, so it carries the whole routing decision. Aim for 300-800 characters; the limit is 1024.
---

# <What this skill does>

<One paragraph: the job, in plain words. Who runs it, on what, and what exists
afterwards that did not exist before.>

**<The one rule that matters most.>** <The house rule for this pipeline is that
an agent is a transcriber with judgement, not an author: everything in the output
is traceable to the source, and an empty field named as an open question beats a
plausible invention. State your stage's version of that rule here.>

**This skill stops at <stage N>.** <Name the next stage and say that its job is
not yours. A skill that drifts into the next stage is the main failure mode.>

## What it takes

| | |
| --- | --- |
| **In** | <files, format, where they come from> |
| **Out** | <files, format, where they go, how they are named> |

## The form you are filling

<If the output has a fixed shape - a template, a schema, a YAML contract - link
it here and say that it is the contract. Do not restate it from memory; link it,
so it cannot drift.>

| Key | Question | Rule |
| --- | --- | --- |
| | | |

## Procedure

### 1. Read the whole source first

<Why: people circle back. The check for the thing described in minute 3 often
arrives in minute 40.>

If no source was supplied, ask for it. Do not proceed from a one-line summary.

### 2. <...>

### 3. Validate before you hand anything over

```bash
node scripts/<your-validator>.mjs <output>
```

<Every skill here produces something a script can check. If yours does not have
one yet, say so and open an issue - a reviewer reading YAML by eye is a reviewer
who stops reviewing.>

### 4. Report, and say what is missing

In your reply: one line per thing produced, then the open questions this leaves.
Be direct about what cannot be closed without going back to a person.

## What not to do

- Do not invent <the fields your stage is tempted to invent>. Empty is a valid answer.
- Do not do <the next stage's job>. If you catch yourself writing <its telltale
  phrase>, you have skipped a step that belongs to someone else.
- Do not <the tidying-up temptation: merging to look neat, splitting to look thorough>.
- Do not drop something because it is vague. Capture it and name the gap.
