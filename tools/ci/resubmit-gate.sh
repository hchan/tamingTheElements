#!/bin/sh
# usage: resubmit-gate.sh <worktree-dir>
# PC-only gate via the router (`pnpm check:builder --pc-only`); logs to <worktree>/.scratch/resubmit.log
# (`gate ran on:` and `rc=N` lines). Retries once when the run exits 75 (cpu-slot wait timed out).
# Writes <worktree>/.scratch/gate-result.json ({exit, sha}, via tools/ci/write-gate-result.ts) after the final attempt, retry outcome included.
# TTE_RESUBMIT_CMD overrides the command (tests only).
if [ -z "$1" ]; then
  echo "usage: resubmit-gate.sh <worktree-dir>" >&2
  exit 2
fi
root=$(cd "$(dirname "$0")/../.." && pwd)
d="$1"; cd "$d" || exit 1
mkdir -p .scratch
made_link=0
if [ ! -e node_modules ]; then ln -s "$HOME/tamingTheElements/node_modules" node_modules && made_link=1; fi
cmd="${TTE_RESUBMIT_CMD:-corepack pnpm check:builder --pc-only}"
log=.scratch/resubmit.log
: > "$log"
attempt=1
first=$(date +%s)
while :; do
  start=$(date +%s)
  sh -c "$cmd" >> "$log" 2>&1
  rc=$?
  echo "rc=$rc" >> "$log"
  echo "resubmit-gate: attempt $attempt rc=$rc wait used $(( $(date +%s) - start ))s"
  if [ "$rc" = 75 ] && [ "$attempt" = 1 ]; then attempt=2; continue; fi
  break
done
if [ "$rc" != 0 ]; then
  # name the failing test files and titles (first 10) from the vitest summary in the log
  "$root/node_modules/.bin/tsx" "$root/tools/ci/gate-failing-tests.ts" "$log" 2>/dev/null | sed 's/^/  failing: /' >> "$log"
fi
"$root/node_modules/.bin/tsx" "$root/tools/ci/write-gate-result.ts" "$PWD" "$rc" "$(( first * 1000 ))" >> "$log" 2>&1
[ "$made_link" = 1 ] && [ -L node_modules ] && rm node_modules
exit "$rc"
