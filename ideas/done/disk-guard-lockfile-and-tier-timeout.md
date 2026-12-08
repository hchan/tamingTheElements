---
status: done
added: 2026-11-29
sim: no
size: S
---

# Disk guard: lockfile and per-tier time limit

Two `disk-guard.sh go` processes ran at once on 2026-11-29 (the tick and a prior run) and one held 10+ minutes on a slow tier, past the 180 s tool timeout. Add a lockfile (second run exits at once with a one-line message) and a time limit per tier that logs 'tier N stalled' and moves on. Test in tests/repo/disk-guard-tick-tiers.test.ts (fails without the lock). Files: tools/ci/disk-guard.sh, tools/ci/disk-guard-tick.sh.
