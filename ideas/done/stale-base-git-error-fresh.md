---
status: done
added: 2026-12-01
source: scout-c4-refill4
---

# Stale-base check counted a git error as fresh

`checkStaleBase` in `tools/ci/gate-stale-base.ts` swallowed any git error and used behind=0, so a broken git call passed the check silently (a silent check is a red, owner rule). Fixed: a failed `git rev-list --first-parent --count HEAD..main` now yields an `unknown` verdict with `refuse: true` (message names the command; `TTE_GATE_ALLOW_STALE=1` downgrades to a warning). gate.ts and gate-fast.ts already return exit 9 on `refuse`, so no call-site edit was needed.
