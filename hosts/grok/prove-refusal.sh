#!/usr/bin/env bash
# Refusal proof for the o-MATIC routing clamp on Grok Bot (or any host with Node 18+).
# Usage: prove-refusal.sh <skill-dir> [roster.json]
set -u
SKILL="${1:?skill directory}"
HERE="$(cd "$(dirname "$0")/../.." && pwd)"
ROSTER="${2:-$HERE/fixtures/routing-clamp/roster.json}"
DELEG="$HERE/fixtures/routing-clamp/delegation-carver.json"
CLAMP="$SKILL/scripts/clamp.mjs"
fail=0
expect() { # expect <exit> <label> <args...>
  local want="$1" label="$2"; shift 2
  out="$(node "$CLAMP" "$@")"; got=$?
  printf '%-58s exit=%s want=%s %s\n' "$label" "$got" "$want" "$out"
  [ "$got" = "$want" ] || fail=1
}
expect 2 "probot does carver work, no delegation -> REFUSE" check --caller probot --lane carver --roster "$ROSTER"
expect 2 "carver starts work, no delegation -> REFUSE"     check --caller carver --lane carver --roster "$ROSTER"
expect 0 "carver works under kernel_delegate -> ALLOW"      check --caller carver --lane carver --roster "$ROSTER" --delegation "$DELEG"
expect 0 "scout (opt_in) as delegate target -> ALLOW"        target --target scout --roster "$ROSTER"
[ "$fail" = 0 ] && echo "PROOF PASS" || { echo "PROOF FAIL"; exit 1; }
