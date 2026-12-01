#!/usr/bin/env python3
"""
Check a filled questionnaire in the shape the requirements app imports.

    python3 .claude/skills/questionnaire-fill/check.py FILE [FILE ...]

`scripts/validate-need-yaml.mjs` already checks the file against the template --
run it too. This checks the rule that is this skill's own: a question is either
answered with a source, or blank with a stated reason. Never blank in silence.

Deliberately dependency-free and deliberately not a YAML parser. It reads by
indentation, the way the rest of scripts/ does, so it runs anywhere python3 does.
"""

import re
import sys

CORE = ["C%d" % n for n in range(12)]
STREAM = {"a": ("module_d_data_standards_and_lims", ["D%d" % n for n in range(1, 7)]),
          "b": ("module_s_software", ["S%d" % n for n in range(1, 8)]),
          "c": ("module_a_analysis_and_models", ["A%d" % n for n in range(1, 8)])}
CONDITIONAL = {"instruments": 4, "sharing_and_ip": 3,
               "personal_and_clinical_data": 4, "automation_and_agents": 3,
               "external_programme": 4}

# A reason line inside raw_notes: two or more spaces, the question ID, a dash or
# colon, then something. "C5 - not raised" and "C5 — not raised" both count.
REASON = re.compile(r"^\s{2,}([A-Z]{1,2}\d{1,2})\s*[—:-]\s*(\S.*)$")


def scalar(raw):
    """A field's value as text: '' and "" are empty, and a block-scalar indicator
    (>-, |, >+ ...) is not part of the value. Without the second, every folded
    answer starts with ">-" and any rule reading an answer's first word silently
    never fires; without the first, an empty field reads as two quote characters
    and never counts as blank."""
    v = raw.strip()
    if v in ("''", '""', "~", "null"):
        return ""
    return re.sub(r"^[|>][+-]?\d*$", "", v)


def need_blocks(text):
    """Each need in the file, as (its text)."""
    parts = re.split(r"^    - need_details:", text, flags=re.M)
    return parts[1:] if len(parts) > 1 else []


def read(block):
    """Section name -> {question id: value}, plus the raw_notes text."""
    # The split that found this block consumed its `- need_details:` line, so the
    # first fields in it belong to that section.
    sections, notes, section, key = {"need_details": {}}, [], "need_details", None
    in_notes = False
    for line in block.split("\n"):
        sec = re.match(r"^      ([a-z_]+):", line)
        if sec:
            section = sec.group(1)
            sections.setdefault(section, {})
            in_notes = False
            continue
        if section == "need_notes" and re.match(r"^        raw_notes:", line):
            in_notes = True
            continue
        if in_notes:
            notes.append(line)
            continue
        kv = re.match(r"^        ([A-Za-z0-9_]+):[ \t]?(.*)$", line)
        if kv and section:
            key = kv.group(1)
            # Drop a block-scalar indicator (>-, |, >+ ...) so the value compares as
            # its text. Without this every folded answer starts with ">-" and any
            # rule reading the first word of an answer silently never fires.
            sections[section][key] = scalar(kv.group(2))
        elif key and section and line.strip() and line.startswith(" " * 10):
            sections[section][key] += " " + line.strip()
    return sections, "\n".join(notes)


def check(path):
    text = open(path, encoding="utf-8").read()
    blocks = need_blocks(text)
    problems = []
    if not blocks:
        print("\n%s\n  x no `- need_details:` block -- is this the long-form app shape?" % path)
        return 1

    print("\n%s" % path)
    for block in blocks:
        sections, notes = read(block)
        reasons = {m.group(1): m.group(2) for m in
                   (REASON.match(l) for l in notes.split("\n")) if m}

        ident = sections.get("need_details", {}).get("need_id", "?")
        core = sections.get("core_questions", {})
        routing = sections.get("routing_question", {})

        c0 = routing.get("C0", "")
        streams = sorted(set(re.findall(r"([abc]):\s*true", c0)))
        if not streams:
            problems.append("%s: C0 ticks no stream -- it must tick at least one of a, b, c" % ident)

        # Which question IDs are required, and which section each must live in.
        required = [("routing_question", "C0")] + [("core_questions", q) for q in CORE[1:]]
        for s in streams:
            sec, ids = STREAM[s]
            required += [(sec, q) for q in ids]
        for sec in CONDITIONAL:
            if sec in sections:
                prefix = {"instruments": "IN", "sharing_and_ip": "SH",
                          "personal_and_clinical_data": "PD",
                          "automation_and_agents": "AU", "external_programme": "EP"}[sec]
                required += [(sec, prefix + str(n))
                             for n in range(1, CONDITIONAL[sec] + 1)]

        blank = []
        for sec, q in required:
            if q not in sections.get(sec, {}):
                problems.append("%s: %s is missing from %s" % (ident, q, sec))
                continue
            v = sections[sec][q]
            if not v:
                blank.append(q)
                if q not in reasons:
                    problems.append(
                        "%s: %s is blank with no reason in raw_notes" % (ident, q))
            elif q != "C0" and not re.search(r"\[[^\]]+\]", v):
                problems.append("%s: %s has no source reference in square brackets" % (ident, q))

        # A module C0 did not select must not be in the file at all.
        for s, (sec, _) in STREAM.items():
            if sec in sections and s not in streams:
                problems.append("%s: %s is present but C0 does not tick %s" % (ident, sec, s))

        # A reason for a question that is not blank is a leftover.
        for q in reasons:
            if q not in blank:
                problems.append("%s: raw_notes gives a reason for %s, which is not blank" % (ident, q))

        # The one module trigger decidable without reading the transcript.
        if re.match(r"^\s*yes\b", core.get("C9", ""), re.I) and "automation_and_agents" not in sections:
            problems.append("%s: C9 is yes, which triggers the Automation and agents module" % ident)

        print("  %s  C0 %s | %d blank, %d reasons given"
              % (ident, "".join(streams) or "-", len(blank), len(reasons)))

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
