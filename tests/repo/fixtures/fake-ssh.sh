#!/usr/bin/env bash
# Fake ssh for tests/repo/pc-remote.test.ts. Called like the real one:
#   ssh [-o opt]... <alias> wsl -d <distro> --cd '~' -- <cmd...>
# It runs <cmd...> locally in $HOME (the test points HOME at a temp dir). Knobs (env):
#   FAKE_SSH_DOWN=1          every call exits 255 (host unreachable)
#   FAKE_SSH_STATE=<dir>     if <dir>/drop-follow holds N, the next `ctl.sh follow` call delivers N bytes, then exits 255
#   FAKE_SSH_FAIL_FIRST=<n>  the first n calls (counted in FAKE_SSH_CALLS) exit 255, later ones work (a transient kex reset)
#   FAKE_SSH_SLEEP_BASH=<s>  only `bash ...` commands (the probe's long script) sleep this long
#   FAKE_SSH_STDERR=<text>   print this on stderr (ssh error text) before anything else
#   FAKE_SSH_SLEEP=<seconds> sleep this long before doing anything (simulates a hung link; callers time out)
#   FAKE_SSH_CALLS=<file>    appends one line per call, even when down
#   FAKE_SSH_LOG=<file>      appends each remote command line
#   FAKE_PID1_AGE=<seconds>  answer for `ps -o etimes= -p 1` (macOS ps has no etimes; default 99999)
args=("$@")
i=0
while [ $i -lt ${#args[@]} ] && [ "${args[$i]}" != "--" ]; do i=$((i + 1)); done
[ $i -lt ${#args[@]} ] || { echo "fake-ssh: no -- in args" >&2; exit 2; }
cmd=("${args[@]:$((i + 1))}")
[ -z "$FAKE_SSH_CALLS" ] || echo call >> "$FAKE_SSH_CALLS"
[ -z "$FAKE_SSH_FAIL_FIRST" ] || [ "$(wc -l < "$FAKE_SSH_CALLS")" -gt "$FAKE_SSH_FAIL_FIRST" ] || exit 255
[ -z "$FAKE_SSH_SLEEP" ] || sleep "$FAKE_SSH_SLEEP"
# Only the long `bash -s` script hangs (the tiny reach call, e.g. `echo`, still answers).
[ -z "$FAKE_SSH_SLEEP_BASH" ] || [ "${cmd[0]}" != bash ] || sleep "$FAKE_SSH_SLEEP_BASH"
[ -z "$FAKE_SSH_STDERR" ] || echo "$FAKE_SSH_STDERR" >&2
[ -z "$FAKE_SSH_DOWN" ] || exit 255
[ -z "$FAKE_SSH_LOG" ] || echo "${cmd[*]}" >> "$FAKE_SSH_LOG"
cd "$HOME" || exit 255
if [ "${cmd[0]}" = bash ] && [ "${cmd[2]}" = age ]; then echo "${FAKE_PID1_AGE:-99999}"; exit 0; fi
if [ "${cmd[0]}" = bash ] && [ "${cmd[2]}" = follow ] && [ -n "$FAKE_SSH_STATE" ] && [ -f "$FAKE_SSH_STATE/drop-follow" ]; then
  n=$(cat "$FAKE_SSH_STATE/drop-follow"); rm -f "$FAKE_SSH_STATE/drop-follow"
  "${cmd[@]}" | head -c "$n"
  exit 255
fi
exec "${cmd[@]}"
