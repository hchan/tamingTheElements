---
status: idea
added: 2026-11-30
size: S
sim: no
---
# Nightly push refuses while a PC-gate freeze is on

Parent: [hourly-pc-gate-and-e2e-comms](hourly-pc-gate-and-e2e-comms.md), coordinator decision 1.

## Goal
Today pcGate is note-only for the 02:00 push (docs/OPTIMISTIC-CI.md L125). Make tools/ci/nightly-push.ts refuse (non-zero, one-line reason naming the frozen sha and the status file) when a freeze from pc-gate-freeze-first-red is on for a sha contained in the push range (`git merge-base --is-ancestor <frozenSha> <pushHead>`). A freeze on a sha not in the push stays a note. The refusal is reported by nightly:diagnose as NOT PUSHED so the fix loop picks it up.

## Files
tools/ci/nightly-push.ts (file name verified with git grep; the pure freeze check may live in a small new module), tests/repo/nightly-push-freeze.test.ts (new)

## Test that fails without the change
With a freeze fixture whose sha is an ancestor of the push head, nightly-push returns the refusal (today it pushes); with an unrelated sha or no freeze it still pushes.

## Acceptance
Test passes; existing nightly-push and nightly-diagnose tests green. No package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After pc-gate-freeze-first-red (defines the freeze state). Parallel with pc-gate-red-to-fix-brief (different files).
