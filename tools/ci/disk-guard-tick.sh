#!/bin/sh
# Coordinator-tick entry point for the disk guard (replaces ~/claudetmp/disk-guard.sh).
# Applies the tiers; tier 1 fires below T1_GB free, default derived from the volume: 20% of its size + 1 GiB (about 86% used
# on a 900 GB disk); override with T1_GB. DISK_GUARD_DF (file with `df -k` output) is read for tests. Pass a mode (dry|report|line) to change it.
D=$(cd "$(dirname "$0")" && pwd)
if [ -n "${DISK_GUARD_DF:-}" ]; then DF=$(cat "$DISK_GUARD_DF"); else DF=$(df -k /System/Volumes/Data); fi
T1_DERIVED=$(printf '%s\n' "$DF" | awk 'NR==2{printf "%d", 0.20*($3+$4)/1048576+1}')
# Each tier is limited to 40 s (4 tiers fit the 180 s tool timeout); a second concurrent run exits at once (lockfile).
# Tier 1 (worktree:prune rounds over big worktrees) gets 90 s; hitting it after a round removed something is a budget stop, not a stall.
DISK_GUARD_TIER_SEC=${DISK_GUARD_TIER_SEC:-40} DISK_GUARD_TIER1_SEC=${DISK_GUARD_TIER1_SEC:-90} IDLE_MIN=${IDLE_MIN:-30} T1_GB=${T1_GB:-${T1_DERIVED:-120}} exec bash "$D/disk-guard.sh" "${1:-go}"
