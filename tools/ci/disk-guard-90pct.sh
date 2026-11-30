#!/bin/sh
# launchd entry (every 30 min): when the data volume is at or over DISK_GUARD_MAX, default 90% used, remove merged agent worktrees, then run the
# disk-guard tick. Otherwise exit 0 silently. Never touches ~/claudetmp, locked worktrees or unmerged work.
# Test overrides: DISK_GUARD_DF (file holding `df -k` output), DISK_GUARD_REPO, DISK_GUARD_TICK_CMD (replaces disk-guard-tick.sh).
D=$(cd "$(dirname "$0")" && pwd)
if [ -n "${DISK_GUARD_DF:-}" ]; then DF=$(cat "$DISK_GUARD_DF"); else DF=$(df -k /System/Volumes/Data); fi
USED=$(printf '%s\n' "$DF" | awk 'NR==2{gsub("%","",$5); printf "%d", $5}')
MAX=${DISK_GUARD_MAX:-90}
[ -n "$USED" ] && [ "$USED" -ge "$MAX" ] || exit 0
echo "disk ${USED}% used (over ${MAX}%): cleaning"
sh "$D/rm-merged-worktrees.sh" "${DISK_GUARD_REPO:-$(cd "$D/../.." && pwd)}"
if [ -n "${DISK_GUARD_TICK_CMD:-}" ]; then sh -c "$DISK_GUARD_TICK_CMD"; else sh "$D/disk-guard-tick.sh"; fi
