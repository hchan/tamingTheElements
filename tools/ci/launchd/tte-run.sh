#!/bin/sh
# tte-run.sh --label L --timeout SEC -- cmd args...
# Start beat, own process group, external timeout (TERM, then KILL after 10 s, exit 124), end beat.
# Beats: <git common dir>/tte-gate/beats/<label>.json. The command's exit code passes through unchanged.
# First, a job log over 20 MB is cut to its last 1 MB (trim-log.sh).
label=""; timeout=""
usage() { echo "usage: tte-run.sh --label L --timeout SEC -- cmd args..." >&2; exit 2; }
while [ $# -gt 0 ]; do
  case "$1" in
    --label|--timeout)
      if [ $# -lt 2 ]; then echo "tte-run.sh: $1 needs a value" >&2; usage; fi
      if [ "$1" = "--label" ]; then label="$2"; else timeout="$2"; fi
      shift 2 ;;
    --) shift; break ;;
    *) echo "tte-run.sh: unknown argument $1" >&2; exit 2 ;;
  esac
done
if [ -z "$label" ] || [ -z "$timeout" ] || [ $# -eq 0 ]; then
  usage
fi
case "$timeout" in *[!0-9]*) echo "tte-run.sh: --timeout must be a positive integer" >&2; usage ;; esac
if [ "$timeout" -le 0 ]; then echo "tte-run.sh: --timeout must be a positive integer" >&2; usage; fi
case "$label" in *[!A-Za-z0-9._-]*) echo "tte-run.sh: bad label" >&2; exit 2 ;; esac

# The job log is capped by trim-log.sh (20 MB, keeps 1 MB); here only the dev.tte.*.log files of ~/Library/Logs can be cut.
[ -n "${HOME:-}" ] && sh "$(dirname "$0")/trim-log.sh" "$HOME/Library/Logs" 'dev\.tte\..*\.log'

if [ -n "${TTE_BEATS_DIR:-}" ]; then
  dir="$TTE_BEATS_DIR"
else
  common=$(git rev-parse --path-format=absolute --git-common-dir) || exit 2
  dir="$common/tte-gate/beats"
fi
mkdir -p "$dir" || exit 2
now() { date -u +%Y-%m-%dT%H:%M:%SZ; }
started=$(now)
beat() { printf '%s\n' "$1" > "$dir/$label.json.tmp.$$" && mv "$dir/$label.json.tmp.$$" "$dir/$label.json"; }

marker="$dir/$label.timeout.$$"
rm -f "$marker"
# Own session and process group (pgid = pid) without `set -m`: dash (Linux sh) refuses job control without a tty.
perl -e 'use POSIX (); POSIX::setsid(); exec @ARGV or exit 127' "$@" &
pid=$!
beat "{\"label\":\"$label\",\"startedAt\":\"$started\",\"pid\":$pid}"
perl -e 'use POSIX (); POSIX::setsid(); exec @ARGV or exit 127' \
  sh -c 'sleep "$1"; : > "$2"; kill -TERM "-$3" 2>/dev/null' sh "$timeout" "$marker" "$pid" &
wd=$!

wait "$pid"; code=$?
kill -TERM "-$wd" 2>/dev/null; kill -TERM "$wd" 2>/dev/null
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
