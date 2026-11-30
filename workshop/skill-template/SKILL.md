---
name: skill-template
description: Replace this before you ship. Say in one paragraph what the skill does, what it is given and what it produces, then the words someone would actually type when they want it, then the neighbouring task it is not for. This is the only text an agent reads when deciding whether to use a skill at all, so it carries the whole routing decision on its own. Aim for 60-130 words, about 400-800 characters; the hard limit is 1024 characters, roughly 160 words.
---

<!--
  A skill is an instruction you would otherwise give a person out loud, every
  time, written down once. Everything below is a prompt for you, the author:
  replace every <...> and delete whatever your task does not need.

  The five headings are the five things only a human can decide. If you cannot
  fill one in, that is not a gap in the template — it is a decision you have not
  made yet, and the agent will make it for you if you leave it blank.
-->

# <What this skill does>

<One paragraph, addressed to the agent. The job in plain words: what it is
handed, what it does with it, and what exists afterwards that did not exist
before. Write it so that someone who has never done this task could tell whether
a given request is this task or a different one.>

## 1. What you are given

<Be exact about what arrives and where from: a file path, a pasted transcript, a
URL, the current working tree, an answer to a question you asked. Vagueness here
is where agents start inventing.>

| | |
| --- | --- |
| **Given** | <what arrives, in what form> |
| **Produces** | <what exists afterwards: files, where they go, how they are named> |
| **Ask for, never assume** | <the inputs that cannot be guessed — names, dates, owners, thresholds, anything with a consequence in the real world> |

If <the required input> was not supplied, ask for it. Do not proceed from a
summary, a filename, or a plausible guess at what was meant.

## 2. The rules

<The judgement you would apply yourself, written down. Three to six of them.
This is the part of a skill that is actually yours — anyone can describe a
procedure, but these are what make the output yours rather than generic. Give
each a reason: a rule without one gets dropped the first time it is
inconvenient.>

- **<Rule, as an instruction.>** <Why, in one line.>
- **<Rule.>** <Why.>
- **<Rule.>** <Why.>

## 3. Procedure

### 1. <Gather everything before you start producing>

<Most tasks have a step that is tempting to skip and expensive to skip. Name it
and say why it comes first.>

### 2. <...>

### 3. <...>

## 4. What not to do, and when to stop and ask

<Two different things, and both matter. A prohibition says never. A handover says
this one is not yours to decide.>

**Never:**

- Do not invent <the thing this task is tempted to invent>. <What to do instead
  — usually: leave it empty and name it as an open question.>
- Do not do <the adjacent task that belongs to someone else>. <Its telltale sign,
  so the agent can catch itself mid-sentence.>
- Do not <tidy the output to look better than the input was> — <merging to look
  neat, splitting to look thorough, smoothing over a contradiction in the source>.

**Stop and ask a person when:**

- <the input is ambiguous in a way that changes the answer>
- <the action is hard to undo, or visible outside this repository>
- <the decision is one a named human owns>

## 5. How to check it worked, and what to report

<One concrete, observable check. Prefer something a script or a command can
decide; if that is not possible, make it something a reader can confirm in under
a minute. "It looks right" is not a check.>

```
<the command, or the thing a reader should be able to do with the output>
```

In your reply, say what you produced and where it went. Then say **what is
missing or uncertain**, and what you would need from a person to close it. A
report that only lists successes is a report that hides the gaps.
