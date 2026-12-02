#!/bin/sh
# tte-run.sh --label L --timeout SEC -- cmd args...
# Start beat, own process group, external timeout (TERM, then KILL after 10 s, exit 124), end beat.
# Beats: <git common dir>/tte-gate/beats/<label>.json. The command's exit code passes through unchanged.
label=""; timeout=""
while [ $# -gt 0 ]; do
  case "$1" in
    --label) label="$2"; shift 2 ;;
    --timeout) timeout="$2"; shift 2 ;;
    --) shift; break ;;
    *) echo "tte-run.sh: unknown argument $1" >&2; exit 2 ;;
  esac
done
if [ -z "$label" ] || [ -z "$timeout" ] || [ $# -eq 0 ]; then
  echo "usage: tte-run.sh --label L --timeout SEC -- cmd args..." >&2; exit 2
fi
case "$label" in *[!A-Za-z0-9._-]*) echo "tte-run.sh: bad label" >&2; exit 2 ;; esac

common=$(git rev-parse --path-format=absolute --git-common-dir) || exit 2
dir="$common/tte-gate/beats"
mkdir -p "$dir" || exit 2
now() { date -u +%Y-%m-%dT%H:%M:%SZ; }
started=$(now)
beat() { printf '%s\n' "$1" > "$dir/$label.json.tmp.$$" && mv "$dir/$label.json.tmp.$$" "$dir/$label.json"; }

set -m # each background job gets its own process group (pgid = pid)
marker="$dir/$label.timeout.$$"
rm -f "$marker"
"$@" &
pid=$!
beat "{\"label\":\"$label\",\"startedAt\":\"$started\",\"pid\":$pid}"
( sleep "$timeout"; : > "$marker"; kill -TERM "-$pid" 2>/dev/null ) &
wd=$!

wait "$pid"; code=$?
kill -TERM "-$wd" 2>/dev/null
wait "$wd" 2>/dev/null
if [ -e "$marker" ]; then
  rm -f "$marker"
  i=0
  while [ $i -lt 10 ] && kill -0 "-$pid" 2>/dev/null; do sleep 1; i=$((i + 1)); done
  kill -KILL "-$pid" 2>/dev/null
  code=124
fi
beat "{\"label\":\"$label\",\"startedAt\":\"$started\",\"endedAt\":\"$(now)\",\"exit\":$code}"
exit "$code"
