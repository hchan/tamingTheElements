#!/bin/sh
# Coordinator-tick entry point for the disk guard (replaces ~/claudetmp/disk-guard.sh).
# Applies the tiers with tier 1 at 120 GB free; override with T1_GB. Pass a mode (dry|report|line) to change it.
D=$(cd "$(dirname "$0")" && pwd)
# Each tier is limited to 40 s (4 tiers fit the 180 s tool timeout); a second concurrent run exits at once (lockfile).
DISK_GUARD_TIER_SEC=${DISK_GUARD_TIER_SEC:-40} IDLE_MIN=${IDLE_MIN:-30} T1_GB=${T1_GB:-120} exec bash "$D/disk-guard.sh" "${1:-go}"
