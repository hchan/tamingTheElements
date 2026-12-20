#!/bin/sh
# usage: resubmit-gate.sh <worktree-dir>
# PC-only gate via the router (`pnpm check:builder --pc-only`); logs to <worktree>/.scratch/resubmit.log
# (`gate ran on:` and `rc=N` lines). Retries once on rc 94 (PC unreachable) or 75 (cpu-slot refused or timed out): first waits through
# tools/ci/wait-until.sh (bounded) for `pc:probe` to say up or busy, logs `retry 1`, then reruns. A fast load refusal (rc 75 without the
# `wait timed out` line) is logged apart from a real timeout. TTE_CPU_LOAD_WAIT=1 is set so a loaded Mac waits instead of refusing.
# On rc=1 the first failing test (tools/ci/gate-failing-tests.ts) is printed. TTE_RESUBMIT_PROBE_CMD / TTE_RESUBMIT_WAIT_SEC override the probe and its bound.
# Writes <worktree>/.scratch/gate-result.json ({exit, sha}, via tools/ci/write-gate-result.ts) after the final attempt, retry outcome included.
# Ends every run with exactly one line `resubmit-gate: verdict <resubmitted|skipped|failed> <reason>` (stdout, and appended to the log when one exists); coord:tick shows the newest.
# TTE_RESUBMIT_CMD overrides the command (tests only).
if [ -z "$1" ]; then
  echo "usage: resubmit-gate.sh <worktree-dir>" >&2
  echo "resubmit-gate: verdict failed no worktree dir given"
  exit 2
fi
root=$(cd "$(dirname "$0")/../.." && pwd)
d="$1"; cd "$d" || { echo "resubmit-gate: verdict failed cannot cd to worktree dir"; exit 1; }
mkdir -p .scratch
made_link=0
if [ ! -e node_modules ]; then ln -s "$HOME/tamingTheElements/node_modules" node_modules && made_link=1; fi
cmd="${TTE_RESUBMIT_CMD:-corepack pnpm check:builder --pc-only}"
probe="${TTE_RESUBMIT_PROBE_CMD:-corepack pnpm pc:probe}"
export TTE_CPU_LOAD_WAIT=1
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
  verdict=$("$root/node_modules/.bin/tsx" "$root/tools/ci/resubmit-gate-decide.ts" "$rc" "$log" "$attempt" 2>>"$log")
  kind=${verdict% *}
  case "$kind" in
    load-refusal) echo "resubmit-gate: rc=75 fast load refusal (not a timeout)" | tee -a "$log" ;;
    cpu-timeout) echo "resubmit-gate: rc=75 cpu-slot wait timed out" | tee -a "$log" ;;
    pc-down) echo "resubmit-gate: rc=94 PC unreachable" | tee -a "$log" ;;
    test-fail) echo "resubmit-gate: first failing test: $("$root/node_modules/.bin/tsx" "$root/tools/ci/gate-failing-tests.ts" "$log" 2>/dev/null | head -n 1)" | tee -a "$log" ;;
  esac
  if [ "${verdict#* }" = retry ]; then
    sh "$root/tools/ci/wait-until.sh" --timeout "${TTE_RESUBMIT_WAIT_SEC:-600}" --interval 30 -- sh -c "$probe" >> "$log" 2>&1
    echo "retry 1" | tee -a "$log"
    attempt=2; continue
  fi
  break
done
if [ "$rc" != 0 ]; then
  # name the failing test files and titles (first 10) from the vitest summary in the log
  "$root/node_modules/.bin/tsx" "$root/tools/ci/gate-failing-tests.ts" "$log" 2>/dev/null | sed 's/^/  failing: /' >> "$log"
fi
"$root/node_modules/.bin/tsx" "$root/tools/ci/write-gate-result.ts" "$PWD" "$rc" "$(( first * 1000 ))" >> "$log" 2>&1
[ "$made_link" = 1 ] && [ -L node_modules ] && rm node_modules
case "$rc" in
  0) v="verdict resubmitted gate passed (exit 0, attempts=$attempt)" ;;
  75|94) v="verdict skipped no slot or PC unavailable (exit $rc, attempts=$attempt)" ;;
  *) v="verdict failed gate exited with $rc (attempts=$attempt)" ;;
esac
echo "resubmit-gate: $v" >> "$log"
echo "resubmit-gate: $v"
exit "$rc"
