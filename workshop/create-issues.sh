#!/usr/bin/env bash
#
# Open one GitHub issue per skill on the menu, so participants can self-assign.
#
#   bash workshop/create-issues.sh            # show what would be created
#   bash workshop/create-issues.sh --create   # actually create them
#
# Needs the gh CLI, authenticated against biosustain/IP-need-capture-tool.
# Safe to re-run: an issue whose title already exists is skipped.

set -euo pipefail

REPO="biosustain/IP-need-capture-tool"
MENU="workshop/skill-menu.md"
DRY=1
[[ "${1:-}" == "--create" ]] && DRY=0

if ! command -v gh >/dev/null 2>&1; then
  echo "gh CLI not found. Install it, or open the issues by hand from $MENU." >&2
  exit 1
fi

if (( DRY == 0 )); then
  gh label create skill --repo "$REPO" --color 0e8a16 \
    --description "An agent skill for one pipeline stage" 2>/dev/null \
    && echo "created label: skill" || echo "label 'skill' already exists"
fi

existing=$(gh issue list --repo "$REPO" --state all --limit 200 --json title --jq '.[].title' 2>/dev/null || true)

open_issue() {
  local title="$1" anchor="$2" stage="$3" difficulty="$4" body
  if grep -Fxq "$title" <<<"$existing"; then
    echo "skip (exists): $title"
    return
  fi

  body=$(cat <<EOF
Pick this one at the retreat workshop, or afterwards.

**Stage:** $stage
**Difficulty:** $difficulty

The full scope — what it takes, what it produces, what it must not do, and the
concrete check that says it works — is in the menu:

https://github.com/$REPO/blob/workshop/workshop/skill-menu.md#$anchor

## To take it

1. **Comment here and assign yourself.** One issue, one owner. If somebody has
   already claimed it, take another or file your own with **New issue → Skill
   proposal** — the menu is a starting point, not a closed list.
   Pairing is welcome: two people, one branch, one pull request. Two people
   working this issue *separately* is the thing to avoid — you will either
   collide on the same file or, worse, merge two skills that do the same job
   under different names, and the agent will route ambiguously between them.
2. \`git checkout workshop && git pull && git checkout -b skill/<name>\`
3. \`cp -r workshop/skill-template .claude/skills/<name>\`
4. \`node scripts/lint-skills.mjs .claude/skills/<name>\`
5. Open a pull request **against \`workshop\`**, not \`main\`.

See [CONTRIBUTING.md](https://github.com/$REPO/blob/workshop/CONTRIBUTING.md).

## Definition of done

- Lints clean
- Run at least once on \`workshop/sample-needs/\`
- Run on \`P9.9-NEED-0003-need.yaml\` — the one with no acceptance check, no
  tester and no date — **without inventing any of them**
- Pull request says what it got wrong, not just what it does
EOF
)

  if (( DRY )); then
    echo "would create: $title  [$stage, $difficulty]"
  else
    gh issue create --repo "$REPO" --title "$title" --body "$body" --label skill \
      | sed 's/^/  created: /'
  fi
}

open_issue "skill: need-followup — ask the questions the capture left open" \
  "1-need-followup" "1½" "●"
open_issue "skill: need-kpis — turn the stage 7 question mark into numbers" \
  "2-need-kpis" "7" "●"
open_issue "skill: need-to-issue — a need becomes a filable issue, or is refused" \
  "3-need-to-issue" "4→5" "●"
open_issue "skill: acceptance-check — a tester-facing checklist in the requester's words" \
  "4-acceptance-check" "6" "●●"
open_issue "skill: need-review — the judgement half of the quality lint" \
  "5-need-review" "3" "●●"
open_issue "skill: triage-route — needs to a triage board, without setting priority" \
  "6-triage-route" "4" "●●"
open_issue "skill: capability-align — covered, partly covered, or new" \
  "7-capability-align" "3" "●●"
open_issue "skill: capability-register — delivered work becomes a reusable capability" \
  "8-capability-register" "6" "●●"
open_issue "skill: drs-draft — a need becomes a draft requirement specification" \
  "9-drs-draft" "2" "●●●"

echo
if (( DRY )); then
  echo "Dry run. Re-run with --create to open these on $REPO."
else
  echo "Done. https://github.com/$REPO/issues?q=is%3Aissue+label%3Askill"
fi
