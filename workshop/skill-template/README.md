# Skill scaffold

A skill is an instruction you would otherwise give a person out loud, every time,
written down once. Writing one is not a programming task — it is the task of
saying precisely what you usually leave implicit.

```bash
cp -r workshop/skill-template .claude/skills/<your-skill>
node scripts/lint-skills.mjs .claude/skills/<your-skill>
```

## The five things only you can decide

This template [`SKILL.md`](SKILL.md) is organised around them. They are general: they apply to
any task you would hand an agent, in this repository or anywhere else.

| | The question | If you leave it blank |
| --- | --- | --- |
| **1. What you are given** | What arrives, in what form, from where — and which inputs must never be guessed? | The agent infers the input from context and invents the rest. |
| **2. The rules** | What judgement do you apply that someone else would not? | You get generic output: correct in shape, wrong in the ways that matter to you. |
| **3. Procedure** | What are the steps, and which one is tempting to skip? | It will skip that one. |
| **4. What not to do, and when to stop** | What is forbidden, and what is simply not the agent's call? | It decides on your behalf and tells you afterwards, if at all. |
| **5. How to check it, what to report** | How would you know it worked, and what must it tell you about what it could not do? | You get a report of successes and no view of the gaps. |

If you cannot fill one of these in, that is not a gap in the template. It is a
decision you have not made yet — and an unmade decision is one the agent makes
for you.

## Two that most authors skip

**The rules (2).** It is easy to write a procedure and stop. But a procedure is
the part an agent could have guessed; the rules are the part it could not. Give
every rule a reason, or it gets dropped the first time it is inconvenient.

**Stop and ask (4).** *What not to do* is a prohibition. *Stop and ask* is a
handover — the cases where the right answer is not a better guess but a question
back to you. Anything ambiguous enough to change the answer, hard to undo, or
owned by a named person belongs there.

## The description comes last

Write the `description` in the frontmatter **after** the body, once you know what
the skill actually does. It is the only text an agent reads when deciding whether
to use the skill at all, so it has to name the task, the words someone would
actually type when they want it, and the neighbouring task it is *not* for.

**How long?** Aim for **60-130 words**, roughly 400-800 characters. For scale:
the median description across the 297 skills installed on a typical machine is
about 53 words, but those mostly name the task and stop. The two in this
repository are 133 and 116 words, because they also give the phrasings someone
would type *and* the boundary — which is what is being asked of you here.

`node scripts/lint-skills.mjs` checks it against the Agent Skills spec — at most
1024 characters, and no angle brackets, so it fails if a `<placeholder>` from
this scaffold survived into the description. It warns when the description has no
boundary, and prints what you wrote in lines, words and characters. Only a person
can tell whether it would actually route.

## A worked example

[`.claude/skills/need-capture/SKILL.md`](../../.claude/skills/need-capture/SKILL.md)
is this frame filled in for one specific job, and the only skill here that has
been used on real material. Read it for how much detail is enough — not as a
shape to copy, since its sections are named for its own task rather than for
yours.
