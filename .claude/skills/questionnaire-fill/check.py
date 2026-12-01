#!/usr/bin/env python3
"""
Check one filled requirements questionnaire.

    python3 .claude/skills/questionnaire-fill/check.py FILE [FILE ...]

The rule this enforces is the one the skill is built around: every question the
questionnaire requires for this need's C0 appears exactly once, either in
`answers` or in `unanswered`. A question that is simply absent is the failure
mode -- it reads as "not applicable" when it usually means "nobody asked".

Deliberately dependency-free and deliberately not a YAML parser. It reads the
two blocks it cares about by indentation, the way the rest of scripts/ does, so
it runs anywhere python3 does.
"""

import re
import sys

CORE = ["C%d" % n for n in range(12)]                  # C0 .. C11
STREAM = {"a": ["D%d" % n for n in range(1, 7)],       # module D
          "b": ["S%d" % n for n in range(1, 8)],       # module S
          "c": ["A%d" % n for n in range(1, 8)]}       # module A
CONDITIONAL = {"IN": 4, "SH": 3, "PD": 4, "AU": 3, "EP": 4}
CONDITIONAL_IDS = [p + str(n) for p, c in CONDITIONAL.items() for n in range(1, c + 1)]


def block(text, name):
    """The `key: value` pairs indented two spaces under a top-level `name:`."""
    m = re.search(r"^%s:[ \t]*$" % re.escape(name), text, re.M)
    if not m:
        return {}
    rest = text[m.end():].split("\n")[1:]
    out, key = {}, None
    for line in rest:
        if line.strip() and not line.startswith(" "):
            break                                       # back to column 0
        kv = re.match(r"^  ([A-Za-z0-9_]+):[ \t]?(.*)$", line)
        if kv:
            key = kv.group(1)
            # Drop a block-scalar indicator (>-, |, >+ ...) so the value compares as
            # its text. Without this every folded answer starts with ">-" and any
            # rule that looks at the first word of an answer silently never fires.
            out[key] = re.sub(r"^[|>][+-]?\d*$", "", kv.group(2).strip())
        elif key is not None and line.strip():
            out[key] += " " + line.strip()
    return out


def check(path):
    text = open(path, encoding="utf-8").read()
    answers = block(text, "answers")
    unanswered = block(text, "unanswered")
    problems = []

    raw_c0 = answers.get("C0", "")
    streams = sorted(set(re.findall(r"[abc]", raw_c0.lower())))
    if not streams:
        problems.append("C0 selects no stream -- it must name at least one of a, b, c")

    required = list(CORE)
    for s in streams:
        required += STREAM[s]

    seen = set(answers) | set(unanswered)

    for q in required:
        if q not in seen:
            problems.append("%s is required here but appears in neither answers nor unanswered" % q)

    both = sorted(set(answers) & set(unanswered))
    for q in both:
        problems.append("%s is in both answers and unanswered -- it must be in exactly one" % q)

    for q in sorted(seen):
        if q in required or q in CONDITIONAL_IDS:
            continue
        owner = next((s for s in "abc" if q in STREAM[s]), None)
        if owner:
            problems.append("%s belongs to a module C0 did not select (stream %s)" % (q, owner))
        else:
            problems.append("%s is not a question in the questionnaire" % q)

    # Every answer says where it came from. C0 is a list of letters, not a quote.
    for q, v in sorted(answers.items()):
        if q == "C0":
            continue
        if not re.search(r"\[[^\]]+\]", v):
            problems.append("%s has no source reference in square brackets" % q)

    # An unanswered question without a reason is the thing this file exists to prevent.
    for q, v in sorted(unanswered.items()):
        if not v.strip():
            problems.append("%s is listed as unanswered with no reason given" % q)

    # The one module trigger that can be decided without reading the transcript.
    c9 = answers.get("C9", "")
    if re.match(r'^["\']?\s*yes\b', c9.strip(), re.I) and not any(
            q.startswith("AU") for q in seen):
        problems.append("C9 is yes, which triggers the Automation and agents module (AU1-AU3)")

    print("\n%s" % path)
    print("  C0 %s | %d answered, %d unanswered, %d required"
          % ("".join(streams) or "-", len(answers), len(unanswered), len(required)))
    for p in problems:
        print("  x %s" % p)
    if not problems:
        print("  ok")
    return len(problems)


paths = sys.argv[1:]
if not paths:
    print(__doc__.strip())
    sys.exit(2)

total = sum(check(p) for p in paths)
print("\n%d problem(s) across %d file(s)" % (total, len(paths)))
sys.exit(1 if total else 0)
