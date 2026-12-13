---
status: done
added: 2026-12-13
priority: low
---

# stun-lock --team-size validation

`tools/sim/stun-lock.ts` ran 1v1 for any `--team-size` other than the string `2`. Now only `1` or `2` is accepted; anything else prints `--team-size: expected 1 or 2` and exits 2 before any simulation. Test: `tests/repo/stun-lock-cli.test.ts`.
