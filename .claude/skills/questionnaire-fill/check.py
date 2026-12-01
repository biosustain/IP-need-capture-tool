#!/usr/bin/env python3
"""
Check a filled questionnaire in the shape the requirements app imports.

    python3 .claude/skills/questionnaire-fill/check.py FILE [FILE ...]

`scripts/validate-need-yaml.mjs` already checks the file against the template --
run it too. This checks the two rules that are this skill's own:

  1. A question is either answered with a source, or blank with a stated reason.
     Never blank in silence.
  2. Every citation resolves against the original text. A timestamp in square
     brackets must exist in the source, and anything in quotation marks must
     appear there verbatim. An answer that cannot be traced back is the failure
     this skill exists to prevent, and a bracket that merely looks like a
     citation is worse than none.

The source is `meta.source` -- the first file path in it -- or `--source PATH`.
If it cannot be read, citations are checked for shape only and the report says
so rather than passing in silence.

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

# A reason line inside raw_notes: two or more spaces, one or more question IDs, a
# dash or colon, then something. One line may cover several questions at once --
# "C9, C10, C11 - not asked" is how a person actually writes it, and refusing it
# would push the author into repeating one reason six times.
REASON = re.compile(r"^\s{2,}([A-Z]{1,2}\d{1,2}(?:\s*,\s*[A-Z]{1,2}\d{1,2})*)\s*[—:-]\s*(\S.*)$")


TIME = re.compile(r"\d{1,2}:\d{2}")
QUOTED = re.compile(r'"([^"]{8,}?)"')
PATH = re.compile(r"[\w./-]+\.(?:md|txt|yaml|yml|csv|json)")


def norm(s):
    """Compare on substance, not typography. Curly quotes, dashes and runs of
    whitespace differ freely between a transcript and a quotation of it; the
    words do not. Quotation marks are dropped entirely so that quoting across a
    speaker's own inner quotes still matches, and case is folded so that
    capitalising the first letter of a quote is not an error."""
    for a, b in (("\u2019", "'"), ("\u2018", "'"), ("\u201c", ""), ("\u201d", ""),
                 ('"', ""), ("\u2014", "-"), ("\u2013", "-"), ("\u2026", "...")):
        s = s.replace(a, b)
    return re.sub(r"\s+", " ", s).strip().lower()


def find_source(text, override):
    """The original text this file claims to be drafted from."""
    if override:
        path = override
    else:
        m = re.search(r"^  source:[ \t]*(.*)$", text, re.M)
        tail = text[m.end():] if m else ""
        blob = (m.group(1) if m else "") + " " + tail[:400]
        hit = PATH.search(blob)
        if not hit:
            return None, None, "meta.source names no file path"
        path = hit.group(0)
    try:
        raw = open(path, encoding="utf-8").read()
    except OSError as e:
        return path, None, "cannot read %s (%s)" % (path, e.strerror)
    return path, raw, None


def cited(label, value, src, problems, tally, require=True):
    """Every bracket resolves, and every quotation is verbatim. `require` is off
    for the reason lines in raw_notes: "not raised" cites nothing by its nature,
    but if it does quote the source, the quote still has to be real."""
    brackets = re.findall(r"\[([^\]]+)\]", value)
    if not brackets and require:
        problems.append("%s has no source reference in square brackets" % label)
    for b in brackets:
        stamps = TIME.findall(b)
        tally["refs"] += 1
        if not stamps:
            tally["loose"] += 1          # a prose citation; shape is all we can check
            continue
        for s in stamps:
            tally["stamps"] += 1
            if src is not None and s not in src["times"]:
                problems.append("%s cites [%s], which is not in %s" % (label, s, src["path"]))

    for q in QUOTED.findall(value):
        tally["quotes"] += 1
        if src is None:
            continue
        n = norm(q)
        if n in src["text"] or n.rstrip(".,;:") in src["text"]:
            continue
        problems.append('%s quotes "%s%s" -- not in %s verbatim'
                        % (label, q[:60], "..." if len(q) > 60 else "", src["path"]))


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


def check(path, override=None):
    text = open(path, encoding="utf-8").read()
    blocks = need_blocks(text)
    problems = []
    tally = {"refs": 0, "stamps": 0, "loose": 0, "quotes": 0}

    src_path, src_raw, why = find_source(text, override)
    src = None
    if src_raw is not None:
        src = {"path": src_path, "text": norm(src_raw), "times": set(TIME.findall(src_raw))}
    if not blocks:
        print("\n%s\n  x no `- need_details:` block -- is this the long-form app shape?" % path)
        return 1

    print("\n%s" % path)
    for block in blocks:
        sections, notes = read(block)
        reasons = {}
        for line in notes.split("\n"):
            m = REASON.match(line)
            if m:
                for q in re.split(r"\s*,\s*", m.group(1)):
                    reasons[q] = m.group(2)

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

        desc = sections.get("need_details", {}).get("need_description", "")
        if desc:
            cited("%s: need_description" % ident, desc, src, problems, tally)
        for q, why_blank in reasons.items():
            cited("%s: raw_notes reason for %s" % (ident, q), why_blank,
                  src, problems, tally, require=False)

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
            elif q != "C0":
                cited("%s: %s" % (ident, q), v, src, problems, tally)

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

    if src is not None:
        print("  traced to %s: %d citations, %d timestamps, %d quotations"
              % (src_path, tally["refs"], tally["stamps"], tally["quotes"])
              + (", %d prose citations unverifiable" % tally["loose"] if tally["loose"] else ""))
    else:
        print("  ! %s -- citations checked for shape only, not against the text" % why)
    for p in problems:
        print("  x %s" % p)
    if not problems:
        print("  ok")
    return len(problems)


args = sys.argv[1:]
override = None
if "--source" in args:
    i = args.index("--source")
    override = args[i + 1] if i + 1 < len(args) else None
    del args[i:i + 2]
paths = [a for a in args if not a.startswith("--")]
if not paths:
    print(__doc__.strip())
    sys.exit(2)

total = sum(check(p, override) for p in paths)
print("\n%d problem(s) across %d file(s)" % (total, len(paths)))
sys.exit(1 if total else 0)
