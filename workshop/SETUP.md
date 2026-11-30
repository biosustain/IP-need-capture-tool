# Before the workshop — 10 minutes, the evening before

Do this tonight. The session has 42 minutes of building in it, and every minute
spent installing is a minute not spent writing a skill.

## 1. An AI coding agent

[Claude Code](https://claude.com/claude-code) is the recommended one, and it is
what the demo is driven in. Install it, sign in, and check it opens:

```bash
claude --version
```

Any editor is fine — terminal, VS Code or JetBrains extension.

**Another agent is fine.** A skill is a Markdown file with YAML frontmatter, so
Cursor, Copilot, Codex, a Gemini CLI or a chat window can all be pointed at one:
*follow the instructions in `.claude/skills/<name>/SKILL.md` and apply them to
`workshop/sample-needs/`*. You write the same file, it passes the same lint, and
it works in Claude Code afterwards.

The one thing only Claude Code does is load a skill **from its `description`,
without being told which file to read**. That is the mechanism behind the first
of the three rules, and you will see it work once in the demo whatever you are
running yourself.

If you cannot get anything installed, come anyway: you will pair with someone,
and the writing matters more than the typing.

## 2. Node

```bash
node --version      # 20 or newer
```

Nothing to install beyond Node itself — this repository has no dependencies.

## 3. The repository, on the right branch

```bash
git clone https://github.com/biosustain/IP-need-capture-tool.git
cd IP-need-capture-tool
git checkout workshop
```

**`workshop`, not `main`.** `main` is the live web app and deploys to GitHub
Pages when anything lands on it. Nothing you do on `workshop` can touch the live
site.

Check it all works:

```bash
node scripts/lint-skills.mjs
node scripts/validate-need-yaml.mjs workshop/sample-needs/*.yaml
```

Both should finish with `0 error(s)`. Warnings are expected and are the point —
see [`sample-needs/README.md`](sample-needs/README.md).

## 4. GitHub access

You need to be able to push a branch to `biosustain/IP-need-capture-tool`.

```bash
git push -u origin HEAD:refs/heads/setup-check-$USER
git push origin --delete setup-check-$USER
```

If that fails, tell the organiser tonight rather than in the room tomorrow — it
takes two minutes to fix in advance and ten minutes to fix in the room. If
org access cannot be arranged, fork the repository and work from your fork.

## 5. Read two things (10 minutes)

1. [`.claude/skills/need-capture/SKILL.md`](../.claude/skills/need-capture/SKILL.md)
   — the one skill here that has been used on real material. It is the house
   style, and tomorrow you are writing its sibling.
2. [`skill-menu.md`](skill-menu.md) — the nine skills on offer. **Come with a
   first and a second choice**, so allocation takes two minutes instead of ten.

Pick the stage you already do by hand. The point of the session is to write down
judgement you already have, not to learn a new domain in 42 minutes.

## Optional: see the app

```bash
node scripts/build-template-index.mjs
python3 -m http.server 8000
# http://localhost:8000 -> Open an answers file -> workshop/sample-needs/P9.9-NEED-0003-need.yaml
```

Opening `index.html` from disk does not work; browsers block modules on `file://`.
