#!/bin/sh
# usage: resubmit-gate.sh <worktree-dir>
# PC-only gate via the router (`pnpm check:builder --pc-only`); logs to <worktree>/.scratch/resubmit.log
# (`gate ran on:` and `rc=N` lines). Retries once when the run exits 75 (cpu-slot wait timed out).
# TTE_RESUBMIT_CMD overrides the command (tests only).
if [ -z "$1" ]; then
  echo "usage: resubmit-gate.sh <worktree-dir>" >&2
  exit 2
fi
d="$1"; cd "$d" || exit 1
mkdir -p .scratch
made_link=0
if [ ! -e node_modules ]; then ln -s "$HOME/tamingTheElements/node_modules" node_modules && made_link=1; fi
cmd="${TTE_RESUBMIT_CMD:-corepack pnpm check:builder --pc-only}"
log=.scratch/resubmit.log
: > "$log"
attempt=1
while :; do
  start=$(date +%s)
  sh -c "$cmd" >> "$log" 2>&1
  rc=$?
  echo "rc=$rc" >> "$log"
  echo "resubmit-gate: attempt $attempt rc=$rc wait used $(( $(date +%s) - start ))s"
  if [ "$rc" = 75 ] && [ "$attempt" = 1 ]; then attempt=2; continue; fi
  break
done
[ "$made_link" = 1 ] && [ -L node_modules ] && rm node_modules
exit "$rc"
