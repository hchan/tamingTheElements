---
status: idea
added: 2026-12-27
priority: medium
size: S
sim: no
---

# arcade-local "key hint covers no HUD bar" flake: 60 s test timeout (arcade-local-hint-flake-1227)

## Problem

Full PC run raw-20261227-162059-full-f0a276 (3 workers, PC load1 about 30 to 35): the test "local Versus HUD at 960x540 (smallest)
and 1280x720 (full)" in the local Versus spec failed its first attempt with "Test timeout of 60000ms exceeded" while still in
`start()`, waiting for the arena, and passed on retry in 24.3 s. The first attempt has no trace (trace is on first retry only).

## Files

- `tests/e2e/arcade-local.spec.ts`

## Test

PC only: `corepack pnpm e2e -- tests/e2e/arcade-local.spec.ts --retries=0 --repeat-each=10 --workers 1` before and after, and the
same with `--workers 3` to put load on the arena boot.

## Acceptance

The measured cause is written down; a change is made only if the evidence supports it; no assertion is removed or weakened.
