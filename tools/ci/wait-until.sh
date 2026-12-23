#!/bin/sh
# Bounded wait loop. Usage: wait-until.sh [--timeout SEC] [--interval SEC] -- <test command...>
# Exit 0 when the command succeeds, 124 on timeout (one-line message with the last probe exit code),
# 2 on bad usage, 3 when refused: inside a `.claude/worktrees/agent-*` worktree (cwd or git toplevel) a
# builder's helper outlives the builder and pings the coordinator, so it refuses with one stderr line
# unless TTE_WAIT_UNTIL_OK=1 is set (coordinator paths and the main checkout are unaffected). Default timeout 1200 s, max 3600 s (larger values clamp; 0 is rejected). Default
# interval 5 s, max 300 s. Each probe runs in its own process group under a watchdog for the time
# remaining, so a hanging probe (and its children) cannot outlive the timeout, and a probe the
# watchdog killed always yields 124. TERM/INT/HUP/ALRM stop the probe group and the sleep.
case "$PWD:$(pwd -P):$(git rev-parse --show-toplevel 2>/dev/null)" in
  *"/.claude/worktrees/agent-"*)
    if [ "${TTE_WAIT_UNTIL_OK:-}" != 1 ]; then
      echo "wait-until: refused inside an agent worktree (set TTE_WAIT_UNTIL_OK=1 to opt in; see .claude/rules/wait-loops.md)" >&2
      exit 3
    fi ;;
esac
timeout=1200
interval=5
usage() { echo "wait-until: usage: wait-until.sh --timeout SEC --interval SEC -- <command>" >&2; exit 2; }
strip() {
  v="$1"
  while [ "${v#0}" != "$v" ] && [ ${#v} -gt 1 ]; do v="${v#0}"; done
  echo "$v"
}
while [ $# -gt 0 ]; do
  case "$1" in
    --timeout) [ $# -ge 2 ] || usage; timeout="$2"; shift 2 ;;
    --interval) [ $# -ge 2 ] || usage; interval="$2"; shift 2 ;;
    --) shift; break ;;
    *) usage ;;
  esac
done
[ $# -gt 0 ] || { echo "wait-until: no command given" >&2; exit 2; }
for v in "$timeout" "$interval"; do
  case "$v" in
    ''|*[!0-9]*) echo "wait-until: timeout and interval must be integers" >&2; exit 2 ;;
  esac
  [ ${#v} -le 6 ] || { echo "wait-until: value too large: $v" >&2; exit 2; }
done
timeout=$(strip "$timeout")
interval=$(strip "$interval")
[ "$timeout" -ge 1 ] || { echo "wait-until: timeout must be at least 1" >&2; exit 2; }
[ "$timeout" -gt 3600 ] && timeout=3600
[ "$interval" -gt 300 ] && interval=300
[ "$interval" -lt 1 ] && interval=1

probe_pid=""
sleep_pid=""
# TERM then KILL the whole probe process group (pid == pgid, see setpgrp below). No "--" before the
# negative pid: dash (Debian/Ubuntu sh, the PC) does not accept it, so only the leader died and its children leaked.
killgroup() {
  kill -TERM "-$1" 2>/dev/null
  kill -TERM "$1" 2>/dev/null
  sleep 1
  kill -KILL "-$1" 2>/dev/null
  kill -KILL "$1" 2>/dev/null
}
cleanup() {
  [ -n "$probe_pid" ] && killgroup "$probe_pid"
  [ -n "$sleep_pid" ] && kill "$sleep_pid" 2>/dev/null
}
trap 'cleanup; exit 143' TERM INT HUP ALRM

start=$(date +%s)
last=1
fired=0
while :; do
  now=$(date +%s)
  remaining=$((timeout - (now - start)))
  [ "$remaining" -gt 0 ] || break
  perl -e 'setpgrp(0, 0); exec @ARGV or exit 127' -- "$@" >/dev/null 2>&1 &
  probe_pid=$!
  # watchdog: check, then poll once a second until the probe ends or the remaining time is used up
  waited=0
  while kill -0 "$probe_pid" 2>/dev/null; do
    if [ "$waited" -ge "$remaining" ]; then
      fired=1
      killgroup "$probe_pid"
      break
    fi
    sleep 1 &
    sleep_pid=$!
    wait "$sleep_pid" 2>/dev/null
    sleep_pid=""
    waited=$((waited + 1))
  done
  wait "$probe_pid" 2>/dev/null
  last=$?
  probe_pid=""
  [ "$fired" -eq 1 ] && break
  [ "$last" -eq 0 ] && exit 0
  now=$(date +%s)
  remaining=$((timeout - (now - start)))
  [ "$remaining" -gt 0 ] || break
  nap=$interval
  [ "$nap" -gt "$remaining" ] && nap=$remaining
  sleep "$nap" &
  sleep_pid=$!
  wait "$sleep_pid" 2>/dev/null
  sleep_pid=""
done
echo "wait-until: timed out after ${timeout}s (last probe exit $last) waiting for: $*" >&2
exit 124
