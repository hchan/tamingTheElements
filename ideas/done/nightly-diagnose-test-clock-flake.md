---
status: done
priority: medium
added: 2026-12-09
sim: no
size: S
---

# nightly-diagnose test clock flake

Goal: tests/repo/nightly-diagnose.test.ts "hard-dead 02:00 job" fails (exit 0, not 20) around 02:00-03:00 local.

Cause (measured): not a future finishedAt. Here Node's local hour is 1 while the OS clock says 02:12 (vitest printed 01:12), so the CLI child
computes a nonzero OS-minus-Node offset and keys tonight differently from the test's `slotOf(new Date())` (offset 0). The tool has the
test-only override TTE_LOCAL_OFFSET_MIN, so the test pins it to 0. Red before (reproduced at 02:12), green after.
