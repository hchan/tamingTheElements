---
status: done
added: 2026-12-01
source: scout-c4-detect
---

# disk-guard-90pct: unparsed df must alarm

tools/ci/disk-guard-90pct.sh:15 `[ -n "$USED" ] || exit 0` makes the launchd disk guard exit 0 silently when df output cannot be parsed, so a broken df never cleans and never alarms. Print `disk-guard: cannot read disk usage` to stderr and exit 3.

files: tools/ci/disk-guard-90pct.sh, tests/repo/disk-guard-90pct.test.ts
test: DISK_GUARD_DF pointing at a garbage file expects exit 3 and the stderr line; fails today (exit 0, no output).
acceptance: an unparsable df gives a nonzero exit and a stderr line; normal tiers unchanged.
sim: no
size: S
