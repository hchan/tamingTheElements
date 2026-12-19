#!/bin/sh
# launchd entry (every 30 min; the filename is kept for the plist). Starts cleaning when the data volume is at or over
# DISK_GUARD_MAX percent used (default 80) and keeps cleaning every run until it is under DISK_GUARD_STOP (default 78).
# Cleaning = prune merged worktrees (rm-merged-worktrees.sh), then the disk-guard tick. Otherwise exit 0 silently.
# Never touches ~/claudetmp, locked worktrees or unmerged work.
# Test overrides: DISK_GUARD_DF (file holding `df -k` output), DISK_GUARD_REPO, DISK_GUARD_TICK_CMD (replaces
# disk-guard-tick.sh), DISK_GUARD_STATE (the "cleaning" marker file), DISK_GUARD_PRUNE_CMD (replaces the prune command),
# DISK_GUARD_PRUNE_LOG (log of the detached prune), DISK_GUARD_SYNC=1 (prune in the foreground, for tests).
# The prune runs detached (nohup, background) into a log whose path is printed, so a prune that outlives the caller's
# limit is not killed half way with nothing recorded.
D=$(cd "$(dirname "$0")" && pwd)
if [ -n "${DISK_GUARD_DF:-}" ]; then DF=$(cat "$DISK_GUARD_DF"); else DF=$(df -k /System/Volumes/Data); fi
USED=$(printf '%s\n' "$DF" | awk 'NR==2 && $5 ~ /^[0-9]+%$/{gsub("%","",$5); printf "%d", $5}')
MAX=${DISK_GUARD_MAX:-80}
STOP=${DISK_GUARD_STOP:-78}
STATE=${DISK_GUARD_STATE:-${TMPDIR:-/var/tmp}/tte-disk-guard-active}
[ -n "$USED" ] || { echo "disk-guard: cannot read disk usage" >&2; exit 3; }
if [ "$USED" -ge "$MAX" ]; then
  : > "$STATE" 2>/dev/null
elif [ -e "$STATE" ] && [ "$USED" -ge "$STOP" ]; then
  :
else
  rm -f "$STATE"
  exit 0
fi
echo "disk ${USED}% used (start ${MAX}%, stop under ${STOP}%): cleaning"
REPO=${DISK_GUARD_REPO:-$(cd "$D/../.." && pwd)}
PRUNE=${DISK_GUARD_PRUNE_CMD:-sh "$D/rm-merged-worktrees.sh" --apply "$REPO"}
if [ -n "${DISK_GUARD_SYNC:-}" ]; then
  sh -c "$PRUNE"
else
  LOG=${DISK_GUARD_PRUNE_LOG:-${TMPDIR:-/var/tmp}/tte-disk-guard-prune.log}
  nohup sh -c "$PRUNE" > "$LOG" 2>&1 < /dev/null &
  echo "prune detached (pid $!), log: $LOG"
fi
if [ -n "${DISK_GUARD_TICK_CMD:-}" ]; then sh -c "$DISK_GUARD_TICK_CMD"; else sh "$D/disk-guard-tick.sh"; fi
