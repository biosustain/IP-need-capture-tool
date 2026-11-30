#!/usr/bin/env node
//
// Lint the agent skills in .claude/skills/.
//
//   node scripts/lint-skills.mjs                  # every skill in .claude/skills/
//   node scripts/lint-skills.mjs <dir> ...        # only the named skill directories
//
// A skill is a directory holding a SKILL.md whose YAML frontmatter carries a
// `name` and a `description`. The description is the only thing an agent reads
// when it decides whether to load the skill at all, so most rules here are
// about the description rather than about the body.
//
// Errors are things that stop the skill loading or make it load under the wrong
// name. Warnings are for the human reviewer: a skill can be merged with
// warnings, but someone should have looked at them.

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, basename, dirname, resolve } from 'node:path';

const SKILLS_DIR = '.claude/skills';
const MAX_DESCRIPTION = 1024; // the agent's budget for one skill's description
const MIN_DESCRIPTION = 60;   // shorter than this and nothing can route to it
const MAX_LINES = 500;        // a skill nobody finishes reading is not a skill

let errors = 0;
let warnings = 0;

const err = (msg) => { console.log(`  ✗ ${msg}`); errors++; };
const warn = (msg) => { console.log(`  ! ${msg}`); warnings++; };
const note = (msg) => console.log(`  · ${msg}`);

function unquote(s) {
  const t = s.trim();
  if (t.length > 1 && ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'")))) {
    return t.slice(1, -1);
  }
  return t;
}

// A deliberately small frontmatter reader: top-level `key: value` pairs, with
// folded continuation lines. Skills do not need more than that, and not parsing
// YAML keeps this script dependency-free like the rest of scripts/.
function frontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/);
  if (!m) return null;
  const fields = {};
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):[ \t]?(.*)$/);
    if (kv) {
      key = kv[1];
      fields[key] = kv[2];
    } else if (key && /^[ \t]+\S/.test(line)) {
      fields[key] += ' ' + line.trim();
    }
  }
  for (const k of Object.keys(fields)) fields[k] = unquote(fields[k]);
  return { fields, body: text.slice(m[0].length) };
}

// Relative Markdown links that point at nothing are the most common rot in a
// skill: the skill tells the agent to read a file that has since moved.
function brokenLinks(body, skillDir) {
  const broken = [];
  const re = /\]\(([^)\s]+)\)/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const target = m[1].split('#')[0];
    if (!target || /^(https?:|mailto:|#)/.test(target)) continue;
    if (!existsSync(resolve(skillDir, target))) broken.push(target);
  }
  return [...new Set(broken)];
}

function lint(dir) {
  const name = basename(dir);
  console.log(`\n${dir}`);

  const skillFile = join(dir, 'SKILL.md');
  if (!existsSync(skillFile)) {
    err('no SKILL.md — a skill directory must hold one');
    return;
  }

  const text = readFileSync(skillFile, 'utf8');
  const parsed = frontmatter(text);
  if (!parsed) {
    err('no YAML frontmatter — SKILL.md must open with a --- block carrying name and description');
    return;
  }
  const { fields, body } = parsed;

  if (!fields.name) {
    err('frontmatter has no `name`');
  } else if (fields.name !== name) {
    err(`frontmatter name is \`${fields.name}\` but the directory is \`${name}\` — they must match, or the skill loads under a name nobody invokes`);
  } else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fields.name)) {
    err(`\`${fields.name}\` is not a valid skill name — lowercase letters, digits and single hyphens only`);
  }

  const d = fields.description;
  if (!d) {
    err('frontmatter has no `description` — this is what an agent reads to decide whether to load the skill');
  } else {
    if (d.length > MAX_DESCRIPTION) {
      err(`description is ${d.length} characters, over the ${MAX_DESCRIPTION} limit`);
    } else if (d.length < MIN_DESCRIPTION) {
      warn(`description is only ${d.length} characters — say what the skill does *and* when to use it, or nothing will route to it`);
    }
    if (!/\buse\b|\bwhenever\b|\bwhen\b/i.test(d)) {
      warn('description never says when to use the skill — add the phrasings a user would actually type');
    }
    if (!/\bdo not use\b|\bnot for\b|\bnever\b|\binstead\b/i.test(d)) {
      warn('description has no boundary — say what this skill is *not* for, so it does not fire on a neighbouring task');
    }
  }

  const lines = body.split(/\r?\n/);
  if (body.trim() === '') {
    err('SKILL.md has frontmatter but no body — the instructions are missing');
  } else {
    if (!/^#\s+\S/m.test(body)) warn('body has no `# ` heading');
    if (lines.length > MAX_LINES) {
      warn(`body is ${lines.length} lines, over the ${MAX_LINES}-line guideline — move reference material into a separate file the skill links to`);
    }
  }

  const broken = brokenLinks(body, dir);
  for (const b of broken) warn(`link points at nothing: ${b}`);

  if (errors === 0) note(`${lines.length} lines, description ${d ? d.length : 0} characters`);
}

const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));

let dirs;
if (args.length) {
  dirs = args.map((a) => a.replace(/\/?SKILL\.md$/, '').replace(/\/$/, ''));
} else {
  if (!existsSync(SKILLS_DIR)) {
    console.error(`no ${SKILLS_DIR}/ directory here — run this from the repository root`);
    process.exit(1);
  }
  dirs = readdirSync(SKILLS_DIR)
    .filter((n) => !n.startsWith('.') && statSync(join(SKILLS_DIR, n)).isDirectory())
    .sort()
    .map((n) => join(SKILLS_DIR, n));
}

if (!dirs.length) {
  console.log('no skills found');
  process.exit(0);
}

for (const dir of dirs) lint(dir);

console.log(`\n${errors} error(s), ${warnings} warning(s) across ${dirs.length} skill(s)`);
process.exit(errors ? 1 : 0);
