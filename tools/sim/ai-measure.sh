#!/bin/zsh
# AI-variety measurement (headless, no browser): the Arcade tournaments the AI work is judged on, run in parallel.
#   tools/sim/ai-measure.sh <out dir> [hard-seeds=4] [normal-seeds=4] [easy-seeds=2]
# Writes arcade-{hard,normal,easy}-full.json (full 24-hero roster, --style for Hard), classic-s2.json and classic-s6.json
# (Classic must not move), 2v2-hard.json (2v2 Hard, legacy roster), and status.log. Read them with `pnpm ai:summary <out dir>`.
set -u
usage() { echo "usage: ai-measure.sh <out dir> [hard-seeds=4] [normal-seeds=4] [easy-seeds=2]"; }
case "${1-}" in
  -h|--help) usage; exit 0 ;;
  ""|-*) usage >&2; exit 2 ;;
esac
if [ $# -gt 4 ]; then usage >&2; exit 2; fi
for v in "${2:-4}" "${3:-4}" "${4:-2}"; do
  case "$v" in ""|*[!0-9]*|0*) usage >&2; exit 2 ;; esac
done
case "$1" in /*) O=$1 ;; *) O=$PWD/$1 ;; esac
cd "$(dirname "$0")/../.." || exit 1
mkdir -p "$O" || exit 1
H=${2:-4}; N=${3:-4}; E=${4:-2}
M="corepack pnpm -s sim:match --tournament"
( $=M --ruleset arcade --roster full --ai-level 4 --seeds $H --style --json > "$O/arcade-hard-full.json" 2> "$O/arcade-hard-full.err"; echo "hard done $?" >> "$O/status.log" ) &
( $=M --ruleset arcade --roster full --ai-level 3 --seeds $N --json > "$O/arcade-normal-full.json" 2> "$O/arcade-normal-full.err"; echo "normal done $?" >> "$O/status.log" ) &
( $=M --ruleset arcade --roster full --ai-level 1 --seeds $E --json > "$O/arcade-easy-full.json" 2> "$O/arcade-easy-full.err"; echo "easy done $?" >> "$O/status.log"
  $=M --ruleset classic --seeds 2 --json > "$O/classic-s2.json" 2> "$O/classic-s2.err"; s2=$?
  $=M --ruleset classic --seeds 6 --json > "$O/classic-s6.json" 2> "$O/classic-s6.err"; s6=$?
  echo "classic done $(( s2 != 0 ? s2 : s6 )) s2=$s2 s6=$s6" >> "$O/status.log" ) &
( $=M --ruleset arcade --team-size 2 --ai-level 4 --seeds 4 --json > "$O/2v2-hard.json" 2> "$O/2v2-hard.err"; echo "2v2 done $?" >> "$O/status.log" ) &
wait
echo ALLDONE >> "$O/status.log"
