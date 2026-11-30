# Skill scaffold

```bash
cp -r workshop/skill-template .claude/skills/<your-skill>
```

Then edit `SKILL.md`: set `name` to the directory name you just chose, fill in
the body, and write the `description` **last**, once you know what the skill
actually does.

Check it with:

```bash
node scripts/lint-skills.mjs .claude/skills/<your-skill>
```

The scaffold's own structure — a stated job, a boundary, a table of the contract,
a numbered procedure, and *What not to do* — is copied from
[`.claude/skills/need-capture/SKILL.md`](../../.claude/skills/need-capture/SKILL.md),
which is the one skill here that has been used on real material. Read that one
before you write yours.
